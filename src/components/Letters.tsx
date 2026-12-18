"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { haptic } from "@/lib/haptics";
import { getScore } from "@/lib/score";
import type { Letter } from "@/lib/types";
import { Cat } from "./Cat";
import { CatVisit } from "./CatVisit";
import { Emblem } from "./Emblems";
import { GoldStar, RedTick, Stamp } from "./Marks";
import { PawPrint, PawSignature } from "./PawSignature";

const spring = { type: "spring", stiffness: 260, damping: 30 } as const;

type GridProps = {
  letters: Letter[];
  read: Set<string>;
  openId: string | null;
  nickname: string;
  catName: string | null;
  onOpen: (id: string) => void;
};

export function LetterGrid({ letters, read, openId, nickname, catName, onOpen }: GridProps) {
  const regular = letters.filter((l) => !l.finale);
  const finale = letters.find((l) => l.finale);
  const readCount = regular.filter((l) => read.has(l.id)).length;
  const finaleReady = readCount === regular.length;

  return (
    <motion.main
      className="relative mx-auto w-full max-w-md px-5 pt-[calc(var(--safe-top)+56px)] pb-[calc(var(--safe-bottom)+40px)] text-paper-ink"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <p className="text-[12px] font-semibold tracking-[0.3em] text-paper-muted uppercase">{nickname}’s desk</p>
        <h2 className="font-display mt-3 text-[40px] leading-[1.02] tracking-[-0.02em]">
          Letters from
          <br />
          <span className="text-redpen italic">the whole family.</span>
        </h2>

        {/* A classroom sticker chart: one gold star per letter read */}
        <div className="mt-6 flex items-center gap-3 rounded-[20px] border border-paper-ink/10 bg-paper/80 px-4 py-3 shadow-[0_8px_24px_-16px_rgba(43,42,51,0.4)] backdrop-blur">
          <div className="flex flex-1 gap-1.5" role="img" aria-label={`${readCount} of ${regular.length} letters read`}>
            {regular.map((l) => (
              <span key={l.id} className="relative grid aspect-square flex-1 place-items-center rounded-full border-[1.5px] border-dashed border-paper-ink/20">
                {read.has(l.id) && <GoldStar className="absolute inset-[-14%] h-[128%] w-[128%]" />}
              </span>
            ))}
          </div>
          <span className="shrink-0 text-[13px] font-medium text-paper-muted tabular-nums">
            {readCount} of {regular.length} read
          </span>
        </div>
      </motion.header>

      <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-4">
        {regular.map((l, i) => (
          <motion.div
            key={l.id}
            initial={{ opacity: 0, y: 30, rotate: 0 }}
            animate={{ opacity: 1, y: 0, rotate: i % 2 ? 0.8 : -0.8 }}
            transition={{ delay: 0.2 + i * 0.07, ...spring }}
            className="aspect-[3/4]"
          >
            {openId === l.id ? (
              <div className="h-full w-full rounded-[16px] border-2 border-dashed border-paper-ink/10" />
            ) : (
              <ExerciseBook letter={l} isRead={read.has(l.id)} onOpen={() => onOpen(l.id)} />
            )}
          </motion.div>
        ))}

        {finale && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + regular.length * 0.07, ...spring }}
            className="col-span-2 mt-16"
          >
            <FinaleEnvelope
              letter={finale}
              nickname={nickname}
              catName={catName}
              ready={finaleReady}
              progress={readCount}
              total={regular.length}
              onOpen={() => onOpen(finale.id)}
            />
          </motion.div>
        )}
      </div>

      <p className="mt-8 text-center text-[13px] text-paper-muted">Tip: tap a book to open it. Swipe back to close.</p>
    </motion.main>
  );
}

/** The Name label on the front of every Malaysian exercise book. */
function BookLabel({ from, deep, large }: { from: string; deep: string; large?: boolean }) {
  const caption = "shrink-0 font-semibold tracking-[0.12em] text-paper-muted uppercase";
  // Handwriting leans right: a last letter's tail can reach past its box, and
  // truncate's overflow clip would cut it off. The padding gives it room.
  const ink = "font-hand min-w-0 truncate pr-[0.25em]";
  if (large) {
    // Centred on the open letter, so the name sits under the emblem.
    const row = "flex items-baseline justify-center gap-2 border-b border-dotted border-paper-ink/25";
    return (
      <div className="w-[min(280px,84%)] rounded-[10px] bg-paper px-4 py-3 text-left text-paper-ink">
        <div className={row}>
          <span className={`${caption} text-[10px]`}>Name</span>
          <span className={`${ink} text-[26px] leading-[1.25] font-bold`} style={{ color: deep }}>
            {from}
          </span>
        </div>
      </div>
    );
  }
  // Stacked on the small cover, so full names fit.
  return (
    <div className="w-full rounded-[10px] bg-paper px-2.5 pt-1.5 pb-1 text-left text-paper-ink shadow-[0_1px_0_rgba(0,0,0,0.06)]">
      <span className={`${caption} block text-[8px] leading-[10px]`}>Name</span>
      <span className="font-hand line-clamp-2 block border-b border-dotted border-paper-ink/25 pr-[0.25em] text-[clamp(16px,5.2vw,21px)] leading-[1.15] font-bold break-words" style={{ color: deep }}>
        {from}
      </span>
    </div>
  );
}

function ExerciseBook({ letter, isRead, onOpen }: { letter: Letter; isRead: boolean; onOpen: () => void }) {
  const [light, deep] = letter.palette;
  return (
    <motion.button
      type="button"
      layoutId={`card-${letter.id}`}
      onClick={() => {
        haptic.open();
        onOpen();
      }}
      whileTap={{ scale: 0.96 }}
      transition={spring}
      className="relative flex h-full w-full flex-col overflow-hidden pl-[18px] text-left select-none shadow-[0_18px_34px_-18px_rgba(43,42,51,0.55),0_2px_0_rgba(0,0,0,0.05)]"
      style={{ borderRadius: 16, background: `linear-gradient(155deg, ${light} 0%, ${deep} 125%)` }}
      aria-label={`Open the letter from ${letter.from}${isRead ? " (read)" : ""}`}
    >
      {/* Spine with stitching */}
      <span className="pointer-events-none absolute inset-y-0 left-0 w-[14px] bg-black/[0.14]" />
      <span className="pointer-events-none absolute inset-y-2 left-[6px] border-l-2 border-dashed border-white/55" />
      <span className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full bg-white/30 blur-2xl" />

      <motion.span layout="position" className="relative flex h-7 items-center justify-end pt-3 pr-3">
        {!isRead && (
          <span className="flex items-center gap-1.5 rounded-full bg-paper/85 px-2.5 py-1 text-[11px] font-semibold text-paper-ink">
            <span className="size-1.5 animate-pulse rounded-full bg-redpen" /> New
          </span>
        )}
      </motion.span>

      {/* The illustration takes whatever room the label leaves. */}
      <motion.span layout="position" className="relative flex min-h-0 flex-1 items-center justify-center py-1 pr-[18px]">
        <Emblem kind={letter.emblem} palette={["#ffffff", deep]} className="aspect-square h-full max-h-[96px] w-auto" />
      </motion.span>

      <motion.span layout="position" className="relative block pr-3 pb-3">
        <BookLabel from={letter.from} deep={deep} />
      </motion.span>

      {isRead && (
        <>
          <GoldStar className="absolute top-1.5 right-1.5 h-11 w-11 drop-shadow-[0_3px_4px_rgba(0,0,0,0.2)]" />
          <RedTick className="absolute top-2.5 left-[22px] h-8 w-8" delay={0.15} />
        </>
      )}
    </motion.button>
  );
}

type FinaleProps = {
  letter: Letter;
  nickname: string;
  catName: string | null;
  ready: boolean;
  progress: number;
  total: number;
  onOpen: () => void;
};

/**
 * The last letter: an envelope with the cat asleep on top. Cats sit on
 * whatever you most need, so it won't budge until every other letter is read.
 */
function FinaleEnvelope({ letter, nickname, catName, ready, progress, total, onOpen }: FinaleProps) {
  const [grumble, setGrumble] = useState(0);
  const cat = catName ?? "The cat";
  const remaining = total - progress;

  return (
    <div className="relative">
      <motion.button
        type="button"
        onClick={() => {
          if (ready) {
            haptic.open();
            onOpen();
          } else {
            haptic.error();
            setGrumble((g) => g + 1);
          }
        }}
        whileTap={{ scale: ready ? 0.97 : 0.99 }}
        animate={ready ? { boxShadow: ["0 18px 40px -20px rgba(201,134,43,0.4)", "0 18px 60px -8px rgba(245,184,46,0.75)"] } : undefined}
        transition={ready ? { duration: 1.6, repeat: Infinity, repeatType: "mirror" } : undefined}
        className="relative block aspect-[16/10] w-full overflow-hidden rounded-[18px] bg-[#fffaf0] text-left shadow-[0_18px_40px_-20px_rgba(43,42,51,0.55)] select-none"
        aria-label={ready ? `Open the last letter, from ${letter.from}` : `Sealed: the letter from ${letter.from} opens after the other ${total}`}
      >
        {/* Back flap */}
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 320 200" preserveAspectRatio="none" aria-hidden>
          <path d="M0 0 H320 L160 112Z" fill="#f4ead6" />
          <path d="M0 0 L160 112 L320 0" stroke="rgba(43,42,51,0.1)" strokeWidth="1.5" fill="none" />
          <path d="M0 200 L130 96 M320 200 L190 96" stroke="rgba(43,42,51,0.06)" strokeWidth="1.5" fill="none" />
        </svg>

        {/* Wax seal */}
        <motion.span
          className="absolute top-[56%] left-1/2 grid size-[54px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full shadow-[0_4px_10px_rgba(120,20,30,0.35)]"
          style={{ background: "radial-gradient(circle at 35% 30%, #e6605b, #b3262c 70%, #8e1b22)" }}
          animate={ready ? { scale: [1, 1.08, 1] } : undefined}
          transition={{ duration: 1.4, repeat: Infinity }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
            <path d="M12 20 C6 15.5 3 12.5 3 9 C3 6.5 5 4.5 7.5 4.5 C9.5 4.5 11 5.6 12 7.2 C13 5.6 14.5 4.5 16.5 4.5 C19 4.5 21 6.5 21 9 C21 12.5 18 15.5 12 20Z" fill="rgba(255,255,255,0.28)" stroke="rgba(90,10,16,0.45)" strokeWidth="1" />
          </svg>
        </motion.span>

        {/* Address, handwritten */}
        <span className="font-hand absolute bottom-3.5 left-5 text-[#24306b]">
          <span className="block text-[18px] leading-tight opacity-70">Untuk: {nickname}</span>
          <span className="block text-[26px] leading-tight font-bold">From {letter.from}</span>
        </span>

        <span
          className={`absolute top-3.5 left-4 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            ready ? "bg-gold/90 text-paper-ink" : "bg-paper-ink/[0.07] text-paper-muted"
          }`}
        >
          {ready ? "Saved for last ✦" : "Sealed"}
        </span>
      </motion.button>

      {/* The cat: asleep on the envelope, then sitting beside it once it's ready. */}
      <AnimatePresence mode="popLayout" initial={false}>
        {ready ? (
          <motion.div
            key="awake"
            className="absolute -top-[86px] right-2 h-[104px] w-[104px]"
            initial={{ opacity: 0, x: -40, y: -30 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            transition={{ type: "spring", stiffness: 140, damping: 14 }}
          >
            <Cat pose="sit" look={-0.8} className="h-full w-full" label={cat} />
          </motion.div>
        ) : (
          <motion.div
            key="asleep"
            className="absolute -top-[66px] right-3 h-[118px] w-[118px] text-paper-ink"
            exit={{ opacity: 0, y: -30, scale: 0.9, transition: { duration: 0.35 } }}
          >
            <Cat pose="loaf" className="h-full w-full" label={`${cat}, asleep on the letter`} />
            <AnimatePresence>
              {grumble > 0 && (
                <motion.span
                  key={grumble}
                  initial={{ opacity: 0, y: 6, scale: 0.8 }}
                  animate={{ opacity: [0, 1, 1, 0], y: [6, 0, 0, -4], scale: 1 }}
                  transition={{ duration: 1.8, times: [0, 0.15, 0.8, 1] }}
                  className="font-hand pointer-events-none absolute top-1 -left-[104px] rounded-2xl rounded-br-sm bg-paper px-3 py-1 text-[19px] whitespace-nowrap shadow-md"
                  aria-hidden
                >
                  Mrrp. Not yet.
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-3 px-1" aria-live="polite">
        {ready ? (
          <p className="text-[15px] font-medium text-[#9a5f12]">{cat === "The cat" ? "The cat’s" : `${cat}’s`} moved. It’s ready: tap to open ✦</p>
        ) : (
          <>
            <p className="text-[14px] leading-snug text-paper-muted">
              {cat === "The cat" ? "The cat’s" : `${cat}’s`} guarding this one.{" "}
              {remaining === total
                ? `Read the other ${total} letters first.`
                : `${remaining} more to go before it’ll move.`}
            </p>
            <div className="mt-2.5 flex gap-1.5">
              {Array.from({ length: total }, (_, i) => (
                <motion.span
                  key={i}
                  className="h-1.5 flex-1 rounded-full"
                  initial={false}
                  animate={{ backgroundColor: i < progress ? "#f5b82e" : "rgba(43,42,51,0.12)" }}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

type SheetProps = {
  letter: Letter;
  index: number;
  total: number;
  shared: boolean;
  catLabel: string;
  next: { label: string; action: () => void } | null;
  onClose: () => void;
};

export function LetterSheet({ letter, index, total, shared, catLabel, next, onClose }: SheetProps) {
  const [light, deep] = letter.palette;
  const paragraphs = letter.body.trim().split(/\n\s*\n/);
  const scroller = useRef<HTMLDivElement>(null);
  const { scrollY, scrollYProgress } = useScroll({ container: scroller });
  // A compact top bar fades in once the big header has scrolled away.
  const barOpacity = useTransform(scrollY, [170, 250], [0, 1]);
  const titleY = useTransform(scrollY, [170, 250], [8, 0]);
  const love = !!letter.finale;
  const [marked, setMarked] = useState(false);
  // The last letter: the cat comes and stamps it with both paws.
  const [signed, setSigned] = useState(false);
  const sign = useRef<((spot: () => DOMRect, onPress: () => void) => void) | null>(null);
  const markSpot = useRef<HTMLDivElement>(null);
  // Hide & seek: the cat hides behind the "Back to all letters" button.
  const [hiding, setHiding] = useState(false);
  const seek = useRef<((spot: DOMRect) => void) | null>(null);

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [letter.id]);

  return (
    <motion.div
      layoutId={shared ? `card-${letter.id}` : undefined}
      initial={shared ? undefined : { opacity: 0, scale: 0.92, y: 40 }}
      animate={shared ? undefined : { opacity: 1, scale: 1, y: 0 }}
      exit={shared ? undefined : { opacity: 0, scale: 0.96, y: 30 }}
      transition={spring}
      className="fixed inset-0 z-40 overflow-hidden bg-paper"
      style={{ borderRadius: 0 }}
      role="dialog"
      aria-modal="true"
      aria-label={`Letter from ${letter.from}`}
    >
      {/* Top bar: always reachable, and it condenses as she scrolls. */}
      <motion.div
        className="absolute inset-x-0 top-0 z-10"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { duration: 0.1 } }}
        transition={{ delay: 0.2 }}
      >
        <motion.div className="absolute inset-0 border-b border-paper-ink/10 bg-paper/85 backdrop-blur-xl" style={{ opacity: barOpacity }} />
        <div className="relative flex items-center gap-3 px-4 pt-[calc(var(--safe-top)+12px)] pb-3">
          <button
            type="button"
            onClick={onClose}
            className={`grid size-12 shrink-0 place-items-center rounded-full backdrop-blur ${love ? "bg-white/15 text-white active:bg-white/25" : "bg-white/50 text-paper-ink active:bg-white/70"}`}
            aria-label="Close letter"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <motion.p
            className="font-display min-w-0 flex-1 truncate text-[19px] text-paper-ink italic"
            style={{ opacity: barOpacity, y: titleY }}
            aria-hidden
          >
            From {letter.from}
          </motion.p>
          <span
            className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold tabular-nums backdrop-blur ${love ? "bg-white/15 text-white" : "bg-white/50 text-paper-ink"}`}
          >
            {index + 1} / {total}
          </span>
        </div>
        <motion.div
          className="absolute bottom-0 left-0 h-[2px] w-full origin-left"
          style={{ scaleX: scrollYProgress, opacity: barOpacity, backgroundColor: deep }}
        />
      </motion.div>

      <div ref={scroller} className="h-full overflow-y-auto overscroll-contain">
        <header
          className="relative overflow-hidden px-6 pt-[calc(var(--safe-top)+68px)] pb-9"
          style={{
            background: love
              ? "radial-gradient(circle at 75% 15%, rgba(255,214,140,0.25) 0%, transparent 45%), linear-gradient(170deg, #0b1230 0%, #24184a 100%)"
              : `linear-gradient(155deg, ${light} 0%, ${deep} 125%)`,
          }}
        >
          {love ? (
            <NightSky />
          ) : (
            <span className="pointer-events-none absolute -top-16 -right-16 size-64 rounded-full bg-white/30 blur-3xl" />
          )}
          {/* Fades in after the card has expanded, so nothing looks stretched mid-morph. */}
          <motion.div
            className="relative flex flex-col items-center text-center"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ delay: 0.25 }}
          >
            <Emblem kind={letter.emblem} palette={love ? letter.palette : ["#ffffff", deep]} size={140} />
            {love ? (
              <>
                <p className="mt-2 text-[12px] font-semibold tracking-[0.24em] text-white/60 uppercase">Saved for last</p>
                <h2 className="font-display text-[48px] leading-none font-medium text-[#ffe3a3] italic">{letter.from}</h2>
              </>
            ) : (
              <div className="mt-2 flex w-full justify-center">
                <BookLabel from={letter.from} deep={deep} large />
              </div>
            )}
          </motion.div>
        </header>

        <motion.article
          className={`${love ? "bg-[#fff8f1]" : "ruled"} min-h-[60dvh] pt-8 pr-6 pb-[calc(var(--safe-bottom)+40px)] text-paper-ink ${love ? "pl-7" : "pl-11"}`}
          style={love ? undefined : { backgroundPosition: "0 -5px" }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
        >
          <div className="mx-auto max-w-md">
            {paragraphs.map((p, i) => (
              <motion.p
                key={`${letter.id}-${i}`}
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ delay: 0.45 + Math.min(i, 8) * 0.12, duration: 0.6 }}
                className="font-reading mb-8 text-[18px] leading-[32px] whitespace-pre-line"
              >
                {p}
              </motion.p>
            ))}

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.8 }}
              className="font-hand text-right text-[32px] leading-[64px] font-bold"
              style={{ color: love ? "#b3262c" : deep }}
            >
              {[letter.signoff ?? (love ? "With all my love," : "Love,"), letter.from].filter(Boolean).join(" ")}
            </motion.p>

            {/* When she reaches the end, it gets "marked": a gold star or, for the last letter, a kiss of wax. */}
            <motion.div
              ref={markSpot}
              className="relative mt-4 flex h-16 items-center justify-center gap-3"
              onViewportEnter={() => {
                if (marked) return;
                setMarked(true);
                if (love) {
                  // The cat walks up and presses the stamp itself. If it can't
                  // (reduced motion, or it never arrives), the stamp still lands.
                  let done = false;
                  const press = () => {
                    if (done) return;
                    done = true;
                    setSigned(true);
                    haptic.stamp();
                    getScore().stamp();
                  };
                  if (sign.current && markSpot.current) {
                    const el = markSpot.current;
                    sign.current(() => el.getBoundingClientRect(), press);
                    setTimeout(press, 12000);
                  } else setTimeout(press, 350);
                  return;
                }
                setTimeout(() => {
                  haptic.stamp();
                  getScore().stamp();
                }, 350);
              }}
              viewport={{ once: true, amount: 1, root: scroller }}
              aria-hidden
            >
              {love
                ? signed && (
                    <>
                      {/* Both front paws come down just under the stamp, like a signature:
                          34 px either side of its centre and 30 px below, where the cat's paws land */}
                      <PawPrint size={30} rotate={-14} className="absolute top-1/2 left-1/2 mt-[15px] -ml-[49px]" />
                      <Stamp pressed color="#b3262c" className="text-[13px]">
                        <span>Forever</span>
                        <span className="mt-1 text-[10px] tracking-[0.2em]">& always</span>
                      </Stamp>
                      <PawPrint size={30} rotate={10} className="absolute top-1/2 left-1/2 mt-[15px] ml-[19px]" />
                    </>
                  )
                : marked && (
                  <>
                    <GoldStar className="h-14 w-14" delay={0.3} />
                    <Stamp delay={0.45} className="text-[12px]">
                      <span>Read</span>
                      <span className="mt-1 text-[10px] tracking-[0.2em]">with love</span>
                    </Stamp>
                  </>
                )}
              {/* …and the cat co-signs with an inky paw print. */}
              {!love && <PawSignature trigger={marked} delay={1250} size={44} />}
            </motion.div>

            <div className="mt-8 flex flex-col gap-3">
              {next && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    haptic.open();
                    next.action();
                  }}
                  className="h-14 w-full rounded-full text-[16px] font-semibold text-white shadow-lg"
                  style={{ background: love ? "linear-gradient(120deg, #24306b, #0b1230)" : `linear-gradient(120deg, ${deep}, #2b2a33)` }}
                >
                  {next.label}
                </motion.button>
              )}
              <div className="relative">
                <HidingCat hiding={hiding} onFind={(spot) => seek.current?.(spot)} />
                <button
                  type="button"
                  onClick={onClose}
                  className="relative z-10 h-14 w-full rounded-full border border-paper-ink/15 bg-paper text-[16px] font-medium active:bg-paper-ink/5"
                >
                  Back to all letters
                </button>
              </div>
            </div>
          </div>
        </motion.article>
      </div>

      {/* Every time a letter opens, the cat drops by, with a different little scene for each letter. */}
      <CatVisit seed={index} finale={love} label={catLabel} scrollRef={scroller} onHiding={setHiding} seekRef={seek} signRef={love ? sign : undefined} />
    </motion.div>
  );
}

/**
 * Hide & seek: the cat crouches behind the "Back to all letters" button. Its
 * ears and eyes peek over the top edge, glancing about and ducking now and
 * then, and its tail sticks out at the other end, swishing. Tapping either one
 * (each a 56 px target or larger) tells the cat it has been found.
 */
function HidingCat({ hiding, onFind }: { hiding: boolean; onFind: (spot: DOMRect) => void }) {
  const [look, setLook] = useState(0);
  const [ducked, setDucked] = useState(false);

  // Glance left, right, centre… and every so often duck out of sight for a moment.
  useEffect(() => {
    if (!hiding) return;
    const glances = [-0.9, 0, 0.9, 0];
    let step = 0;
    let duck: ReturnType<typeof setTimeout> | undefined;
    const t = setInterval(() => {
      step++;
      if (step % 5 === 4) {
        setDucked(true);
        duck = setTimeout(() => setDucked(false), 900);
      } else setLook(glances[step % glances.length]);
    }, 1400);
    return () => {
      clearInterval(t);
      clearTimeout(duck);
    };
  }, [hiding]);

  const find = (e: React.MouseEvent<HTMLButtonElement>) => {
    haptic.tap();
    // The cat pops up from behind the button, above the part she tapped.
    const part = e.currentTarget.getBoundingClientRect();
    const button = (e.currentTarget.parentElement ?? e.currentTarget).getBoundingClientRect();
    onFind(new DOMRect(part.x, button.y, part.width, button.height));
  };

  return (
    <AnimatePresence>
      {hiding && (
        <motion.button
          key="head"
          type="button"
          aria-label="A cat is peeking over the button. Tap to find it"
          className="absolute -top-[58px] left-8 z-0 h-[96px] w-[96px]"
          initial={{ y: 48 }}
          animate={{ y: ducked ? 44 : 0 }}
          exit={{ y: 48, transition: { duration: 0.2, ease: "easeIn" } }}
          transition={{ type: "spring", stiffness: 320, damping: 22 }}
          onClick={find}
        >
          <Cat pose="peek" pettable={false} look={look} className="h-full w-full" />
        </motion.button>
      )}
      {hiding && (
        <motion.button
          key="tail"
          type="button"
          aria-label="A tail is sticking out from behind the button. Tap to find the cat"
          className="absolute -top-11 right-8 z-0 flex size-14 items-end justify-center"
          initial={{ y: 36, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 36, opacity: 0, transition: { duration: 0.2, ease: "easeIn" } }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
          onClick={find}
        >
          <svg viewBox="0 0 40 60" className="h-[52px] w-[36px] overflow-visible" aria-hidden>
            <defs>
              <linearGradient id="hiding-tail" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#45403a" />
                <stop offset="1" stopColor="#2a2724" />
              </linearGradient>
            </defs>
            <motion.path
              d="M20 64 C20 44 10 36 12 22 C14 10 26 8 28 16"
              stroke="url(#hiding-tail)"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
              animate={{ rotate: [-10, 12] }}
              transition={{ duration: 0.9, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
              style={{ transformBox: "view-box", originX: "20px", originY: "60px" }}
            />
            {/* Tabby rings on the tail */}
            <motion.path
              d="M20 64 C20 44 10 36 12 22 C14 10 26 8 28 16"
              stroke="#1c1a17"
              strokeOpacity="0.88"
              strokeWidth="10"
              strokeDasharray="3 7"
              fill="none"
              animate={{ rotate: [-10, 12] }}
              transition={{ duration: 0.9, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
              style={{ transformBox: "view-box", originX: "20px", originY: "60px" }}
            />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/** Stars and a crescent moon behind the last letter's header. */
function NightSky() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <path d="M62 150 a22 22 0 1 0 20 32 a17 17 0 1 1 -20 -32z" fill="#ffe3a3" opacity="0.85" />
      {Array.from({ length: 34 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 97) % 400}
          cy={(i * 53) % 300}
          r={i % 4 === 0 ? 1.6 : 0.9}
          fill="#fff6dc"
          style={{ animation: `twinkle ${2 + (i % 4)}s ease-in-out ${(i % 7) * 0.4}s infinite` }}
        />
      ))}
    </svg>
  );
}
