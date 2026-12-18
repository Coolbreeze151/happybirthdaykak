"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import { unlock } from "@/app/actions";
import { haptic } from "@/lib/haptics";
import { getScore, type Scene } from "@/lib/score";
import type { CardData } from "@/lib/types";
import { Backdrop, MOOD_COLOR, type Mood } from "./Backdrop";
import { Cat } from "./Cat";
import { CakeScene } from "./CakeScene";
import { FinalePrelude, ReportCard } from "./Finale";
import { Gate, type Answer } from "./Gate";
import { Intro } from "./Intro";
import { LetterGrid, LetterSheet } from "./Letters";

type Phase = "boot" | "welcome" | "gate" | "intro" | "letters" | "cake" | "report";
const READ_KEY = "kak-read-v1";
const ANSWER_KEY = "kak-answer-v1";
const WISH_KEY = "kak-wished-v1";

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode or storage blocked; the card still works, it just won't remember.
  }
}

/** Tints Chrome's address bar (and the status bar when installed) on Android. */
function useThemeColor(color: string) {
  useEffect(() => {
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", color));
  }, [color]);
}

/** Keeps the screen from dimming while she's reading or making a wish. */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        const l = await navigator.wakeLock.request("screen");
        if (cancelled) void l.release();
        else lock = l;
      } catch {
        // Battery saver or unsupported; not essential.
      }
    };
    void acquire();
    const onVis = () => {
      if (!document.hidden) void acquire();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release();
    };
  }, [active]);
}

export function Experience() {
  const [card, setCard] = useState<CardData | null>(null);
  const [phase, setPhase] = useState<Phase>("boot");
  const [openId, setOpenId] = useState<string | null>(null);
  const [shared, setShared] = useState(true);
  const [prelude, setPrelude] = useState(false);
  const [read, setRead] = useState<Set<string>>(() => new Set());
  const [wished, setWished] = useState(false);
  const musicStarted = useRef(false);

  // --- Start-up: remember her on this phone -----------------------------
  // After she answers once, the answer is kept on his phone and re-checked
  // with the server on later visits, so she doesn't have to answer again. The
  // server never hands out the letters without a correct answer. Return
  // visits open with a "Welcome back" tap, which is also what lets the music
  // start (browsers block sound until the person taps).
  const pendingUnlock = useRef<ReturnType<typeof unlock> | null>(null);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setRead(new Set(load<string[]>(READ_KEY, [])));
    setWished(load<boolean>(WISH_KEY, false));
    const answer = load<Answer | null>(ANSWER_KEY, null);
    if (!answer) {
      setPhase("gate");
      return;
    }
    // Fetch in the background so the card opens instantly on tap.
    pendingUnlock.current = unlock(...answer);
    setPhase("welcome");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const openReturning = async () => {
    getScore().prime();
    try {
      const res = await pendingUnlock.current!;
      if (res.ok) {
        setCard(res.card);
        setPhase("intro");
        startMusic();
        return;
      }
    } catch {
      // Fall through to asking the question again.
    }
    save(ANSWER_KEY, null);
    setPhase("gate");
  };

  const markRead = useCallback((id: string) => {
    setRead((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev).add(id);
      save(READ_KEY, [...next]);
      return next;
    });
  }, []);

  // --- Music -------------------------------------------------------------
  // Always on. It starts on the tap that opens the card, pauses while she's in
  // another app, and resumes when he comes back.
  function startMusic() {
    musicStarted.current = true;
    getScore().start();
  }

  useEffect(() => {
    const onTap = () => getScore().ensureRunning();
    window.addEventListener("pointerup", onTap, true);
    return () => window.removeEventListener("pointerup", onTap, true);
  }, []);

  useEffect(() => {
    // Pause when she switches apps or locks the phone; resume on return.
    const onVis = () => {
      if (!musicStarted.current) return;
      if (document.hidden) getScore().stop();
      else getScore().start();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // --- Back gesture (Android back, iPhone edge swipe) ----------------------
  // Each step forward adds a history entry, so the system back gesture
  // closes the open letter or returns to the previous screen instead of
  // leaving the card.
  const stateRef = useRef({ phase, openId, prelude });
  useEffect(() => {
    stateRef.current = { phase, openId, prelude };
  });

  useEffect(() => {
    const onPop = () => {
      const s = stateRef.current;
      if (s.openId || s.prelude) {
        setOpenId(null);
        setPrelude(false);
      } else if (s.phase === "report") setPhase("cake");
      else if (s.phase === "cake") setPhase("letters");
      else if (s.phase === "letters") setPhase("intro");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Keep the page behind an open letter from scrolling.
  useEffect(() => {
    document.body.style.overflow = openId ? "hidden" : "";
  }, [openId]);

  const pushStep = () => history.pushState({ hb: Date.now() }, "");

  // --- Navigation --------------------------------------------------------
  const letters = card?.letters ?? [];
  const regular = letters.filter((l) => !l.finale);
  const finale = letters.find((l) => l.finale);

  const show = (id: string) => {
    setOpenId(id);
    markRead(id);
    getScore().chime(letters.findIndex((l) => l.id === id));
  };

  const openFromGrid = (id: string) => {
    const l = letters.find((x) => x.id === id);
    if (!l) return;
    pushStep();
    if (l.finale) {
      setPrelude(true);
      return;
    }
    setShared(true);
    show(id);
  };

  // Close the current letter, then open another, so the card visibly
  // returns to the grid before the next one expands.
  const switchTo = (id: string) => {
    setOpenId(null);
    setTimeout(() => {
      setShared(true);
      show(id);
    }, 420);
  };

  // Open the last letter underneath the dark "Saved the best for last" screen,
  // and only fade that screen away once the letter has settled, so the bright
  // letter grid never flashes through in between.
  const finishPrelude = () => {
    if (!finale) return;
    setShared(false);
    show(finale.id);
    setTimeout(() => setPrelude(false), 550);
  };

  const nextFor = (id: string): { label: string; action: () => void } | null => {
    const current = letters.find((l) => l.id === id);
    if (current?.finale) {
      return {
        label: "One last thing ✦",
        action: () => {
          setOpenId(null);
          setPhase("cake");
        },
      };
    }
    const i = regular.findIndex((l) => l.id === id);
    const order = [...regular.slice(i + 1), ...regular.slice(0, i)];
    const unread = order.find((l) => !read.has(l.id));
    if (unread) return { label: `Next: from ${unread.from} →`, action: () => switchTo(unread.id) };
    if (finale) {
      return {
        label: `Open the last letter, from ${finale.from} ✦`,
        action: () => {
          setOpenId(null);
          setTimeout(() => setPrelude(true), 300);
        },
      };
    }
    return null;
  };

  const open = letters.find((l) => l.id === openId) ?? null;
  const intimate = phase === "cake" || phase === "report" || prelude || !!open?.finale;
  const mood: Mood = intimate ? "night" : phase === "letters" ? "desk" : "board";

  // The cake scene switches to "celebrate" itself once the candles are out.
  const scene: Scene = intimate ? "finale" : "letters";
  useEffect(() => {
    getScore().setScene(phase === "report" || (phase === "cake" && wished) ? "celebrate" : scene);
  }, [scene, phase, wished]);

  useThemeColor(open ? (open.finale ? "#0b1230" : open.palette[0]) : MOOD_COLOR[mood]);
  useWakeLock(!!open || phase === "cake");

  return (
    <MotionConfig reducedMotion="user">
      <div className="grain relative isolate min-h-dvh">
        <Backdrop mood={mood} />

        <LayoutGroup>
          <AnimatePresence mode="wait">
            {phase === "welcome" && <WelcomeBack key="welcome" onOpen={openReturning} />}
            {phase === "gate" && (
              <Gate
                key="gate"
                onUnlock={(c, answer) => {
                  save(ANSWER_KEY, answer);
                  setCard(c);
                  setPhase("intro");
                  startMusic();
                }}
              />
            )}
            {phase === "intro" && card && (
              <Intro
                key="intro"
                card={card}
                onContinue={() => {
                  pushStep();
                  setPhase("letters");
                  window.scrollTo({ top: 0 });
                }}
              />
            )}
            {phase === "letters" && card && (
              <LetterGrid
                key="letters"
                letters={card.letters}
                read={read}
                openId={openId}
                nickname={card.nickname}
                catName={card.catName}
                onOpen={openFromGrid}
              />
            )}
            {phase === "cake" && card && (
              <CakeScene
                key="cake"
                card={card}
                cut={wished}
                onCut={() => {
                  setWished(true);
                  save(WISH_KEY, true);
                }}
                onReport={() => {
                  pushStep();
                  setPhase("report");
                  window.scrollTo({ top: 0 });
                }}
                onBack={() => history.back()}
              />
            )}
            {phase === "report" && card && <ReportCard key="report" card={card} onBack={() => history.back()} />}
          </AnimatePresence>

          <AnimatePresence>
            {open && (
              <LetterSheet
                key={open.id}
                letter={open}
                index={letters.indexOf(open)}
                total={letters.length}
                shared={shared}
                catLabel={card?.catName ?? "Your cat"}
                next={nextFor(open.id)}
                onClose={() => history.back()}
              />
            )}
          </AnimatePresence>
        </LayoutGroup>

        <AnimatePresence>
          {prelude && finale && <FinalePrelude key="prelude" from={finale.from} onDone={finishPrelude} />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

function WelcomeBack({ onOpen }: { onOpen: () => Promise<void> }) {
  const [opening, setOpening] = useState(false);
  return (
    <motion.main
      className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-6 pb-[calc(var(--safe-bottom)+28px)] text-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 0.97, filter: "blur(6px)" }}
      transition={{ duration: 0.5 }}
    >
      <motion.div
        className="h-32 w-32"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: opening ? [0, -10, 0] : 0 }}
        transition={opening ? { y: { duration: 0.6, repeat: Infinity } } : { delay: 0.1 }}
      >
        <Cat pose="sit" className="h-full w-full" />
      </motion.div>
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="font-hand chalk mt-5 text-[28px] leading-none"
      >
        Welcome back, Kakak
      </motion.p>
      <motion.h1
        initial={{ opacity: 0, y: 14, filter: "blur(8px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{ delay: 0.35, duration: 0.8 }}
        className="font-display mt-3 text-[44px] leading-[1.02] tracking-[-0.02em]"
      >
        Your card is <span className="text-gold italic">waiting.</span>
      </motion.h1>
      <motion.button
        type="button"
        disabled={opening}
        whileTap={{ scale: 0.96 }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.7 }}
        onClick={() => {
          haptic.open();
          setOpening(true);
          void onOpen();
        }}
        className="mt-10 h-16 w-full rounded-full bg-chalk text-[17px] font-semibold text-board-deep shadow-[0_12px_40px_-12px_rgba(243,239,228,0.45)]"
      >
        {opening ? "Opening…" : "Open my card"}
      </motion.button>
      <p className="mt-4 text-[13px] text-chalk-muted">Turn your sound up 🎧</p>
    </motion.main>
  );
}
