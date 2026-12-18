"use client";

import { useCallback, useEffect, useRef } from "react";
import { haptic } from "@/lib/haptics";

// Rows shrink a little on short screens so the whole page still fits.
const ITEM_H = "clamp(34px, 5.6dvh, 44px)";
const VISIBLE = 5;

type Props<T extends string | number> = {
  label: string;
  items: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

/**
 * A native-feeling scroll wheel built on CSS scroll snapping, with a 3D
 * barrel effect and a haptic tick for every notch.
 */
export function WheelPicker<T extends string | number>({ label, items, value, onChange, className }: Props<T>) {
  const scroller = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lastIndex = useRef(items.findIndex((i) => i.value === value));
  // The row height in pixels, measured from the layout since it depends on the screen.
  const rowH = useRef(44);

  const paint = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const center = el.scrollTop / rowH.current;
    itemRefs.current.forEach((node, i) => {
      if (!node) return;
      const d = Math.max(-2.6, Math.min(2.6, i - center));
      node.style.transform = `rotateX(${d * -22}deg) translateZ(0) scale(${1 - Math.abs(d) * 0.06})`;
      node.style.opacity = String(Math.max(0.12, 1 - Math.abs(d) * 0.36));
    });
  }, []);

  // Position the wheel on the initial value.
  useEffect(() => {
    const el = scroller.current!;
    const measure = () => {
      rowH.current = itemRefs.current[0]?.parentElement?.getBoundingClientRect().height || 44;
    };
    measure();
    const idx = Math.max(0, items.findIndex((i) => i.value === value));
    el.scrollTop = idx * rowH.current;
    lastIndex.current = idx;
    paint();
    // Keep the selected row centred if the screen height changes.
    const onResize = () => {
      measure();
      el.scrollTop = lastIndex.current * rowH.current;
      paint();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // Only on mount: afterwards the wheel is the source of truth.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = () => {
    const el = scroller.current!;
    paint();
    const idx = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / rowH.current)));
    if (idx !== lastIndex.current) {
      lastIndex.current = idx;
      haptic.tick();
      onChange(items[idx].value);
    }
  };

  const nudge = (dir: 1 | -1) => {
    const el = scroller.current!;
    el.scrollBy({ top: dir * rowH.current, behavior: "smooth" });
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
        {items.map((item, i) => (
          <div
            key={item.value}
            role="option"
            aria-selected={item.value === value}
            onClick={() => scroller.current?.scrollTo({ top: i * rowH.current, behavior: "smooth" })}
            className="snap-center select-none"
            style={{ height: ITEM_H }}
          >
            {/* Transform lives on the inner element so snap points stay exact. */}
            <div
              ref={(n) => {
                itemRefs.current[i] = n;
              }}
              className="flex h-full items-center justify-center text-[22px] font-medium text-chalk tabular-nums will-change-transform"
              style={{ transformOrigin: "center center -60px" }}
            >
              {item.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
