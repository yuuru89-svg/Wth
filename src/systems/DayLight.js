// DayLight: pure maths for the time-of-day colour. No Phaser, so it is unit-tested.
//
//   const curve = createLightCurve(LIGHTING.KEYFRAMES);
//   curve(minuteOfDayExact) -> { r, g, b }   (0-255, smoothly blended between keyframes)

const DAY_MINUTES = 24 * 60;

export function hexToRgb(hex) {
  return { r: (hex >> 16) & 0xff, g: (hex >> 8) & 0xff, b: hex & 0xff };
}

export function rgbToHex({ r, g, b }) {
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

/** 0 = pure white (no darkening), 1 = black. Perceived brightness of an overlay colour. */
export function darknessOf({ r, g, b }) {
  return 1 - (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/**
 * @param {{at:number, color:number}[]} keyframes  `at` = minute of the day
 * @returns {(minuteOfDay:number) => {r:number,g:number,b:number}}
 */
export function createLightCurve(keyframes) {
  const frames = [...keyframes].sort((a, b) => a.at - b.at).map((k) => ({ at: k.at, ...hexToRgb(k.color) }));
  // Wrap around midnight: before the first keyframe and after the last one we blend
  // toward the first keyframe's colour, repeated at 24:00.
  const first = frames[0];
  const last = frames[frames.length - 1];
  if (first.at > 0) frames.unshift({ ...last, at: last.at - DAY_MINUTES });
  if (last.at < DAY_MINUTES) frames.push({ ...first, at: first.at + DAY_MINUTES });

  return function colorAt(minuteOfDay) {
    const m = ((minuteOfDay % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
    for (let i = 0; i < frames.length - 1; i++) {
      const a = frames[i];
      const b = frames[i + 1];
      if (m >= a.at && m <= b.at) {
        const t = b.at === a.at ? 0 : (m - a.at) / (b.at - a.at);
        return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
      }
    }
    return { r: first.r, g: first.g, b: first.b };
  };
}
