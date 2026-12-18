"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { haptic } from "@/lib/haptics";
import { getScore } from "@/lib/score";
import type { CardData } from "@/lib/types";
import { Stamp } from "./Marks";
import { PawSignature } from "./PawSignature";

/** A short, dark pause before the last letter. */
export function FinalePrelude({ from, onDone }: { from: string; onDone: () => void }) {
  const lines = ["Saved the best for last.", `This one is from ${from}.`];
  const [step, setStep] = useState(0);
  // Finish once only: a tap to skip, or the timer, whichever comes first. The
  // screen stays up a moment longer while the letter settles in behind it.
  const finished = useRef(false);
  const [leaving, setLeaving] = useState(false);
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setLeaving(true);
    onDone();
  };
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });

  useEffect(() => {
    const timers = [setTimeout(() => setStep(1), 2200), setTimeout(() => finishRef.current(), 4600)];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-night/95 px-8 text-center text-[#fff3dc] backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8 }}
      onClick={finish}
      style={{ pointerEvents: leaving ? "none" : undefined }}
    >
      <AnimatePresence mode="wait">
        <motion.p
          key={step}
          className="font-display text-[34px] leading-tight italic"
          initial={{ opacity: 0, y: 12, filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -12, filter: "blur(10px)" }}
          transition={{ duration: 0.9 }}
        >
          {lines[step]}
        </motion.p>
      </AnimatePresence>
      <motion.p className="absolute bottom-[calc(var(--safe-bottom)+28px)] text-[12px] text-white/50" animate={{ opacity: leaving ? 0 : 1 }}>
        tap to skip
      </motion.p>
    </motion.div>
  );
}

/**
 * The very end: a school report card for the best Kakak, graded by the family.
 */
export function ReportCard({ card, onBack }: { card: CardData; onBack: () => void }) {
  const family = card.letters.map((l) => l.from);
  const rows = card.report.lines;
  const stampAt = 0.9 + rows.length * 0.28 + 0.5;
  const year = card.newYear - 1;

  useEffect(() => {
    const t = setTimeout(() => {
      haptic.stamp();
      getScore().stamp();
    }, stampAt * 1000 + 150);
    return () => clearTimeout(t);
  }, [stampAt]);

  return (
    <motion.main
      className="relative mx-auto w-full max-w-md px-5 pt-[calc(var(--safe-top)+40px)] pb-[calc(var(--safe-bottom)+32px)]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.article
        initial={{ y: 60, opacity: 0, rotate: 2 }}
        animate={{ y: 0, opacity: 1, rotate: -0.6 }}
        transition={{ type: "spring", stiffness: 90, damping: 16 }}
        className="relative overflow-hidden rounded-[22px] bg-paper p-6 text-paper-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)]"
      >
        {/* Header, like a school report */}
        <div className="border-b-2 border-double border-paper-ink/25 pb-4 text-center">
          <p className="text-[11px] font-bold tracking-[0.28em] text-paper-muted uppercase">Our Family School</p>
          <h2 className="font-display mt-1.5 text-[30px] leading-tight font-semibold">Report Card</h2>
          <p className="text-[13px] text-paper-muted">{year} · with love</p>
        </div>

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
          {[
            ["Name", `${card.name} (${card.nickname})`],
            ["Class", "Most Loved · Paling Disayangi"],
            ["Age", `${card.age}, dan masih muda`],
            ["Attendance", `${card.age} / ${card.age} tahun 💯`],
          ].map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-[11px] font-bold tracking-[0.14em] text-paper-muted uppercase leading-[22px]">{k}</dt>
              <dd className="font-hand border-b border-dotted border-paper-ink/25 text-[20px] leading-[22px]">{v}</dd>
            </div>
          ))}
        </dl>

        <table className="mt-5 w-full border-collapse text-left">
          <thead>
            <tr className="border-y border-paper-ink/20 text-[11px] font-bold tracking-[0.14em] text-paper-muted uppercase">
              <th className="py-2 font-bold">Subject</th>
              <th className="py-2 text-right font-bold">Grade</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.subject} className="border-b border-paper-ink/10">
                <td className="py-2.5 pr-2 text-[15px] leading-snug">{r.subject}</td>
                <td className="relative w-16 py-2.5 text-right">
                  <motion.span
                    className="font-hand inline-block text-[28px] leading-none font-bold text-redpen"
                    initial={{ opacity: 0, scale: 1.6, rotate: -12 }}
                    animate={{ opacity: 1, scale: 1, rotate: -6 }}
                    transition={{ delay: 0.9 + i * 0.28, type: "spring", stiffness: 400, damping: 18 }}
                  >
                    {r.grade}
                  </motion.span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-5">
          <p className="text-[11px] font-bold tracking-[0.14em] text-paper-muted uppercase">Remarks</p>
          <p className="font-hand mt-1 text-[22px] leading-[1.25] text-[#24306b]">{card.report.remark}</p>
        </div>

        <div className="mt-5 border-t border-paper-ink/15 pt-4">
          <p className="text-[11px] font-bold tracking-[0.14em] text-paper-muted uppercase">Signed by</p>
          <p className="font-hand mt-1 pr-[7.5rem] text-[22px] leading-[1.3]">
            {family.join(" · ")} <span className="text-paper-muted">· and one very bulat kucing</span> <PawSignature trigger delay={Math.round((stampAt + 1.1) * 1000)} size={34} />
          </p>
        </div>

        <div className="pointer-events-none absolute right-3 bottom-4">
          <Stamp delay={stampAt} className="text-[13px]">
            <span>Passed</span>
            <span className="mt-1 text-[10px] tracking-[0.2em]">with distinction</span>
          </Stamp>
        </div>
      </motion.article>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: stampAt + 0.8 }}
        className="font-display mt-8 text-center text-[22px] leading-snug text-[#fff3dc] italic"
      >
        Happy birthday, {card.title} {card.name}.
        <br />
        <span className="text-white/60">We love you.</span>
      </motion.p>

      <button
        type="button"
        onClick={() => {
          haptic.tap();
          onBack();
        }}
        className="mt-6 h-14 w-full rounded-full border border-white/15 bg-night/60 text-[16px] font-medium text-[#fff3dc] backdrop-blur-md active:bg-white/10"
      >
        Back to the cake
      </button>
    </motion.main>
  );
}
