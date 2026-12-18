/**
 * The card's soundtrack, composed live with the Web Audio API.
 *
 * Nothing is downloaded and there is no licensing to worry about. The music
 * follows the story: soft meows tracing "Happy Birthday" (public domain) in the
 * background, over and over, on a calm bed while reading, slower and quieter
 * for the last letter and the wish, and a touch livelier after the candles.
 */

export type Scene = "letters" | "finale" | "celebrate";

type SceneSpec = {
  chords: number[][];
  seconds: number;
  cutoff: number;
  bells: number[];
  bellGap: [number, number]; // ms between bell notes
};

const SCENES: Record<Scene, SceneSpec> = {
  // Dmaj9 → Bm9 → Gmaj9 → A(add9)
  letters: {
    chords: [
      [50, 57, 61, 64, 66],
      [47, 54, 57, 61, 62],
      [43, 50, 54, 57, 59],
      [45, 52, 59, 61, 64],
    ],
    seconds: 8,
    cutoff: 1100,
    bells: [74, 76, 78, 81, 83, 86],
    bellGap: [1200, 3600],
  },
  // Bm(add9) → Gmaj7 → Em7 → Asus: hushed and close
  finale: {
    chords: [
      [47, 54, 57, 61, 62],
      [43, 50, 54, 59, 62],
      [40, 47, 50, 55, 59],
      [45, 52, 57, 62, 64],
    ],
    seconds: 10,
    cutoff: 750,
    bells: [66, 69, 71, 74, 78],
    bellGap: [2800, 5600],
  },
  // D → G/D → Bm → A: open and bright
  celebrate: {
    chords: [
      [50, 57, 62, 66, 69],
      [50, 55, 62, 67, 71],
      [47, 54, 59, 62, 66],
      [45, 52, 57, 61, 64],
    ],
    seconds: 6,
    cutoff: 1700,
    bells: [78, 81, 83, 86, 88, 90],
    bellGap: [500, 1500],
  },
};

// "Happy Birthday" in D major as [midi, beats].
const HAPPY_BIRTHDAY: [number, number][] = [
  [69, 0.75], [69, 0.25], [71, 1], [69, 1], [74, 1], [73, 2],
  [69, 0.75], [69, 0.25], [71, 1], [69, 1], [76, 1], [74, 2],
  [69, 0.75], [69, 0.25], [81, 1], [78, 1], [74, 1], [73, 1], [71, 2.5],
  [79, 0.75], [79, 0.25], [78, 1], [74, 1], [76, 1.2], [74, 3],
];

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** How the meowing cat sings in each scene: slow, soft and unhurried. */
const SONG: Record<Scene, { beat: number; level: number; rest: number }> = {
  letters: { beat: 0.72, level: 0.8, rest: 6 },
  finale: { beat: 0.82, level: 0.6, rest: 8 },
  celebrate: { beat: 0.62, level: 0.9, rest: 4 },
};

/** Interpolates a [position 0–1, value] path on a log scale. */
function along(path: [number, number][], k: number) {
  for (let i = 1; i < path.length; i++) {
    const [k1, v1] = path[i];
    if (k <= k1) {
      const [k0, v0] = path[i - 1];
      return v0 * Math.pow(v1 / v0, (k - k0) / (k1 - k0));
    }
  }
  return path[path.length - 1][1];
}

// A real meow, in shape: the pitch scoops up into the note and sighs down at
// the end; the mouth opens from "m" to a bright "e-a" and rounds off into
// "ow". F1 and F2 are the two vowel resonances, in Hz at A4 (440 Hz).
const PITCH: [number, number][] = [[0, 0.8], [0.2, 1], [0.7, 1], [1, 0.85]];
const F1: [number, number][] = [[0, 450], [0.25, 1100], [0.6, 900], [1, 400]];
const F2: [number, number][] = [[0, 1100], [0.18, 2300], [0.45, 1700], [1, 950]];
const F3: [number, number][] = [[0, 2500], [0.4, 3200], [1, 2600]];
const LOUD: [number, number][] = [[0, 0], [0.08, 0.5], [0.3, 1], [0.75, 0.7], [1, 0]];
const loud = (k: number) => {
  for (let i = 1; i < LOUD.length; i++) {
    const [k1, v1] = LOUD[i];
    if (k <= k1) {
      const [k0, v0] = LOUD[i - 1];
      return v0 + ((v1 - v0) * (k - k0)) / (k1 - k0);
    }
  }
  return 0;
};

/**
 * Draws one meow as sound, harmonic by harmonic: each harmonic of the voice
 * gets louder the nearer it sits to a vowel resonance, which is what makes it
 * say "meow" and not sound like an instrument. Tuned until an audio classifier
 * trained on real recordings heard it as "Meow" and "Cat".
 */
const meowCache = new Map<string, AudioBuffer>();
function meowBuffer(ctx: BaseAudioContext, midi: number, seconds: number) {
  const key = `${midi}:${seconds.toFixed(2)}`;
  const hit = meowCache.get(key);
  if (hit) return hit;
  const sr = 24000;
  const n = Math.round(seconds * sr);
  const buffer = ctx.createBuffer(1, n, sr);
  const out = buffer.getChannelData(0);
  const f = hz(midi);
  const scale = f / 440;
  const bw1 = Math.max(150, 0.3 * f);
  const bw2 = Math.max(700, 0.45 * f);
  const harmonics = Math.min(29, Math.floor((sr / 2 - 200) / (f * 1.05)));
  const amps = new Float32Array(harmonics + 1);
  const phases = new Float64Array(harmonics + 1);
  let phase = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const f0 = f * along(PITCH, k) * (1 + 0.008 * Math.sin((2 * Math.PI * 5 * i) / sr) * k);
    // The vowel only changes slowly, so work out the harmonic levels every 32 samples
    if (i % 32 === 0) {
      const a = along(F1, k) * scale;
      const b = along(F2, k) * scale;
      const c = along(F3, k);
      for (let h = 1; h <= harmonics; h++) {
        const fh = h * f0;
        const near = Math.exp(-(((fh - a) / bw1) ** 2)) + 1.2 * Math.exp(-(((fh - b) / bw2) ** 2)) + 0.2 * Math.exp(-(((fh - c) / 250) ** 2)) + 0.03;
        amps[h] = near / h;
      }
    }
    phase += (2 * Math.PI * f0) / sr;
    let y = 0;
    for (let h = 1; h <= harmonics; h++) y += amps[h] * Math.sin(h * phase + phases[h]);
    out[i] = y;
    peak = Math.max(peak, Math.abs(y));
  }
  for (let i = 0; i < n; i++) {
    // A breath of air in the voice, then the rise and fall of the meow
    const air = (Math.random() + Math.random() + Math.random() - 1.5) * 0.05;
    out[i] = (out[i] / peak + air) * loud(i / n);
  }
  meowCache.set(key, buffer);
  return buffer;
}

/** One "meow" on a note of the tune: short and natural, however long the note. */
const meowLength = (noteSeconds: number) => Math.round(Math.min(0.7, Math.max(0.18, noteSeconds * 0.95)) * 20) / 20;

export function meowNote(ctx: BaseAudioContext, out: AudioNode, midi: number, at: number, length: number, velocity = 1) {
  const seconds = meowLength(length);
  const src = ctx.createBufferSource();
  src.buffer = meowBuffer(ctx, midi, seconds);
  const level = ctx.createGain();
  level.gain.value = 0.3 * velocity;
  src.connect(level).connect(out);
  src.start(at);
}

/** The tune's notes in a scene: [midi, seconds]. */
function songNotes(scene: Scene): [number, number][] {
  const { beat } = SONG[scene];
  return HAPPY_BIRTHDAY.map(([note, beats], i) => {
    const lastLine = i >= HAPPY_BIRTHDAY.length - 6;
    return [note, beats * beat * (lastLine ? 1.12 : 1)]; // slow down into the last line
  });
}

/**
 * Draws the scene's meows ahead of time, one per tick, so the page never
 * stutters while the sound is made. Calls `done` when all are ready.
 */
export function prepareMeows(ctx: BaseAudioContext, scene: Scene, done: () => void) {
  const todo = songNotes(scene).filter(([m, d]) => !meowCache.has(`${m}:${meowLength(d).toFixed(2)}`));
  const next = () => {
    const item = todo.shift();
    if (!item) return done();
    meowBuffer(ctx, item[0], meowLength(item[1]));
    setTimeout(next, 16);
  };
  next();
}

/** Schedules the whole tune, meowed, from `start`. Returns when it ends. */
export function meowSong(ctx: BaseAudioContext, out: AudioNode, scene: Scene, start: number) {
  const { level } = SONG[scene];
  let t = start;
  for (const [note, d] of songNotes(scene)) {
    meowNote(ctx, out, note, t, d, level);
    t += d;
  }
  return t;
}

function impulse(ctx: AudioContext, seconds: number, decay: number) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
  }
  return buffer;
}

class Score {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private pads!: GainNode;
  private bells!: GainNode;
  private box!: GainNode;
  private reverb!: ConvolverNode;
  private chordTimer?: ReturnType<typeof setTimeout>;
  private bellTimer?: ReturnType<typeof setTimeout>;
  private songTimer?: ReturnType<typeof setTimeout>;
  private choir?: GainNode;
  private songRun = 0;
  private chordIndex = 0;
  private melodyUntil = 0;
  playing = false;
  scene: Scene = "letters";

  private build() {
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    this.master.connect(comp).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse(ctx, 4, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    this.reverb.connect(wet).connect(this.master);

    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.42;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.35;
    delay.connect(feedback).connect(delay);
    delay.connect(this.reverb);

    this.pads = ctx.createGain();
    this.pads.gain.value = 0.5;
    this.pads.connect(this.master);
    this.pads.connect(this.reverb);

    this.bells = ctx.createGain();
    this.bells.gain.value = 0.3;
    this.bells.connect(this.master);
    this.bells.connect(this.reverb);
    this.bells.connect(delay);

    this.box = ctx.createGain();
    this.box.gain.value = 0.55;
    this.box.connect(this.master);
    this.box.connect(this.reverb);
  }

  // --- Voices ------------------------------------------------------------

  private pad(notes: number[], seconds: number, cutoff: number) {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const end = now + seconds + 3;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff * 0.45, now);
    filter.frequency.linearRampToValueAtTime(cutoff, now + seconds / 2);
    filter.frequency.linearRampToValueAtTime(cutoff * 0.55, end);
    filter.Q.value = 0.6;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(0.1, now + 2.5);
    env.gain.setValueAtTime(0.1, now + seconds);
    env.gain.linearRampToValueAtTime(0, end);
    filter.connect(env).connect(this.pads);

    notes.forEach((note, i) => {
      [-7, 7].forEach((detune, side) => {
        const osc = ctx.createOscillator();
        const pan = ctx.createStereoPanner();
        osc.type = i === 0 ? "triangle" : "sawtooth";
        osc.frequency.value = hz(note);
        osc.detune.value = detune;
        pan.pan.value = side ? 0.35 : -0.35;
        osc.connect(pan).connect(filter);
        osc.start(now);
        osc.stop(end);
      });
    });
  }

  /** A celesta-like music-box tine. */
  private tine(midi: number, at: number, velocity = 1, out: AudioNode = this.box) {
    const ctx = this.ctx!;
    const f = hz(midi);
    // Fundamental, octave, and a slightly inharmonic overtone that gives the "tine"
    const partials: [number, number, number][] = [
      [1, 0.22, 2.4],
      [2, 0.07, 1.2],
      [4.2, 0.025, 0.35],
    ];
    for (const [ratio, gain, decay] of partials) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f * ratio;
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(gain * velocity, at + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      osc.connect(env).connect(out);
      osc.start(at);
      osc.stop(at + decay + 0.05);
    }
  }

  private bell() {
    if (!this.ctx || !this.playing) return;
    const spec = SCENES[this.scene];
    if (this.ctx.currentTime > this.melodyUntil) {
      const note = spec.bells[Math.floor(Math.random() * spec.bells.length)];
      this.tine(note, this.ctx.currentTime, 0.7, this.bells);
    }
    const [lo, hi] = spec.bellGap;
    this.bellTimer = setTimeout(() => this.bell(), lo + Math.random() * (hi - lo));
  }

  private chordLoop() {
    if (!this.ctx || !this.playing) return;
    const spec = SCENES[this.scene];
    this.pad(spec.chords[this.chordIndex++ % spec.chords.length], spec.seconds, spec.cutoff);
    this.chordTimer = setTimeout(() => this.chordLoop(), spec.seconds * 1000);
  }

  /**
   * Meows trace the whole tune in the background, rest, and start again, for as long
   * as the music is on. Each run goes through its own gain node, so stopping
   * the music silences notes that were already scheduled.
   */
  private songLoop() {
    if (!this.ctx || !this.playing) return;
    const ctx = this.ctx;
    const run = this.songRun;
    prepareMeows(ctx, this.scene, () => {
      if (this.playing && this.songRun === run) this.sing();
    });
  }

  private sing() {
    if (!this.ctx || !this.playing) return;
    const ctx = this.ctx;
    // The last run's notes have all finished by now
    this.choir?.disconnect();
    // Sits back in the mix, mostly through the reverb, as part of the background
    const choir = (this.choir = ctx.createGain());
    choir.gain.value = 0.55;
    const dry = ctx.createGain();
    dry.gain.value = 0.45;
    choir.connect(dry).connect(this.master);
    choir.connect(this.reverb);
    const start = ctx.currentTime + 0.4;
    const end = meowSong(ctx, choir, this.scene, start);
    this.melodyUntil = end + 0.5;
    const rest = SONG[this.scene].rest;
    this.songTimer = setTimeout(() => this.songLoop(), (end - ctx.currentTime + rest) * 1000);
  }

  private silenceSong() {
    clearTimeout(this.songTimer);
    this.songRun++;
    if (this.choir && this.ctx) {
      const choir = this.choir;
      choir.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      setTimeout(() => choir.disconnect(), 600);
    }
    this.choir = undefined;
    this.melodyUntil = 0;
  }

  // --- Public API --------------------------------------------------------

  /**
   * Call synchronously inside a tap handler. Browsers only let audio start
   * from a user gesture, so this unlocks the audio engine (silently) for the
   * music that begins a moment later.
   */
  prime() {
    setSpeakerSession();
    if (!this.ctx) this.build();
    void this.ctx!.resume();
  }

  /** If the system suspended audio (e.g. a phone call), resume on the next tap. */
  ensureRunning() {
    if (this.playing && this.ctx && this.ctx.state !== "running") void this.ctx.resume();
  }

  start() {
    if (this.playing) return;
    if (!this.ctx) this.build();
    const ctx = this.ctx!;
    this.playing = true;
    void ctx.resume();
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.8);
    this.chordLoop();
    this.bellTimer = setTimeout(() => this.bell(), 2000);
    this.songLoop();
  }

  stop() {
    if (!this.playing || !this.ctx) return;
    this.playing = false;
    clearTimeout(this.chordTimer);
    clearTimeout(this.bellTimer);
    this.silenceSong();
    const ctx = this.ctx;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
    setTimeout(() => {
      if (!this.playing) void ctx.suspend();
    }, 1500);
  }

  setScene(scene: Scene) {
    if (scene === this.scene) return;
    this.scene = scene;
    if (!this.playing) return;
    // Move to the new harmony straight away rather than waiting for the bar.
    clearTimeout(this.chordTimer);
    this.chordIndex = 0;
    this.chordLoop();
    // Start the tune again in the new scene's tempo
    this.silenceSong();
    this.songLoop();
  }

  /** A short rising arpeggio when a letter opens. Each letter has its own. */
  chime(seed: number) {
    if (!this.playing || !this.ctx) return;
    const chord = SCENES[this.scene].chords[seed % 4];
    const t = this.ctx.currentTime + 0.02;
    chord.slice(2).forEach((n, i) => this.tine(n + 24, t + i * 0.07, 0.5, this.bells));
  }

  /** Breath across the candles. */
  whoosh() {
    if (!this.playing || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 0.7;
    band.frequency.setValueAtTime(1800, t);
    band.frequency.exponentialRampToValueAtTime(300, t + 0.8);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.5, t + 0.06);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    src.connect(band).connect(env);
    env.connect(this.master);
    env.connect(this.reverb);
    src.start(t);
    src.stop(t + 1);
  }

  private noise(seconds: number) {
    const ctx = this.ctx!;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    return src;
  }

  /** A soft, rumbling purr when the cat is petted. */
  purr() {
    if (!this.ctx || this.ctx.state !== "running") return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const dur = 1.7;
    const src = this.noise(dur);
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 340;
    // Amplitude-modulate at about 26 Hz: that flutter is what makes it a purr.
    const flutter = ctx.createGain();
    flutter.gain.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(24, t);
    lfo.frequency.linearRampToValueAtTime(28, t + dur);
    const depth = ctx.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(flutter.gain);
    const env = ctx.createGain();
    // Two breaths: in, then out.
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.9, t + 0.25);
    env.gain.linearRampToValueAtTime(0.35, t + 0.8);
    env.gain.linearRampToValueAtTime(0.75, t + 1.05);
    env.gain.linearRampToValueAtTime(0, t + dur);
    src.connect(low).connect(flutter).connect(env).connect(this.master);
    lfo.start(t);
    src.start(t);
    lfo.stop(t + dur);
    src.stop(t + dur);
  }

  /** A distant firework: a soft thump and a crackle, panned across the sky. */
  boom(pan = 0, size = 1) {
    if (!this.playing || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(this.master);
    panner.connect(this.reverb);

    const thump = ctx.createOscillator();
    thump.type = "sine";
    thump.frequency.setValueAtTime(90, t);
    thump.frequency.exponentialRampToValueAtTime(38, t + 0.5);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0, t);
    tg.gain.linearRampToValueAtTime(0.32 * size, t + 0.01);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    thump.connect(tg).connect(panner);
    thump.start(t);
    thump.stop(t + 0.75);

    const crackle = this.noise(1.2);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 2400;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0, t);
    for (let i = 0; i < 14; i++) {
      const at = t + 0.12 + Math.random() * 0.9;
      cg.gain.setValueAtTime(0.09 * size * Math.random(), at);
      cg.gain.setValueAtTime(0, at + 0.012);
    }
    crackle.connect(hp).connect(cg).connect(panner);
    crackle.start(t);
    crackle.stop(t + 1.2);
  }

  /** The cat's little "mrrp?" greeting: a rising, trilled chirp, kept soft. */
  chirp() {
    if (!this.playing || !this.ctx || this.ctx.state !== "running") return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const voice = ctx.createOscillator();
    voice.type = "triangle";
    voice.frequency.setValueAtTime(460, t);
    voice.frequency.exponentialRampToValueAtTime(780, t + 0.1);
    voice.frequency.exponentialRampToValueAtTime(620, t + 0.24);
    // The rolled "rr": a fast flutter in volume.
    const trill = ctx.createOscillator();
    trill.frequency.value = 32;
    const depth = ctx.createGain();
    depth.gain.value = 0.45;
    const amp = ctx.createGain();
    amp.gain.value = 0.55;
    trill.connect(depth).connect(amp.gain);
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 2000;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.1, t + 0.03);
    env.gain.setValueAtTime(0.1, t + 0.16);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    voice.connect(amp).connect(soft).connect(env).connect(this.master);
    voice.start(t);
    trill.start(t);
    voice.stop(t + 0.32);
    trill.stop(t + 0.32);
  }

  /** A short, soft "mew": the cat landing on its feet. Rises, opens up, falls away. */
  meow() {
    if (!this.playing || !this.ctx || this.ctx.state !== "running") return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const voice = ctx.createOscillator();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(540, t);
    voice.frequency.exponentialRampToValueAtTime(860, t + 0.12);
    voice.frequency.exponentialRampToValueAtTime(520, t + 0.44);
    // A little vibrato keeps it alive.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 6;
    const wobble = ctx.createGain();
    wobble.gain.value = 10;
    lfo.connect(wobble).connect(voice.frequency);
    // The mouth: a formant that opens ("me-") and closes ("-ow").
    const mouth = ctx.createBiquadFilter();
    mouth.type = "bandpass";
    mouth.Q.value = 3;
    mouth.frequency.setValueAtTime(900, t);
    mouth.frequency.exponentialRampToValueAtTime(1600, t + 0.14);
    mouth.frequency.exponentialRampToValueAtTime(700, t + 0.46);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.22, t + 0.05);
    env.gain.setValueAtTime(0.22, t + 0.28);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    voice.connect(mouth).connect(env);
    env.connect(this.master);
    env.connect(this.reverb);
    voice.start(t);
    lfo.start(t);
    voice.stop(t + 0.52);
    lfo.stop(t + 0.52);
  }

  /**
   * A grumbling "mrrOW!" of protest: lower and rougher than the meow, with a
   * growl in it. Each one is pitched a little differently so a run of them
   * sounds like a real, indignant cat.
   */
  complain() {
    if (!this.playing || !this.ctx || this.ctx.state !== "running") return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const k = 0.9 + Math.random() * 0.25;
    const voice = ctx.createOscillator();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(330 * k, t);
    voice.frequency.exponentialRampToValueAtTime(560 * k, t + 0.14);
    voice.frequency.exponentialRampToValueAtTime(300 * k, t + 0.38);
    // The growl: a fast, deep flutter in volume.
    const growl = ctx.createOscillator();
    growl.frequency.value = 26;
    const depth = ctx.createGain();
    depth.gain.value = 0.35;
    const amp = ctx.createGain();
    amp.gain.value = 0.65;
    growl.connect(depth).connect(amp.gain);
    const mouth = ctx.createBiquadFilter();
    mouth.type = "bandpass";
    mouth.Q.value = 2.5;
    mouth.frequency.setValueAtTime(700, t);
    mouth.frequency.exponentialRampToValueAtTime(1300, t + 0.15);
    mouth.frequency.exponentialRampToValueAtTime(600, t + 0.4);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.2, t + 0.04);
    env.gain.setValueAtTime(0.2, t + 0.24);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    voice.connect(amp).connect(mouth).connect(env);
    env.connect(this.master);
    env.connect(this.reverb);
    voice.start(t);
    growl.start(t);
    voice.stop(t + 0.45);
    growl.stop(t + 0.45);
  }

  /** A knife gliding through sponge, then a little sparkle as the slice comes free. */
  slice() {
    if (!this.playing || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noise(0.6);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(3200, t);
    band.frequency.exponentialRampToValueAtTime(900, t + 0.45);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.28, t + 0.05);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(band).connect(env);
    env.connect(this.master);
    env.connect(this.reverb);
    src.start(t);
    src.stop(t + 0.6);
    [86, 90, 93, 98].forEach((n, i) => this.tine(n, t + 0.35 + i * 0.08, 0.45, this.bells));
  }

  /** A rubber stamp landing on paper. */
  stamp() {
    if (!this.playing || !this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noise(0.2);
    const band = ctx.createBiquadFilter();
    band.type = "lowpass";
    band.frequency.value = 900;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.7, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(band).connect(env).connect(this.master);
    src.start(t);
    src.stop(t + 0.2);
  }
}

/**
 * On iPhone, Web Audio is muted by the ring/silent switch unless the page
 * says it's playing media. (Safari 17+; elsewhere this does nothing.) Also
 * called after the microphone closes, which otherwise leaves the sound quiet.
 */
export function setSpeakerSession() {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = "playback";
  } catch {
    // Not supported.
  }

}

let score: Score | null = null;

export function getScore() {
  score ??= new Score();
  return score;
}
