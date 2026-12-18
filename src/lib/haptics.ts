// Android Chrome supports the Vibration API; Safari on iPhone ignores these
// calls, so every haptic is a nicety layered on top of a visual response.
function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    // Not supported or blocked.
  }
}

export const haptic = {
  tick: () => vibrate(3),
  tap: () => vibrate(8),
  open: () => vibrate([6, 40, 14]),
  error: () => vibrate([30, 50, 30, 50, 30]),
  success: () => vibrate([10, 60, 20, 60, 45]),
  celebrate: () => vibrate([20, 40, 20, 40, 20, 40, 80]),
  /** A rumbling purr: quick, soft pulses. */
  purr: () => vibrate([9, 30, 9, 30, 9, 30, 9, 30, 9, 30, 9, 30, 9, 30, 9]),
  /** A cat wriggling in her hands: a short, uneven flurry. */
  wriggle: () => vibrate([6, 30, 10, 25, 6]),
  /** The thunk of a rubber stamp. */
  stamp: () => vibrate([4, 20, 40]),
};
