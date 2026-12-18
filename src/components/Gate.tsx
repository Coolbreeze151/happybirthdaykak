"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { unlock } from "@/app/actions";
import { haptic } from "@/lib/haptics";
import { getScore } from "@/lib/score";
import type { CardData } from "@/lib/types";
import { GoldStar, RedTick } from "./Marks";
import { WheelPicker } from "./WheelPicker";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1).padStart(2, "0") }));
const MONTH_ITEMS = MONTHS.map((m, i) => ({ value: i + 1, label: m }));
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR - 1950 + 1 }, (_, i) => ({ value: 1950 + i, label: String(1950 + i) }));

// Written in the margin in red pen, like a teacher's comments.
const WRONG = [
  "Hmm. That’s someone else’s birthday.",
  "Close, but no gold star. Try again?",
  "Are you sure you’re who we think you are? 🕵️",
  "Hint: it’s the very last day of the year. 🎆",
  "Hint: the whole country counts down on your birthday.",
  "Still stuck? Ask Faris. He definitely knows.",
];

export type Answer = [day: number, month: number, year: number];

const HEADLINE = ["Only", "one", "person", "in", "the", "world", "can", "open", "this."];

export function Gate({ onUnlock }: { onUnlock: (card: CardData, answer: Answer) => void }) {
  const [day, setDay] = useState(1);
  const [month, setMonth] = useState(1);
  const [year, setYear] = useState(2000);
  const [attempts, setAttempts] = useState(0);
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();
  const shake = useAnimationControls();

  const submit = () => {
    haptic.tap();
    // Must happen inside the tap: it's what allows the music to play once she's in.
    getScore().prime();
    startTransition(async () => {
      const res = await unlock(day, month, year);
      if (res.ok) {
        haptic.success();
        setSuccess(true);
        setTimeout(() => onUnlock(res.card, [day, month, year]), 2100);
      } else {
        haptic.error();
        setAttempts((a) => a + 1);
        void shake.start({ x: [0, -14, 12, -9, 6, -3, 0], transition: { duration: 0.5 } });
      }
    });
  };

  // Sizes and gaps scale with the screen height so everything, button
  // included, fits on one screen without scrolling.
  return (
    <motion.main
      className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-[calc(var(--safe-top)+clamp(12px,2.5dvh,40px))] pb-[calc(var(--safe-bottom)+clamp(12px,2.5dvh,28px))]"
      exit={{ opacity: 0, scale: 1.04, filter: "blur(8px)" }}
      transition={{ duration: 0.6 }}
    >
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="inline-flex items-center gap-2 self-start rounded-full border border-chalk-line bg-white/5 px-3 py-1.5 text-[13px] text-chalk-muted backdrop-blur-md"
      >
        <LockGlyph open={success} />
        Sealed with love · for Kakak only
      </motion.div>

      <motion.p
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3 }}
        className="font-hand chalk mt-[clamp(10px,2dvh,28px)] text-[length:clamp(21px,3.4dvh,26px)] leading-none"
      >
        Soalan 1 <span className="text-[0.78em] text-chalk-muted">(1 markah)</span>
      </motion.p>

      <h1 className="font-display mt-1.5 text-[length:clamp(28px,min(5.3dvh,10vw),42px)] leading-[1.02] font-medium tracking-[-0.02em]">
        {HEADLINE.map((w, i) => (
          <motion.span
            key={i}
            className={`mr-[0.22em] inline-block ${w === "one" ? "text-gold italic" : ""}`}
            initial={{ opacity: 0, y: 24, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: 0.4 + i * 0.07, type: "spring", stiffness: 140, damping: 18 }}
          >
            {w}
          </motion.span>
        ))}
      </h1>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2 }}
        className="mt-[clamp(8px,1.6dvh,16px)] text-[length:clamp(16px,2.5dvh,17px)] leading-snug text-chalk"
      >
        When did your story begin?
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.4, type: "spring", stiffness: 90, damping: 16 }}
        className="mt-[clamp(12px,2.6dvh,32px)]"
      >
        {/* A little slate in a wooden frame */}
        <motion.div
          animate={shake}
          className="relative overflow-hidden rounded-[30px] p-[7px] shadow-[0_30px_70px_-24px_rgba(0,0,0,0.7)]"
          style={{ background: "linear-gradient(145deg, #b8875c 0%, #8a5c38 55%, #6e4629 100%)" }}
        >
          <div className="relative overflow-hidden rounded-[24px] bg-board-deep p-2 shadow-[inset_0_2px_12px_rgba(0,0,0,0.5)]">
            {/* Selection band */}
            <div className="pointer-events-none absolute inset-x-2 top-1/2 h-[clamp(30px,5dvh,44px)] -translate-y-1/2 rounded-2xl border border-chalk/20 bg-chalk/[0.07]" />
            <div className="relative grid grid-cols-[1fr_1.2fr_1.4fr] gap-1">
              <WheelPicker label="Day" items={DAYS} value={day} onChange={setDay} loop />
              <WheelPicker label="Month" items={MONTH_ITEMS} value={month} onChange={setMonth} loop />
              <WheelPicker label="Year" items={YEARS} value={year} onChange={setYear} />
            </div>

            <AnimatePresence>
              {success && (
                <motion.div
                  className="absolute inset-0 grid place-items-center bg-paper text-paper-ink"
                  initial={{ clipPath: "circle(0% at 50% 50%)" }}
                  animate={{ clipPath: "circle(150% at 50% 50%)" }}
                  transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
                >
                  <div className="relative flex items-center gap-4">
                    <RedTick className="h-20 w-20" delay={0.35} />
                    <div className="text-left">
                      <motion.div
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.8 }}
                        className="font-hand text-[44px] leading-none font-bold text-redpen"
                      >
                        Betul!
                      </motion.div>
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-1 text-[15px] font-medium text-paper-muted">
                        It’s you · welcome in
                      </motion.div>
                    </div>
                    <GoldStar className="absolute -top-8 -right-10 h-14 w-14" delay={1.1} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>

      <div className="mt-[clamp(6px,1.4dvh,20px)] min-h-[clamp(30px,5dvh,48px)] text-center" aria-live="polite">
        <AnimatePresence mode="wait">
          {attempts > 0 && !success && (
            <motion.p
              key={attempts}
              initial={{ opacity: 0, y: 8, rotate: -1 }}
              animate={{ opacity: 1, y: 0, rotate: -1 }}
              exit={{ opacity: 0, y: -8 }}
              className="font-hand text-[length:clamp(20px,3.2dvh,24px)] leading-tight text-[#ff9f98]"
            >
              ✗ {WRONG[Math.min(attempts - 1, WRONG.length - 1)]}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <motion.button
        type="button"
        onClick={submit}
        disabled={pending || success}
        whileTap={{ scale: 0.96 }}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6 }}
        className="relative mt-auto h-[clamp(52px,8dvh,64px)] w-full shrink-0 overflow-hidden rounded-full bg-chalk text-[17px] font-semibold text-board-deep shadow-[0_12px_40px_-12px_rgba(243,239,228,0.45)] disabled:opacity-95"
      >
        <span className="relative">{success ? "Correct ✓" : pending ? "Marking…" : "Check my answer"}</span>
        {pending && (
          <motion.span
            className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/80 to-transparent"
            initial={{ x: "-120%" }}
            animate={{ x: "320%" }}
            transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
          />
        )}
      </motion.button>
    </motion.main>
  );
}

function LockGlyph({ open }: { open: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <motion.path
        d="M7 11V8a5 5 0 0 1 10 0v3"
        animate={{ y: open ? -3 : 0, rotate: open ? -18 : 0 }}
        style={{ originX: "7px", originY: "11px" }}
      />
      <rect x="4.5" y="11" width="15" height="10" rx="3" />
    </svg>
  );
}
