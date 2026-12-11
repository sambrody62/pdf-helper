/** Part of the camera picture inside the guide box (fractions of the frame). */
export const GUIDE = { x: 0.05, y: 0.15, w: 0.9, h: 0.7 }

const pct = (n: number) => `${n * 100}%`

/** CSS position for the guide box drawn over the live camera. */
export const guideStyle = { left: pct(GUIDE.x), top: pct(GUIDE.y), width: pct(GUIDE.w), height: pct(GUIDE.h) }
