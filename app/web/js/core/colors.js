/**
 * Colour operations: lighten, darken, mix and choose readable text.
 */

/** Mixes two #rrggbb colours. `amount` goes from 0 (the first) to 1 (the second). */
export function mixColors(first, second, amount) {
  return (
    '#' +
    [1, 3, 5]
      .map(i =>
        Math.round(
          parseInt(first.slice(i, i + 2), 16) * (1 - amount) +
            parseInt(second.slice(i, i + 2), 16) * amount
        )
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}

/** Black or white text, whichever is easier to read on that colour. */
export function textColorOn(hex) {
  const [red, green, blue] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 140 ? '#161616' : '#ffffff';
}

/** Lightens (amount above 0) or darkens (amount below 0) a colour. */
export function shadeColor(hex, amount) {
  return (
    '#' +
    [1, 3, 5]
      .map(i => {
        const channel = parseInt(hex.slice(i, i + 2), 16);
        return Math.round(amount < 0 ? channel * (1 + amount) : channel + (255 - channel) * amount)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

/** Brightness of a colour, from 0 (black) to 1 (white). */
export function luminance(hex) {
  return (
    (parseInt(hex.slice(1, 3), 16) * 0.299 +
      parseInt(hex.slice(3, 5), 16) * 0.587 +
      parseInt(hex.slice(5, 7), 16) * 0.114) /
    255
  );
}

/** Makes `color` lighter or darker by as much as `hex` differs from `main`. */
export function recolor(color, main, hex) {
  const from = luminance(main);
  const to = luminance(hex);
  return shadeColor(
    color,
    to < from ? to / from - 1 : from > 0.98 ? 0 : ((to - from) / (1 - from)) * 0.85
  );
}
