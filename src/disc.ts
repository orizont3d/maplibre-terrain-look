// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// The disc of a radial reveal: its edge at progress k, and the width of its fade. Pure.

/** The disc's edge at progress k (eased as the height threshold, so the two climb together): 0 at the start, past
 *  `radius` by a whole fade at the end, so the farthest piece is fully drawn on the last frame. */
export const radialEdge = (k: number, radius: number, fade: number) => {
  const t = Math.min(1, Math.max(0, k)), e = 1 - (1 - t) * (1 - t);
  return (radius + fade) * e;
};

/** The fade's width: a fifth of the radius, at least 300 m. */
export const radialFade = (radius: number) => Math.max(300, radius * 0.2);
