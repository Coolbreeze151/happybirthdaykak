import confetti from "canvas-confetti";

const COLORS = ["#f5b82e", "#ffe08a", "#ff8fb1", "#8fe3cf", "#9cc9ff", "#f3efe4", "#d8433d"];
const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function burst(origin = { x: 0.5, y: 0.45 }) {
  if (reduced()) return;
  const base = { origin, colors: COLORS, disableForReducedMotion: true, zIndex: 80 };
  void confetti({ ...base, particleCount: 70, spread: 70, startVelocity: 42, scalar: 0.9 });
  void confetti({ ...base, particleCount: 40, spread: 120, startVelocity: 28, scalar: 0.7, shapes: ["star"] });
}

/** Gentle side cannons and the odd starburst for a few seconds. */
export function celebrate(seconds = 3) {
  if (reduced()) return;
  const end = Date.now() + seconds * 1000;
  let frame = 0;
  const tick = () => {
    frame++;
    const base = { colors: COLORS, zIndex: 80, disableForReducedMotion: true, ticks: 160 };
    if (frame % 4 === 0) {
      void confetti({ ...base, particleCount: 3, angle: 60, spread: 50, origin: { x: 0, y: 0.8 }, startVelocity: 50 });
      void confetti({ ...base, particleCount: 3, angle: 120, spread: 50, origin: { x: 1, y: 0.8 }, startVelocity: 50 });
    }
    if (frame % 45 === 0) {
      void confetti({ ...base, particleCount: 18, spread: 360, startVelocity: 16, shapes: ["star"], scalar: 0.8, origin: { x: 0.2 + Math.random() * 0.6, y: 0.15 + Math.random() * 0.2 } });
    }
    if (Date.now() < end) requestAnimationFrame(tick);
  };
  tick();
}
