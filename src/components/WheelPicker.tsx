"use client";

import { useCallback, useEffect, useRef } from "react";
import { haptic } from "@/lib/haptics";

// Rows shrink on short screens so the whole page fits without scrolling.
const ITEM_H = "clamp(30px, 5dvh, 44px)";
const VISIBLE = 5;
// A looping wheel repeats its items and quietly re-centres when it settles,
// so it can be spun either way forever (01 sits right below 31, Jan below Dec).
const COPIES = 9;
const MID = Math.floor(COPIES / 2);

type Props<T extends string | number> = {
  label: string;
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Wrap around at the ends, like the day and month wheels on a phone. */
  loop?: boolean;
  className?: string;
};

/**
 * A native-feeling scroll wheel built on CSS scroll snapping, with a 3D
 * barrel effect and a haptic tick for every notch.
 */
export function WheelPicker<T extends string | number>({ label, items, value, onChange, loop = false, className }: Props<T>) {
  const n = items.length;
  const copies = loop ? COPIES : 1;
  const base = loop ? MID * n : 0;
  const rows = Array.from({ length: n * copies }, (_, i) => ({ ...items[i % n], copy: Math.floor(i / n), index: i }));

  const scroller = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lastRow = useRef(base + Math.max(0, items.findIndex((i) => i.value === value)));
  const rowH = useRef(44);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined);

  const paint = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const center = el.scrollTop / rowH.current;
    // Only rows near the centre are visible, so only those need painting.
    const from = Math.max(0, Math.floor(center) - 4);
    const to = Math.min(itemRefs.current.length - 1, Math.ceil(center) + 4);
    for (let i = from; i <= to; i++) {
      const node = itemRefs.current[i];
      if (!node) continue;
      const d = Math.max(-2.6, Math.min(2.6, i - center));
      node.style.transform = `rotateX(${d * -22}deg) translateZ(0) scale(${1 - Math.abs(d) * 0.06})`;
      node.style.opacity = String(Math.max(0.12, 1 - Math.abs(d) * 0.36));
    }
  }, []);

  const jumpTo = useCallback(
    (row: number) => {
      const el = scroller.current!;
      el.scrollTop = row * rowH.current;
      lastRow.current = row;
      paint();
    },
    [paint],
  );

  // Position the wheel on the initial value.
  useEffect(() => {
    const measure = () => {
      rowH.current = itemRefs.current[0]?.parentElement?.getBoundingClientRect().height || 44;
    };
    measure();
    jumpTo(lastRow.current);
    // Keep the selected row centred if the screen height changes.
    const onResize = () => {
      measure();
      jumpTo(lastRow.current);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(settle.current);
    };
    // Only on mount: afterwards the wheel is the source of truth.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = () => {
    const el = scroller.current!;
    paint();
    const row = Math.max(0, Math.min(rows.length - 1, Math.round(el.scrollTop / rowH.current)));
    if (row !== lastRow.current) {
      const changed = row % n !== lastRow.current % n;
      lastRow.current = row;
      if (changed) {
        haptic.tick();
        onChange(items[row % n].value);
      }
    }
    if (loop) {
      // Once it comes to rest, slip back to the middle copy (invisible: same item).
      clearTimeout(settle.current);
      settle.current = setTimeout(() => {
        const at = Math.round(el.scrollTop / rowH.current);
        const home = base + (at % n);
        if (home !== at) jumpTo(home);
      }, 160);
    }
  };

  const nudge = (dir: 1 | -1) => {
    scroller.current!.scrollBy({ top: dir * rowH.current, behavior: "smooth" });
  };

  return (
    <div className={`relative ${className ?? ""}`}>
      <div
        ref={scroller}
        role="listbox"
        aria-label={label}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          nudge(e.key === "ArrowDown" ? 1 : -1);
        }}
        className="no-scrollbar relative snap-y snap-mandatory overflow-y-scroll overscroll-contain outline-none [perspective:600px]"
        style={{
          height: `calc(${ITEM_H} * ${VISIBLE})`,
          paddingBlock: `calc(${ITEM_H} * ${Math.floor(VISIBLE / 2)})`,
          maskImage: "linear-gradient(to bottom, transparent, black 30%, black 70%, transparent)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent, black 30%, black 70%, transparent)",
        }}
      >
        {rows.map((item) => {
          // Screen readers hear one copy of the list, not nine.
          const primary = item.copy === (loop ? MID : 0);
          return (
            <div
              key={`${item.copy}-${item.value}`}
              role={primary ? "option" : undefined}
              aria-hidden={primary ? undefined : true}
              aria-selected={primary ? item.value === value : undefined}
              onClick={() => scroller.current?.scrollTo({ top: item.index * rowH.current, behavior: "smooth" })}
              className="snap-center select-none"
              style={{ height: ITEM_H }}
            >
              {/* Transform lives on the inner element so snap points stay exact. */}
              <div
                ref={(node) => {
                  itemRefs.current[item.index] = node;
                }}
                className="flex h-full items-center justify-center text-[length:clamp(19px,3dvh,22px)] font-medium text-chalk tabular-nums will-change-transform"
                style={{ transformOrigin: "center center -60px", opacity: 0.12 }}
              >
                {item.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
