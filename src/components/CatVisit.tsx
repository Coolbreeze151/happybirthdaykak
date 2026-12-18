"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue, type ValueAnimationTransition } from "motion/react";
import { haptic } from "@/lib/haptics";
import { getScore } from "@/lib/score";
import { Cat, type Pose } from "./Cat";

const S = 116; // cat size, px
const SPEED = 120; // walking speed, px per second
const VISITS_KEY = "kak-cat-visits-v1";
const TIP_KEY = "kak-cat-tip-v1";
const LASER_TIP_KEY = "kak-cat-laser-tip-v1";
const IDLE_MS = 18000; // reading quietly this long brings the cat back for company
const LASER_HOLD_MS = 380; // press and hold the paper this long to switch the laser dot on
const LASER_SLOP = 10; // px a finger may wander during that hold (more is a scroll)
const SWAT_REACH = S * 1.7; // touches this close to a sitting cat get swatted at
// Carried, the cat is held round the middle, well below its chin, so even a
// whole fingertip (about 45 px) never hides its face. A fraction of the cat's
// box from the top, and also the point it swings from.
const HOLD_AT = 0.8;

/**
 * Each time a letter opens, the cat drops by with a little scene:
 *
 *   stroll   walks in, plops down, gives her a slow blink, wanders off
 *   peek     pops up over the bottom edge, "?", looks around, ducks away
 *   yarn     chases a ball of yarn in, sits, "!", swats it and gives chase
 *   hang     dangles upside down from the top of the page, "mrrp?"; tap it
 *            and it loses its grip ("eep!"), rights itself in mid-air, lands
 *            on its feet, and insists it meant to do that
 *   nap      curls up for a snooze, stretches, carries on
 *   pounce   spots a butterfly, "!", wiggles, and leaps after it
 *   zoomies  a mad dash back and forth, skidding at each end
 *   groom    sits for a wash: licks a paw, eyes shut, very busy
 *   belly    flops over, paws up; rub the belly and spring the trap
 *   hide     "hide & seek?", then dashes off to hide behind the "Back to all
 *            letters" button, tail sticking out; tap the tail to find it
 *   love     (the last letter) sits with her as hearts float up
 *   sign     (the end of the last letter) walks up the page, rears up and
 *            stamps "Forever & always" with both front paws, then picks up the
 *            sealed letter in its mouth, carries it to a little red postbox,
 *            pops it in, then curls up beside the stamp and stays with her
 *
 * Re-opening a letter brings a different scene, so re-reading never repeats.
 *
 * She can play with it:
 *   - tap or stroke it to purr (petting makes it stay; a tap stops a slow walk)
 *   - drag it upwards to pick it up: it dangles, long and surprised, swinging
 *     as she moves it. It protests in bursts (kicking, wriggling, "mrrow!"),
 *     sooner if she shakes it, and now and then gives up and hangs limp, "…".
 *     Let go and it drops, lands on its feet, shakes itself
 *     off, says "hmph!", forgives her with a slow blink, and stalks off
 *   - its eyes follow wherever she touches; touch close to a sitting cat and
 *     it swats at her finger
 *   - press and hold the paper: a glowing dot appears under her finger, and the
 *     cat comes over, rears up on its back legs and reaches both paws up to
 *     catch it, batting away;
 *     lift the finger and it looks around, puzzled
 * And if she reads quietly for a while, it sneaks back to curl up beside her,
 * startling awake when she scrolls or touches the screen.
 */
type Mode = "stroll" | "peek" | "yarn" | "hang" | "nap" | "pounce" | "zoomies" | "groom" | "belly" | "hide" | "love";
const POOL: Mode[] = ["stroll", "peek", "yarn", "belly", "hang", "hide", "nap", "groom", "pounce", "zoomies"];

type Flip = "none" | "mirror" | "upside";
type Prop = "yarn" | "butterfly" | null;
type Mark = { id: number; x: number; y: number; r: number };
type Run = { dead: boolean; stop: () => void };

class Cancelled extends Error {}

function nextVisit(seed: number): number {
  try {
    const all = JSON.parse(localStorage.getItem(VISITS_KEY) ?? "{}") as Record<string, number>;
    const n = all[seed] ?? 0;
    all[seed] = n + 1;
    localStorage.setItem(VISITS_KEY, JSON.stringify(all));
    return n;
  } catch {
    return 0;
  }
}

/** True exactly once, ever, per tip: the first chance the cat gets to share it. */
function takeTip(key: string): boolean {
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}

type Api = { grab: (px: number, py: number) => void; move: (px: number, py: number, vx: number) => void; release: () => void };

/** Is this touch on something she means to press (a button, link or field)? */
const onControl = (t: EventTarget | null) => t instanceof Element && !!t.closest("button, a, input, textarea, select, label, [role=button]");

type Props = {
  seed: number;
  finale: boolean;
  label: string;
  scrollRef?: RefObject<HTMLElement | null>;
  /** Hide & seek: told when the cat goes into (true) or comes out of (false) hiding. */
  onHiding?: (hiding: boolean) => void;
  /** Hide & seek: CatVisit puts its "found you" handler here, for the hiding spot to call with its position. */
  seekRef?: RefObject<((spot: DOMRect) => void) | null>;
  /**
   * The last letter: CatVisit puts its "come and sign" handler here. The letter
   * calls it with where the stamp goes and what to do the moment the paws press.
   */
  signRef?: RefObject<((spot: () => DOMRect, onPress: () => void) => void) | null>;
};

export function CatVisit({ seed, finale, label, scrollRef, onHiding, seekRef, signRef }: Props) {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const safeTop = useRef<HTMLDivElement>(null);
  const safeBottom = useRef<HTMLDivElement>(null);

  const x = useMotionValue(-999);
  const y = useMotionValue(0);
  const rot = useMotionValue(0);
  const squash = useMotionValue(1);
  const propX = useMotionValue(-999);
  const propY = useMotionValue(0);
  // A ball rolls: its spin follows how far it has travelled.
  const propSpin = useTransform(propX, (v) => (v / 15) * (180 / Math.PI));
  // The sealed letter, carried in the cat's mouth or dropping into the postbox
  const [letter, setLetter] = useState<"mouth" | "drop" | null>(null);
  const [postbox, setPostbox] = useState(false);
  const boxX = useMotionValue(0);
  const boxY = useMotionValue(0);
  const boxTilt = useMotionValue(0);
  const dotX = useMotionValue(-999);
  const dotY = useMotionValue(0);
  const catEl = useRef<HTMLDivElement>(null);

  const [visible, setVisible] = useState(false);
  const [pose, setPose] = useState<Pose>("walk");
  const [flip, setFlip] = useState<Flip>("none");
  const [look, setLook] = useState(0);
  const [lookUp, setLookUp] = useState(false);
  const [pace, setPace] = useState(1);
  const [cheer, setCheer] = useState(0);
  const [kiss, setKiss] = useState(0);
  const [excited, setExcited] = useState(false);
  const [prop, setProp] = useState<Prop>(null);
  const [emote, setEmote] = useState<{ id: number; text: string } | null>(null);
  const [prints, setPrints] = useState<Mark[]>([]);
  const [puffs, setPuffs] = useState<Mark[]>([]);
  const [laserOn, setLaserOn] = useState(false);
  const [swat, setSwat] = useState({ n: 0, dir: 1 });
  const [struggle, setStruggle] = useState(0);
  const reachAngle = useMotionValue(0);

  const holdUntil = useRef(0);
  const interrupt = useRef<(() => void) | null>(null);
  const api = useRef<Api | null>(null);
  const press = useRef<{ x: number; y: number; lx: number; lt: number; lifted: boolean } | null>(null);
  const live = useRef({ visible: false, pose: "walk" as Pose, flip: "none" as Flip });
  useEffect(() => {
    live.current = { visible, pose, flip };
  });

  useEffect(() => {
    if (reduce) return;
    const visit = nextVisit(seed);
    const mode: Mode = finale && visit === 0 ? "love" : POOL[(seed + visit) % POOL.length];
    let disposed = false;
    let current: Run = { dead: true, stop: () => {} };
    let busy = true;
    let tipPending = true;

    const W = stage.current!.clientWidth;
    const top = safeTop.current!.offsetHeight;
    const H = stage.current!.clientHeight - safeBottom.current!.offsetHeight;
    const ground = H - S - 4;
    // Where the cat's feet touch the paper: the bottom of the screen, except
    // while it walks up the page to sign the last letter.
    const groundFeet = ground + S * 0.95;
    let feet = groundFeet;
    const offL = -S - 30;
    const offR = W + 30;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

    // Paw prints: one every stride while walking along the bottom.
    let walking = false;
    let lastPrint = 0;
    let stride = 0;
    const stopPrints = x.on("change", (v) => {
      if (!walking || Math.abs(v - lastPrint) < 30) return;
      const dir = v > lastPrint ? 1 : -1;
      lastPrint = v;
      stride++;
      const px = v + S / 2 - dir * S * 0.18;
      if (px < -20 || px > W + 20) return;
      const id = performance.now() + Math.random();
      setPrints((p) => [...p.slice(-15), { id, x: px, y: feet + (stride % 2 ? -5 : 3), r: dir > 0 ? 90 : -90 }]);
    });

    const say = (text: string, ms = 1300) => {
      const id = performance.now();
      setEmote({ id, text });
      setTimeout(() => setEmote((e) => (e?.id === id ? null : e)), ms);
    };
    const puff = (px: number) => {
      const id = performance.now() + Math.random();
      setPuffs((p) => [...p.slice(-4), { id, x: px, y: feet - 4, r: 0 }]);
    };

    // --- Building blocks, bound to one run so a scene can be cut short cleanly ---
    const kit = (run: Run) => {
      const running: { stop: () => void }[] = [];
      run.stop = () => running.forEach((c) => c.stop());
      const alive = () => {
        if (disposed || run.dead) throw new Cancelled();
      };
      const wait = async (ms: number) => {
        await new Promise((r) => setTimeout(r, ms));
        alive();
      };
      const go = async (mv: MotionValue<number>, to: number | number[], opts: ValueAnimationTransition<number>) => {
        const c = animate(mv, to as number, opts);
        running.push(c);
        await c;
        alive();
      };
      /** Stay put for a while; petting adds time. */
      const hold = async (ms: number) => {
        holdUntil.current = Date.now() + ms;
        while (Date.now() < holdUntil.current) await wait(120);
      };
      /** Sitting down with a little weight to it: a squash, a settle, a puff of dust. */
      const plop = async (lookAt = 0) => {
        setPose("sit");
        setFlip("none");
        setLook(lookAt);
        puff(x.get() + S / 2);
        await go(squash, [1, 0.88, 1.04, 1], { duration: 0.42, ease: "easeOut" });
        // The very first time she sees it sit, it lets her know it can be picked up.
        if (tipPending) {
          tipPending = false;
          const tip = takeTip(TIP_KEY) ? "psst… lift me ↑" : takeTip(LASER_TIP_KEY) ? "psst… hold a finger on the paper" : null;
          if (tip) setTimeout(() => !run.dead && say(tip, 2800), 1900);
        }
      };
      /** Walk (or trot) to x, easing in and out. A gentle walk can be interrupted by a tap: she sits for a cuddle, then carries on. */
      const walkTo = async (tx: number, speed = 1, interruptible = true): Promise<void> => {
        setPose("walk");
        setPace(speed);
        setFlip(tx < x.get() ? "mirror" : "none");
        lastPrint = x.get();
        walking = true;
        const c = animate(x, tx, { duration: Math.abs(tx - x.get()) / (SPEED * speed), ease: [0.3, 0.05, 0.6, 1] });
        running.push(c);
        const tapped = interruptible ? new Promise<"tap">((r) => (interrupt.current = () => r("tap"))) : new Promise<never>(() => {});
        const how = await Promise.race([c.then(() => "arrived" as const), tapped]);
        interrupt.current = null;
        walking = false;
        c.stop();
        alive();
        if (how === "tap") {
          await plop();
          setKiss((k) => k + 1);
          await hold(2400);
          return walkTo(tx, speed, interruptible);
        }
      };
      const skid = async () => {
        puff(x.get() + S / 2);
        await go(squash, [1, 0.84, 1.06, 1], { duration: 0.36, ease: "easeOut" });
      };
      const arrive = () => {
        setVisible(true);
        getScore().chirp();
      };
      /** Wait up to ms for a tap or stroke on the cat. True if she touched it. */
      const touched = async (ms: number) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const hit = await new Promise<boolean>((r) => {
          interrupt.current = () => r(true);
          timer = setTimeout(() => r(false), ms);
          running.push({ stop: () => r(false) });
        });
        clearTimeout(timer);
        interrupt.current = null;
        alive();
        return hit;
      };
      return { wait, go, hold, plop, walkTo, skid, arrive, alive, touched };
    };
    type Kit = ReturnType<typeof kit>;

    /** Start a scene, cutting short whatever the cat was doing. */
    let hidden = false;
    const setHidden = (h: boolean) => {
      if (hidden === h) return;
      hidden = h;
      onHiding?.(h);
    };
    let stayScene: ((k: Kit) => Promise<void>) | null = null;
    const play = (scene: (k: Kit) => Promise<void>) => {
      setHidden(false);
      current.dead = true;
      current.stop();
      interrupt.current = null;
      walking = false;
      const run: Run = { dead: false, stop: () => {} };
      current = run;
      busy = true;
      (async () => {
        try {
          await scene(kit(run));
          // Once it has signed the last letter, it comes back after anything
          // else she does with it (a cuddle, the laser) and stays.
          if (current === run && stayScene && scene !== stayScene) {
            play(stayScene);
            return;
          }
          if (current === run) {
            setVisible(false);
            setProp(null);
            setExcited(false);
          }
        } catch (e) {
          if (!(e instanceof Cancelled)) throw e;
        } finally {
          if (current === run) busy = false;
        }
      })();
    };

    // --- The scenes --------------------------------------------------------------
    const scenes: Record<Mode, (k: Kit) => Promise<void>> = {
      async stroll({ walkTo, plop, wait, hold, arrive }) {
        x.set(offL);
        y.set(ground);
        arrive();
        await walkTo(W * 0.5 - S / 2);
        await plop();
        await wait(500);
        setKiss((k) => k + 1);
        say("♥", 1500);
        await hold(2600);
        await walkTo(offR);
      },

      async peek({ go, hold, arrive }) {
        setPose("peek");
        x.set(W * 0.64 - S / 2);
        y.set(H + 8);
        arrive();
        await go(y, H - S * 0.9, { type: "spring", stiffness: 260, damping: 16 });
        say("?", 1100);
        setLook(-0.9);
        await hold(900);
        setLook(0.9);
        await hold(900);
        setLook(0);
        setKiss((k) => k + 1);
        await hold(1700);
        await go(y, H + 8, { duration: 0.3, ease: "easeIn" });
      },

      async yarn({ go, wait, walkTo, plop, hold, arrive }) {
        const rest = W * 0.32;
        x.set(offR + 120);
        y.set(ground);
        propX.set(offR);
        propY.set(H - 34);
        setProp("yarn");
        setExcited(true);
        arrive();
        const ball = go(propX, rest, { duration: 1.3, ease: [0.2, 0.7, 0.3, 1] });
        await wait(350);
        await walkTo(rest + 26, 2, false);
        await ball;
        await plop(-0.9);
        say("♪", 1100);
        await hold(1300);
        say("!", 700);
        await wait(350);
        // A swat: the ball hops and rolls away, and she's off after it.
        void go(propY, [H - 34, H - 62, H - 34], { duration: 0.45, ease: "easeOut" });
        void go(propX, offL - 60, { duration: 1.2, ease: [0.3, 0.6, 0.4, 1] });
        await wait(220);
        await walkTo(offL - 20, 2.4, false);
      },

      async hang(k) {
        const { go, arrive, touched } = k;
        setPose("peek");
        setFlip("upside");
        x.set(W / 2 - S / 2);
        y.set(-S - 10);
        arrive();
        // Paws hook over the top edge; the rest dangles into view.
        await go(y, top - S * 0.08, { type: "spring", stiffness: 170, damping: 12 });
        say("mrrp?", 1400);
        animate(rot, [0, 7, -6, 4, -2, 0], { duration: 2.8, ease: "easeInOut" });
        // A tap at any point while it hangs there makes it lose its grip.
        for (const [lookAt, ms] of [[0.8, 1000], [-0.8, 1000], [0, 1500]] as const) {
          setLook(lookAt);
          if (lookAt === 0) setKiss((n) => n + 1);
          if (await touched(ms)) return fall(k);
        }
        await go(y, -S - 10, { duration: 0.35, ease: "easeIn" });
      },

      async nap({ walkTo, plop, wait, hold, go, arrive }) {
        x.set(offR);
        y.set(ground);
        arrive();
        await walkTo(W * 0.52 - S / 2);
        await plop();
        await wait(350);
        setPose("loaf");
        await hold(3800);
        // A big stretch, then on her way.
        setPose("sit");
        await go(squash, [1, 1.1, 0.92, 1], { duration: 0.8, ease: "easeInOut" });
        say("♪", 900);
        await wait(300);
        await walkTo(offL);
      },

      async pounce({ walkTo, plop, go, hold, arrive }) {
        const spot = W * 0.08;
        x.set(offL);
        y.set(ground);
        arrive();
        await walkTo(spot);
        await plop(0.9);
        // A butterfly drifts in…
        propX.set(W + 20);
        propY.set(H - S * 2.3);
        setProp("butterfly");
        setLookUp(true);
        setExcited(true);
        void go(propY, [H - S * 2.3, H - S * 1.9, H - S * 2.4, H - S * 2.0, H - S * 2.2], { duration: 2.2, ease: "easeInOut" });
        await go(propX, spot + S * 1.3, { duration: 2.2, ease: [0.2, 0.6, 0.3, 1] });
        say("!", 900);
        await hold(500);
        // …a wiggle…
        await go(squash, [1, 0.9, 1, 0.9, 1, 0.84], { duration: 0.75, ease: "easeInOut" });
        // …and it flutters off with the cat leaping after it.
        void go(propX, W + 60, { duration: 1.3, ease: "easeIn" });
        void go(propY, H * 0.2, { duration: 1.3, ease: "easeOut" });
        setLookUp(false);
        setPose("walk");
        setPace(2.4);
        setFlip("none");
        squash.set(1);
        const leap = { duration: 0.95, times: [0, 0.45, 1], ease: "easeOut" as const };
        void go(rot, [-16, 0, 14], leap);
        void go(y, [ground, ground - H * 0.2, ground - H * 0.05], leap);
        await go(x, offR + 40, { duration: 0.95, ease: "easeIn" });
      },

      async zoomies({ walkTo, skid, wait, plop, hold, arrive }) {
        x.set(offR);
        y.set(ground);
        setExcited(true);
        arrive();
        say("!!", 900);
        await walkTo(W * 0.06, 3.4, false);
        await skid();
        await wait(160);
        await walkTo(W * 0.94 - S, 3.4, false);
        await skid();
        setExcited(false);
        await plop(-0.6);
        say("♪", 1000);
        await hold(1400);
        await walkTo(offL, 3.2, false);
      },

      async groom({ walkTo, plop, wait, hold, arrive }) {
        x.set(offR);
        y.set(ground);
        arrive();
        await walkTo(W * 0.6 - S / 2);
        await plop(-0.4);
        await wait(450);
        // A thorough wash. Petting her mid-wash only makes it last longer.
        setPose("groom");
        await hold(3000);
        setPose("sit");
        await wait(250);
        say("✨", 1100);
        setKiss((k) => k + 1);
        await hold(1500);
        await walkTo(offL);
      },

      async belly({ walkTo, plop, wait, hold, go, arrive, touched }) {
        x.set(offL);
        y.set(ground);
        arrive();
        await walkTo(W * 0.46 - S / 2);
        await plop();
        await wait(350);
        // Flop.
        setPose("belly");
        puff(x.get() + S / 2);
        await go(squash, [1, 0.8, 1.05, 1], { duration: 0.4, ease: "easeOut" });
        say("♪", 1000);
        if (await touched(4500)) {
          // It was a trap: paws clamp, back legs kick.
          setExcited(true);
          say("!", 800);
          haptic.purr();
          await wait(1300);
          setExcited(false);
          setPose("sit");
          await go(squash, [1, 0.9, 1], { duration: 0.3, ease: "easeOut" });
          say("mrrp!", 1200);
          setKiss((k) => k + 1);
          await hold(1500);
        } else {
          // Nobody took the bait. Rolls back up, a little offended.
          setPose("sit");
          await go(squash, [1, 0.9, 1], { duration: 0.3, ease: "easeOut" });
          say("…", 1000);
          await hold(1000);
        }
        await walkTo(offR);
      },

      async hide({ walkTo, plop, hold, arrive }) {
        x.set(offL);
        y.set(ground);
        arrive();
        await walkTo(W * 0.5 - S / 2);
        await plop(0.5);
        say("hide & seek?", 1900);
        await hold(2000);
        setExcited(true);
        await walkTo(offR, 3.2, false);
        setExcited(false);
        // Now hiding behind the button at the end of the letter, tail out.
        // Settle the scene first: play() clears the hiding spot when a scene starts.
        companyDone = true;
        setHidden(true);
      },

      async love({ walkTo, plop, wait, hold, arrive }) {
        x.set(offL);
        y.set(ground);
        arrive();
        await walkTo(W * 0.5 - S / 2);
        await plop();
        await wait(400);
        for (let i = 0; i < 3; i++) {
          setCheer((c) => c + 1);
          await wait(650);
        }
        setKiss((k) => k + 1);
        await hold(1600);
        setPose("loaf");
        await hold(2400);
        setPose("sit");
        await wait(400);
        await walkTo(offR);
      },
    };

    // --- Losing its grip at the top of the page --------------------------------
    /**
     * Paws slip ("eep!"), it lets go, flails as it falls while twisting the
     * right way up, lands on its feet with a bump, shakes it off, says it meant
     * to do that, and restores its dignity with a quick wash before leaving.
     */
    const fall = async ({ go, wait, hold, plop, walkTo }: Kit) => {
      rot.stop();
      setExcited(true);
      say("eep!", 900);
      haptic.tap();
      getScore().chirp();
      // Scrabbling for a grip.
      await go(rot, [0, -9, 8, -6, 4, 0], { duration: 0.45, ease: "easeInOut" });
      // Let go: the long, surprised cat, still upside down, head where it was.
      setFlip("none");
      setPose("dangle");
      setStruggle(1);
      rot.set(180);
      // Hanging, the head sits 0.45 S down; turned over about HOLD_AT, the
      // dangling head (0.31 S) lands at 2 * HOLD_AT - 0.31: shift to match.
      y.set(y.get() + S * (0.45 - (2 * HOLD_AT - 0.31)));
      const drop = ground - y.get();
      const dur = 0.3 + Math.sqrt(Math.max(0, drop) / 2400);
      // The righting reflex: it twists round on the way down, a touch past upright.
      void go(rot, [180, 160, -10, 0], { duration: dur, times: [0, 0.2, 0.8, 1], ease: "easeInOut" });
      await go(y, ground, { duration: dur, ease: [0.5, 0, 1, 0.5] });
      // Lands on its feet.
      setStruggle(0);
      setExcited(false);
      haptic.stamp();
      getScore().stamp();
      getScore().meow();
      await plop();
      await wait(250);
      await go(rot, [0, -9, 9, -6, 6, -3, 0], { duration: 0.6, ease: "easeInOut" });
      say("meant to do that", 1700);
      await hold(1700);
      // Composure, restored.
      setPose("groom");
      await hold(1500);
      setPose("sit");
      setKiss((n) => n + 1);
      await hold(1000);
      await walkTo(x.get() + S / 2 < W / 2 ? offL : offR);
    };

    // --- Picked up, and dropped ------------------------------------------------
    /** Lands on its feet, shakes off the indignity, forgives her, and stalks off. */
    const dropped = async ({ go, plop, hold, walkTo }: Kit) => {
      const tx = clamp(x.get(), 6, W - S - 6);
      void go(x, tx, { duration: 0.25, ease: "easeOut" });
      void go(rot, 0, { type: "spring", stiffness: 220, damping: 12 });
      const fall = ground - y.get();
      // Falls with gravity: the further it drops, the faster it lands.
      await go(y, ground, fall > 0 ? { duration: 0.16 + Math.sqrt(fall / 2600), ease: [0.55, 0, 1, 0.45] } : { duration: 0.2 });
      setExcited(false);
      haptic.stamp();
      getScore().stamp();
      getScore().meow();
      await plop();
      await go(rot, [0, -10, 10, -8, 8, -4, 0], { duration: 0.6, ease: "easeInOut" });
      say("hmph!", 1400);
      await hold(1700);
      setKiss((k) => k + 1);
      await hold(1100);
      await walkTo(x.get() + S / 2 < W / 2 ? offL : offR);
    };

    // --- Struggling while carried --------------------------------------------
    // Bursts of protest, about every 1.5-2.2 s; every fourth time it gives up
    // for a moment and hangs limp. Shaking it brings the next burst on early.
    const PROTESTS = ["mrrow!", "put me down!", "hmph!", "mrrp?!", "!!"];
    let dangling = false;
    let bursts = 0;
    let lastBurst = 0;
    let burstTimer: ReturnType<typeof setTimeout> | undefined;
    let calmTimer: ReturnType<typeof setTimeout> | undefined;
    const burst = () => {
      if (!dangling) return;
      clearTimeout(burstTimer);
      clearTimeout(calmTimer);
      lastBurst = performance.now();
      if (bursts++ % 4 === 3) {
        setStruggle(0);
        say("…", 1400);
      } else {
        setStruggle(1);
        say(PROTESTS[Math.floor(Math.random() * PROTESTS.length)], 1000);
        getScore().complain();
        haptic.wriggle();
        calmTimer = setTimeout(() => dangling && setStruggle(0.25), 850);
      }
      burstTimer = setTimeout(burst, 1500 + Math.random() * 700);
    };
    const stopStruggling = () => {
      dangling = false;
      clearTimeout(burstTimer);
      clearTimeout(calmTimer);
      setStruggle(0);
    };

    let sway: { stop: () => void } | null = null;
    const move = (px: number, py: number, vx: number) => {
      // Shaken about: that does it.
      if (dangling && Math.abs(vx) > 14 && performance.now() - lastBurst > 600) burst();
      x.set(px - S / 2);
      y.set(py - S * HOLD_AT);
      // Swings opposite to the way she moves it, then settles.
      sway?.stop();
      sway = animate(rot, clamp(-vx * 1.4, -30, 30), { type: "spring", stiffness: 160, damping: 9 });
    };
    api.current = {
      move,
      grab(px, py) {
        current.dead = true;
        current.stop();
        interrupt.current = null;
        walking = false;
        busy = true;
        napping = false;
        setVisible(true);
        setProp(null);
        setFlip("none");
        setPose("dangle");
        setExcited(true);
        setLookUp(false);
        setLook(0);
        squash.set(1);
        say("!?", 900);
        haptic.tap();
        getScore().chirp();
        move(px, py, 0);
        // A beat of surprise, then the protests start.
        dangling = true;
        bursts = 0;
        setStruggle(0.25);
        clearTimeout(burstTimer);
        burstTimer = setTimeout(burst, 750);
      },
      release() {
        stopStruggling();
        sway?.stop();
        play(dropped);
      },
    };

    // --- Hide & seek: found! ---------------------------------------------------
    /** Pops up from behind the hiding spot, delighted to be found, then trots off. */
    const found = (spot: DOMRect) => async ({ go, wait, hold, arrive }: Kit) => {
      const box = stage.current!.getBoundingClientRect();
      setPose("peek");
      setFlip("none");
      setExcited(true);
      x.set(clamp(spot.left - box.left + spot.width / 2 - S / 2, 6, W - S - 6));
      y.set(spot.bottom - box.top);
      arrive();
      haptic.success();
      // Paws hooked over the top edge of the button.
      await go(y, spot.top - box.top - S * 0.8, { type: "spring", stiffness: 320, damping: 15 });
      say("found me!", 1500);
      setCheer((c) => c + 1);
      await wait(600);
      setCheer((c) => c + 1);
      setExcited(false);
      setKiss((k) => k + 1);
      await hold(1500);
      // The hiding spot is mid-letter, so ducking back down is the exit.
      await go(y, spot.bottom - box.top, { duration: 0.28, ease: "easeIn" });
    };
    if (seekRef) seekRef.current = (spot) => play(found(spot));

    // --- The last letter: signed, sealed, posted --------------------------------
    /**
     * Walks up the page to the end of the letter, rears up and stamps it with
     * both front paws, then posts it: carries the sealed letter in its mouth to
     * a little red postbox, pops it in, and curls up beside the stamp for good.
     * It never leaves this letter on its own. Everything it stands on
     * moves with the page if she scrolls meanwhile.
     */
    const sign = (spot: () => DOMRect, onPress: () => void) => async ({ go, wait, hold, walkTo, arrive }: Kit) => {
      let pressed = false;
      const press = () => {
        if (pressed) return;
        pressed = true;
        onPress();
      };
      // Measured against the stage every time: the sheet may still be sliding in.
      const rel = () => {
        const r = spot();
        const b = stage.current!.getBoundingClientRect();
        return { cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2 };
      };
      let last = rel().cy;
      // It stamps from below, facing away from her towards the page: its raised
      // paws (0.16 S below the top of its box) land 30 px under the stamp's
      // centre, where the prints go. Afterwards it hops up into the stamp's
      // row, so it never sits over the buttons below for long.
      const atPress = () => rel().cy + 30 - S * 0.16;
      const atRest = () => rel().cy + 30 - S * 0.95;
      const follow = () => {
        const now = rel().cy;
        const d = now - last;
        last = now;
        if (!d) return;
        y.set(y.get() + d);
        boxY.set(boxY.get() + d);
        feet += d;
      };
      scroller?.addEventListener("scroll", follow, { passive: true });
      try {
        const cx = rel().cx;
        const pressY = atPress();
        feet = pressY + S * 0.95;
        rot.set(0);
        squash.set(1);
        setLetter(null);
        if (!live.current.visible || y.get() !== pressY) {
          setVisible(false);
          x.set(cx < W / 2 ? offR : offL);
          y.set(pressY);
        }
        arrive();
        setVisible(true);
        await walkTo(cx - S / 2, 1.6, false);
        // The letter may have settled since it set off: line up exactly
        // under the stamp, so the paws land right where the prints appear.
        const exact = rel().cx - S / 2;
        if (Math.abs(exact - x.get()) > 1) await walkTo(exact, 1.2, false);
        setPose("sit");
        setFlip("none");
        say("✍︎", 900);
        await wait(600);
        // Turns its back to her, rears up with both paws high…
        setPose("back");
        setExcited(false);
        await go(y, atPress() - S * 0.22, { type: "spring", stiffness: 380, damping: 20 });
        await wait(420);
        // …and stamp!
        x.set(rel().cx - S / 2);
        await go(y, atPress(), { duration: 0.11, ease: "easeIn" });
        press();
        puff(x.get() + S / 2);
        await go(squash, [1, 0.86, 1.03, 1], { duration: 0.34, ease: "easeOut" });
        await wait(250);
        // Turns round, pleased with itself, and hops up beside its work.
        setPose("sit");
        setKiss((k) => k + 1);
        say("signed ♥", 1300);
        await wait(500);
        await go(y, [y.get(), atRest() - S * 0.12, atRest()], { duration: 0.45, ease: "easeOut" });
        feet = atRest() + S * 0.95;
        puff(x.get() + S / 2);
        setCheer((c) => c + 1);
        await hold(900);

        // Posting it: the sealed letter, in its mouth, off to the postbox.
        const toRight = cx < W * 0.55;
        const boxW = 58;
        const bx = toRight ? W - boxW - 14 : 14;
        boxX.set(toRight ? W + 20 : -boxW - 20);
        boxY.set(feet - 92);
        boxTilt.set(0);
        setPostbox(true);
        void go(boxX, bx, { type: "spring", stiffness: 170, damping: 18 });
        setLetter("mouth");
        haptic.open();
        say("special delivery!", 1500);
        await wait(700);
        // Stops beside the box, facing it, so the letter is right at the slot.
        await walkTo(toRight ? bx - S * 0.86 : bx + boxW - S * 0.14, 1.8, false);
        setPose("sit");
        setFlip(toRight ? "none" : "mirror");
        setLook(toRight ? 0.8 : -0.8);
        await wait(250);
        setLetter("drop");
        await wait(380);
        setLetter(null);
        haptic.success();
        getScore().chime(7);
        await go(boxTilt, [0, -5, 4, -2, 0], { duration: 0.5, ease: "easeOut" });
        setCheer((c) => c + 1);
        await wait(250);
        setCheer((c) => c + 1);
        setLook(0);
        setKiss((k) => k + 1);
        await hold(1600);
        void go(boxX, toRight ? W + 20 : -boxW - 20, { duration: 0.5, ease: "easeIn" });
        await wait(300);
        setPostbox(false);
        // Then it stays with her: back beside the stamp, curled up for good.
        stayScene = stayBeside(spot, toRight);
        scroller?.removeEventListener("scroll", follow);
        play(stayScene);
      } finally {
        press();
        scroller?.removeEventListener("scroll", follow);
        if (!stayScene) feet = groundFeet;
        setLetter(null);
        setPostbox(false);
      }
    };
    /** Beside the signed stamp, curled up, keeping her company for as long as she reads. */
    const stayBeside = (spot: () => DOMRect, right: boolean) => async ({ wait, hold, walkTo, plop }: Kit) => {
      const rel = () => {
        const r = spot();
        const b = stage.current!.getBoundingClientRect();
        return { cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2 };
      };
      const restY = () => rel().cy + 30 - S * 0.95;
      let last = rel().cy;
      const follow = () => {
        const now = rel().cy;
        const d = now - last;
        last = now;
        if (!d) return;
        y.set(y.get() + d);
        feet += d;
      };
      scroller?.addEventListener("scroll", follow, { passive: true });
      try {
        last = rel().cy;
        const cx = rel().cx;
        const ry = restY();
        feet = ry + S * 0.95;
        rot.set(0);
        squash.set(1);
        if (!live.current.visible || Math.abs(y.get() - ry) > 2) {
          // Coming back after something else: walk in along the paper.
          setVisible(false);
          x.set(right ? offR : offL);
          y.set(ry);
        }
        setVisible(true);
        await walkTo(clamp(right ? cx + 58 : cx - 58 - S, 6, W - S - 6), 1);
        await plop(right ? -0.5 : 0.5);
        setKiss((k) => k + 1);
        await hold(2200);
        for (let n = 0; ; n++) {
          setPose("loaf");
          await hold(7000);
          // Now and then it stirs, looks up at her, and settles again.
          setPose("sit");
          setLook(n % 2 ? 0.4 : -0.4);
          await wait(400);
          setLook(0);
          setKiss((k) => k + 1);
          if (n % 2) setCheer((c) => c + 1);
          await hold(1800);
        }
      } finally {
        scroller?.removeEventListener("scroll", follow);
        feet = groundFeet;
      }
    };
    if (signRef) signRef.current = (spot, onPress) => play(sign(spot, onPress));

    // --- The laser dot ----------------------------------------------------------
    let laser: { x: number; y: number } | null = null;
    /**
     * Her finger on the paper: the cat comes over, rears up under it and
     * reaches both paws up to catch it, batting away. It walks only when the
     * finger moves well away (and settles again once it is close), so it never
     * flickers between walking and sitting; small moves it follows with its
     * paw and a gentle shuffle.
     */
    const chase = async ({ wait, go, hold, walkTo }: Kit) => {
      if (!live.current.visible) {
        x.set(laser && laser.x < W / 2 ? offL : offR);
        y.set(ground);
      }
      setVisible(true);
      setProp(null);
      setExcited(true);
      setLookUp(false);
      rot.set(0);
      squash.set(1);
      if (y.get() !== ground) await go(y, ground, { duration: 0.25, ease: "easeIn" });
      let mode: "walk" | "reach" | null = null;
      let caught = 0;
      let last = performance.now();
      while (laser) {
        await wait(16);
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        if (!laser) break;
        const centre = x.get() + S / 2;
        // Stand right under the finger, so both paws reach up to it.
        const target = clamp(laser.x - S / 2, -S * 0.3, W - S * 0.7);
        const d = target - x.get();
        if (mode !== "walk" && Math.abs(d) > S * 0.6) {
          mode = "walk";
          setPose("walk");
          setPace(3);
          lastPrint = x.get();
        } else if (mode !== "reach" && (mode === null || Math.abs(d) < 6)) {
          mode = "reach";
          walking = false;
          puff(x.get() + S / 2);
          setFlip("none");
          setPose("reach");
          reachAngle.set(0);
        }
        if (mode === "walk") {
          // Trot over, easing off as it arrives.
          setFlip(d < 0 ? "mirror" : "none");
          walking = true;
          const speed = clamp(Math.abs(d) * 5, 90, SPEED * 3.4);
          x.set(x.get() + Math.sign(d) * Math.min(Math.abs(d), speed * dt));
          continue;
        }
        // Reaching: shuffle along a little, and aim both paws at the finger
        // (from between the shoulders).
        x.set(x.get() + d * Math.min(1, dt * 2.5));
        const sx = x.get() + S / 2;
        const sy = y.get() + (84 / 160) * S;
        const aim = clamp((Math.atan2(laser.x - sx, sy - laser.y) * 180) / Math.PI, -150, 150);
        reachAngle.set(reachAngle.get() + (aim - reachAngle.get()) * Math.min(1, dt * 10));
        setLook(clamp((laser.x - centre) / 60, -1, 1));
        setLookUp(laser.y < y.get() + S * 0.3);
        // Close enough to touch: got it! (Then straight back to batting.)
        if (Math.hypot(laser.x - sx, laser.y - sy) < S * 0.5 && now - caught > 1400) {
          caught = now;
          say("!", 700);
          haptic.tick();
        }
      }
      // The finger's gone. Where did it go?
      walking = false;
      setExcited(false);
      setPose("sit");
      setFlip("none");
      setLookUp(false);
      say("?", 1200);
      setLook(-0.9);
      await hold(800);
      setLook(0.9);
      await hold(800);
      setLook(0);
      await hold(700);
      await walkTo(x.get() + S / 2 < W / 2 ? offL : offR);
    };

    let pending: { id: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null = null;
    const bodySelect = { user: "", webkit: "" };
    const laserStart = (px: number, py: number) => {
      const box = stage.current!.getBoundingClientRect();
      laser = { x: px - box.left, y: py - box.top };
      dotX.set(laser.x);
      dotY.set(laser.y);
      setLaserOn(true);
      haptic.tap();
      // Holding still on text would start a selection; while the dot is on, nothing selects.
      window.getSelection()?.removeAllRanges();
      const st = document.body.style as CSSStyleDeclaration & { webkitUserSelect: string };
      bodySelect.user = st.userSelect;
      bodySelect.webkit = st.webkitUserSelect;
      st.userSelect = "none";
      st.webkitUserSelect = "none";
      play(chase);
    };
    const laserEnd = () => {
      if (pending) clearTimeout(pending.timer);
      pending = null;
      if (!laser) return;
      laser = null;
      setLaserOn(false);
      const st = document.body.style as CSSStyleDeclaration & { webkitUserSelect: string };
      st.userSelect = bodySelect.user;
      st.webkitUserSelect = bodySelect.webkit;
    };
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || onControl(e.target) || catEl.current?.contains(e.target as Node)) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const { clientX, clientY, pointerId } = e;
      if (pending) clearTimeout(pending.timer);
      pending = { id: pointerId, x: clientX, y: clientY, timer: setTimeout(() => {
        pending = null;
        laserStart(clientX, clientY);
      }, LASER_HOLD_MS) };
    };
    const onMove = (e: PointerEvent) => {
      if (pending && pending.id === e.pointerId && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > LASER_SLOP) {
        clearTimeout(pending.timer);
        pending = null;
      }
      if (laser) {
        const box = stage.current!.getBoundingClientRect();
        laser = { x: e.clientX - box.left, y: e.clientY - box.top };
        dotX.set(laser.x);
        dotY.set(laser.y);
      }
    };
    // While the dot is on, a moving finger steers it instead of scrolling the letter.
    const noScroll = (e: TouchEvent) => {
      if (laser && e.cancelable) e.preventDefault();
    };
    const noMenu = (e: Event) => {
      if (laser || pending) e.preventDefault();
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", laserEnd);
    window.addEventListener("pointercancel", laserEnd);
    window.addEventListener("blur", laserEnd);
    document.addEventListener("touchmove", noScroll, { passive: false });
    document.addEventListener("contextmenu", noMenu);

    // --- Company while she reads ---------------------------------------------
    let lastActive = Date.now();
    let napping = false;
    let wake: (() => void) | null = null;
    let companyDone = false;
    const company = async ({ walkTo, plop, wait, alive }: Kit) => {
      x.set(offL);
      y.set(ground);
      setVisible(true); // sneaks in quietly: no chirp
      await walkTo(W * 0.03, 0.8, false);
      await plop(0.4);
      await wait(400);
      setPose("loaf");
      napping = true;
      await new Promise<void>((r) => (wake = r));
      alive();
      napping = false;
      wake = null;
      // Startled awake.
      setExcited(true);
      setPose("sit");
      say("!", 800);
      await wait(600);
      setExcited(false);
      await walkTo(offL, 1.6, false);
    };
    const activity = () => {
      lastActive = Date.now();
      if (napping) wake?.();
    };
    const scroller = scrollRef?.current;
    scroller?.addEventListener("scroll", activity, { passive: true });
    window.addEventListener("pointerdown", activity, true);
    const idle = setInterval(() => {
      if (!busy && !companyDone && Date.now() - lastActive > IDLE_MS) {
        companyDone = true;
        play(company);
      }
    }, 1500);

    // Let the letter finish opening first, then the scene for this visit.
    // (Unless it has already been called over to sign the last letter.)
    const start = setTimeout(() => {
      if (!disposed && current.dead) play(scenes[mode]);
    }, 1100);

    return () => {
      disposed = true;
      current.dead = true;
      current.stop();
      sway?.stop();
      stopPrints();
      clearTimeout(start);
      clearInterval(idle);
      scroller?.removeEventListener("scroll", activity);
      window.removeEventListener("pointerdown", activity, true);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", laserEnd);
      window.removeEventListener("pointercancel", laserEnd);
      window.removeEventListener("blur", laserEnd);
      document.removeEventListener("touchmove", noScroll);
      document.removeEventListener("contextmenu", noMenu);
      laserEnd();
      stopStruggling();
      setHidden(false);
      if (seekRef) seekRef.current = null;
      if (signRef) signRef.current = null;
      interrupt.current?.();
      api.current = null;
    };
  }, [seed, finale, reduce, scrollRef, onHiding, seekRef, signRef, x, y, rot, squash, propX, propY, dotX, dotY, reachAngle, boxX, boxY, boxTilt]);

  // --- iPhone: keep a drag on the cat from turning into a scroll -------------
  // Safari can start scrolling (and cancel the pointer) before the drag gets far
  // enough to count as a lift; touch-action alone does not always stop it. A
  // non-passive touchmove that calls preventDefault does. Taps are unaffected.
  useEffect(() => {
    const el = stage.current;
    if (reduce || !el) return;
    const hold = (e: TouchEvent) => {
      if (press.current && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchmove", hold, { passive: false });
    return () => el.removeEventListener("touchmove", hold);
  }, [reduce]);

  // --- Eyes follow her touch --------------------------------------------------
  useEffect(() => {
    if (reduce) return;
    let reset: ReturnType<typeof setTimeout>;
    const onTouch = (e: PointerEvent) => {
      const { visible: v, pose: p, flip: f } = live.current;
      if (!v || p === "walk" || p === "dangle") return;
      const cx = x.get() + S / 2;
      // A finger close to a sitting cat gets swatted at.
      const near = Math.hypot(e.clientX - cx, e.clientY - (y.get() + S * 0.6)) < SWAT_REACH;
      if (p === "sit" && f === "none" && near && !catEl.current?.contains(e.target as Node) && !onControl(e.target)) {
        const dir = e.clientX < cx ? -1 : 1;
        setSwat((s) => ({ n: s.n + 1, dir }));
        animate(rot, [0, 6 * dir, 0], { duration: 0.55, ease: "easeOut" });
        haptic.tick();
      }
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 140));
      setLook(dx);
      setLookUp(f !== "upside" && e.clientY < y.get() + S * 0.3);
      clearTimeout(reset);
      reset = setTimeout(() => {
        setLook(0);
        setLookUp(false);
      }, 1600);
    };
    window.addEventListener("pointerdown", onTouch, true);
    return () => {
      clearTimeout(reset);
      window.removeEventListener("pointerdown", onTouch, true);
    };
  }, [reduce, x, y, rot]);

  if (reduce) return null;

  const inner = flip === "mirror" ? "scaleX(-1)" : flip === "upside" ? "rotate(180deg)" : undefined;
  // Where the speech bubble sits, relative to the cat's head in each pose.
  const bubble =
    flip === "upside"
      ? { top: S * 0.9, left: S / 2 }
      : pose === "walk"
        ? { top: S * 0.1, left: S / 2 + (flip === "mirror" ? -1 : 1) * S * 0.34 }
        : pose === "belly"
          ? { top: S * 0.42, left: S * 0.3 }
          : pose === "peek"
          ? { top: S * 0.14, left: S / 2 }
          : pose === "loaf"
            ? { top: S * 0.36, left: S * 0.38 }
            : pose === "dangle"
              ? { top: S * 0.02, left: S * 0.95 }
              : { top: -S * 0.02, left: S / 2 };

  return (
    <motion.div
      ref={stage}
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden text-paper-ink"
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
    >
      <div ref={safeTop} className="invisible absolute h-[var(--safe-top)]" />
      <div ref={safeBottom} className="invisible absolute h-[var(--safe-bottom)]" />

      {/* Paw prints fading on the paper */}
      {prints.map((p) => (
        <motion.svg
          key={p.id}
          viewBox="0 0 20 20"
          className="absolute top-0 left-0 h-[15px] w-[15px]"
          style={{ x: p.x - 7, y: p.y - 7, rotate: p.r }}
          initial={{ opacity: 0.42, scale: 0.8 }}
          animate={{ opacity: 0, scale: 1 }}
          transition={{ duration: 2.6, ease: "easeIn" }}
          onAnimationComplete={() => setPrints((ps) => ps.filter((x) => x.id !== p.id))}
          aria-hidden
        >
          <g fill="#2b2a33">
            <ellipse cx="10" cy="13" rx="5" ry="4.2" />
            <circle cx="4.2" cy="7.5" r="2" />
            <circle cx="8" cy="4.6" r="2" />
            <circle cx="12" cy="4.6" r="2" />
            <circle cx="15.8" cy="7.5" r="2" />
          </g>
        </motion.svg>
      ))}

      {/* Dust puffs when she plops down, lands or skids */}
      {puffs.map((p) => (
        <div key={p.id} className="absolute top-0 left-0" style={{ transform: `translate(${p.x}px, ${p.y}px)` }} aria-hidden>
          {[-1, 0, 1].map((d) => (
            <motion.span
              key={d}
              className="absolute block size-3 rounded-full bg-[#b9b0a3]"
              initial={{ opacity: 0.55, x: -6, y: -6, scale: 0.6 }}
              animate={{ opacity: 0, x: -6 + d * 26, y: -6 - 8 - Math.abs(d) * 2, scale: 1.8 }}
              transition={{ duration: 0.55, ease: "easeOut" }}
              onAnimationComplete={d === 1 ? () => setPuffs((ps) => ps.filter((x) => x.id !== p.id)) : undefined}
            />
          ))}
        </div>
      ))}

      {prop === "yarn" && (
        <motion.div className="absolute top-0 left-0 h-[30px] w-[30px]" style={{ x: propX, y: propY, rotate: propSpin }} aria-hidden>
          <Yarn />
        </motion.div>
      )}
      {prop === "butterfly" && (
        <motion.div className="absolute top-0 left-0 h-[34px] w-[34px]" style={{ x: propX, y: propY }} aria-hidden>
          <Butterfly />
        </motion.div>
      )}

      {/* The little red postbox, for posting the last letter */}
      <AnimatePresence>
        {postbox && (
          <motion.div
            key="postbox"
            className="absolute top-0 left-0 h-[92px] w-[58px]"
            style={{ x: boxX, y: boxY, rotate: boxTilt, originX: 0.5, originY: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            aria-hidden
          >
            <Postbox />
          </motion.div>
        )}
      </AnimatePresence>

      {visible && (
        <motion.div
          ref={catEl}
          className="pointer-events-auto absolute top-0 left-0 touch-none select-none [-webkit-touch-callout:none]"
          style={{
            x,
            y,
            rotate: rot,
            scaleY: squash,
            width: S,
            height: S,
            originX: 0.5,
            originY: pose === "dangle" ? HOLD_AT : flip === "upside" ? 0 : 1,
          }}
          // Drag upwards to pick the cat up; rubbing side to side is petting.
          onPointerDown={(e) => {
            press.current = { x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), lifted: false };
          }}
          onPointerMove={(e) => {
            const p = press.current;
            if (!p) return;
            if (!p.lifted) {
              const dx = e.clientX - p.x;
              const dy = e.clientY - p.y;
              if (dy < -16 && -dy > Math.abs(dx) * 1.1) {
                p.lifted = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                api.current?.grab(e.clientX, e.clientY);
              }
              return;
            }
            const now = performance.now();
            const vx = ((e.clientX - p.lx) / Math.max(8, now - p.lt)) * 16;
            p.lx = e.clientX;
            p.lt = now;
            api.current?.move(e.clientX, e.clientY, vx);
          }}
          onPointerUp={() => {
            const p = press.current;
            press.current = null;
            if (p?.lifted) api.current?.release();
          }}
          onPointerCancel={() => {
            const p = press.current;
            press.current = null;
            if (p?.lifted) api.current?.release();
          }}
        >
          <div className="relative h-full w-full" style={{ transform: inner }}>
            {/* The sealed letter: held in its mouth, then popped into the postbox */}
            <AnimatePresence>
              {letter && (
                <motion.div
                  key="letter"
                  className="pointer-events-none absolute z-10 h-[24px] w-[32px]"
                  style={{ translateX: "-50%", translateY: "-50%" }}
                  initial={{ left: pose === "walk" ? S * 0.86 : S * 0.5, top: pose === "walk" ? S * 0.6 : S * 0.56, scale: 0.3, rotate: -18, opacity: 0 }}
                  animate={
                    letter === "drop"
                      ? { left: S * 1.11, top: S * 0.3, scale: 0.55, rotate: 0, opacity: 0, transition: { duration: 0.38, ease: [0.4, 0, 0.6, 1] } }
                      : { left: pose === "walk" ? S * 0.86 : S * 0.5, top: pose === "walk" ? S * 0.6 : S * 0.56, scale: 1, rotate: pose === "walk" ? -8 : 0, opacity: 1 }
                  }
                  exit={{ opacity: 0, transition: { duration: 0.1 } }}
                  transition={{ type: "spring", stiffness: 420, damping: 22 }}
                >
                  <Envelope />
                </motion.div>
              )}
            </AnimatePresence>
            <Cat
              pose={pose}
              look={flip === "upside" ? -look : look}
              lookUp={lookUp}
              pace={pace}
              cheer={cheer}
              kiss={kiss}
              excited={excited}
              swat={swat.n}
              swatDir={swat.dir}
              struggle={struggle}
              reachAngle={reachAngle}
              className="h-full w-full drop-shadow-[0_6px_10px_rgba(43,42,51,0.25)]"
              label={label}
              onPet={() => {
                if (interrupt.current) interrupt.current();
                else holdUntil.current = Math.max(holdUntil.current, Date.now() + 1800);
              }}
            />
          </div>

          {/* A little speech bubble, so you can tell what she's thinking */}
          <AnimatePresence>
            {emote && (
              <motion.span
                key={emote.id}
                className="font-hand pointer-events-none absolute min-w-[36px] rounded-full border border-paper-ink/10 bg-paper px-3 py-0.5 text-center text-[23px] leading-tight font-bold whitespace-nowrap text-paper-ink shadow-[0_6px_16px_rgba(43,42,51,0.28)]"
                style={{ top: bubble.top, left: bubble.left, translateX: "-50%", translateY: "-100%" }}
                initial={{ opacity: 0, scale: 0.4, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
                transition={{ type: "spring", stiffness: 500, damping: 22 }}
                aria-hidden
              >
                {emote.text}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      {/* The laser dot, under her finger, above the cat */}
      <AnimatePresence>
        {laserOn && (
          <motion.div
            key="dot"
            className="absolute top-0 left-0"
            style={{ x: dotX, y: dotY }}
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.3, transition: { duration: 0.15 } }}
            transition={{ type: "spring", stiffness: 500, damping: 26 }}
            aria-hidden
          >
            <motion.span
              className="absolute -top-5 -left-5 block size-10 rounded-full bg-redpen/25 blur-[3px]"
              animate={{ scale: [0.85, 1.15, 0.85] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
            />
            <span className="absolute -top-[7px] -left-[7px] block size-[14px] rounded-full bg-redpen shadow-[0_0_10px_3px_rgba(216,67,61,0.55)] ring-2 ring-white/70" />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/** A sealed love letter: cream envelope, red heart seal. */
function Envelope() {
  return (
    <svg viewBox="0 0 32 24" className="h-full w-full overflow-visible drop-shadow-[0_2px_2px_rgba(43,42,51,0.3)]">
      <rect x="1" y="1" width="30" height="22" rx="2.5" fill="#fff8ec" stroke="#d9c9ad" strokeWidth="1" />
      <path d="M1.5 2.5 L16 13.5 L30.5 2.5" fill="none" stroke="#d9c9ad" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M16 18 C11 14.5 11.5 10.5 14 10.5 C15 10.5 15.6 11.1 16 11.8 C16.4 11.1 17 10.5 18 10.5 C20.5 10.5 21 14.5 16 18Z" fill="#c8323d" />
    </svg>
  );
}

/** A little red pillar postbox: domed cap, letter slot, a heart on the door. */
function Postbox() {
  return (
    <svg viewBox="0 0 58 92" className="h-full w-full overflow-visible drop-shadow-[0_6px_8px_rgba(43,42,51,0.25)]">
      <ellipse cx="29" cy="90" rx="26" ry="3" fill="#000" opacity="0.18" />
      <rect x="6" y="20" width="46" height="68" rx="5" fill="#d33a36" />
      <path d="M4 22 C4 6 54 6 54 22 Z" fill="#b92d2a" />
      <rect x="3" y="19" width="52" height="6" rx="3" fill="#a82724" />
      {/* Letter slot */}
      <rect x="14" y="31" width="30" height="5" rx="2.5" fill="#3a1614" />
      <rect x="12" y="29" width="34" height="2" rx="1" fill="#e9625d" opacity="0.6" />
      {/* Door, with a heart */}
      <rect x="13" y="44" width="32" height="34" rx="4" fill="#c2322f" stroke="#a82724" strokeWidth="1.2" />
      <path d="M29 68 C22 63 22.5 56 26 56 C27.4 56 28.4 56.9 29 58 C29.6 56.9 30.6 56 32 56 C35.5 56 36 63 29 68Z" fill="#fff5ea" />
      <rect x="4" y="84" width="50" height="5" rx="2" fill="#8f211f" />
      <path d="M10 26 V82" stroke="#fff" strokeWidth="2" opacity="0.14" strokeLinecap="round" />
    </svg>
  );
}

function Yarn() {
  return (
    <svg viewBox="0 0 30 30" className="h-full w-full overflow-visible">
      <circle cx="15" cy="15" r="14" fill="#ff8fb1" />
      <g stroke="#e0627a" strokeWidth="1.4" fill="none" strokeLinecap="round">
        <path d="M4 10 C12 14 18 14 26 9" />
        <path d="M3 17 C11 21 19 21 27 16" />
        <path d="M9 3 C6 12 7 20 11 28" />
        <path d="M19 2 C23 10 23 20 18 28" />
      </g>
      <circle cx="10" cy="9" r="3" fill="#fff" opacity="0.35" />
    </svg>
  );
}

function Butterfly() {
  return (
    <svg viewBox="0 0 34 34" className="h-full w-full overflow-visible">
      <motion.g animate={{ scaleX: [1, 0.25, 1] }} transition={{ duration: 0.28, repeat: Infinity, ease: "easeInOut" }} style={{ transformBox: "view-box", originX: "17px", originY: "17px" }}>
        <path d="M17 16 C10 4 2 6 4 14 C5 19 12 19 17 17Z" fill="#c3a6ff" />
        <path d="M17 18 C11 20 6 26 10 29 C13 31 16 25 17 19Z" fill="#ffd36b" />
        <path d="M17 16 C24 4 32 6 30 14 C29 19 22 19 17 17Z" fill="#c3a6ff" />
        <path d="M17 18 C23 20 28 26 24 29 C21 31 18 25 17 19Z" fill="#ffd36b" />
      </motion.g>
      <path d="M17 11 V24" stroke="#2b2a33" strokeWidth="2" strokeLinecap="round" />
      <path d="M17 11 l-3 -4 M17 11 l3 -4" stroke="#2b2a33" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}
