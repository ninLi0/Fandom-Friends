const NUMBER = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:e[+-]?\\d+)?';
const RGB_CHANNEL = new RegExp(`^(${NUMBER})(%)?$`, 'i');
const PERCENTAGE = new RegExp(`^(${NUMBER})%$`, 'i');
const HUE = new RegExp(`^(${NUMBER})(deg|turn|rad|grad)?$`, 'i');

export const COLOR_SWATCHES = [
  '#234ee8', '#bd442f', '#25664c', '#7546be', '#bb3176', '#a86718', '#384052',
] as const;

const LEGACY_COLORS = new Map([
  ['Ocean', COLOR_SWATCHES[0]],
  ['Sunset', COLOR_SWATCHES[1]],
  ['Forest', COLOR_SWATCHES[2]],
  ['Parchment', '#d9bd86'],
  ['Midnight', '#14213d'],
  ['Sakura', '#e6a1b7'],
]);

function hex(channels: number[]): string {
  return `#${channels.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

function rgbChannel(input: string): number | null {
  const match = RGB_CHANNEL.exec(input);
  if (!match) return null;
  const value = Number(match[1]);
  const percentage = Boolean(match[2]);
  if (!Number.isFinite(value) || value < 0 || value > (percentage ? 100 : 255)) return null;
  return percentage ? value * 255 / 100 : value;
}

function percentage(input: string): number | null {
  const match = PERCENTAGE.exec(input);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value / 100 : null;
}

function hue(input: string): number | null {
  const match = HUE.exec(input);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  // Reduce before conversion so even very large finite angles cannot overflow.
  let degrees: number;
  switch (match[2]?.toLowerCase()) {
    case 'turn': degrees = (value % 1) * 360; break;
    case 'rad': degrees = (value % (2 * Math.PI)) * 180 / Math.PI; break;
    case 'grad': degrees = (value % 400) * 0.9; break;
    default: degrees = value % 360;
  }
  return ((degrees % 360) + 360) % 360;
}

/** Accept only opaque HEX, RGB, or HSL colors and store one consistent format. */
export function normalizeColor(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const text = input.trim();
  const shortHex = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(text);
  if (shortHex) {
    const digits = shortHex[1]!.toLowerCase();
    return `#${digits.length === 3 ? [...digits].map(digit => digit + digit).join('') : digits}`;
  }

  const functionColor = /^(rgb|hsl)\(([^()]*)\)$/i.exec(text);
  if (!functionColor) return null;
  const body = functionColor[2]!.trim();
  const commaSeparated = body.includes(',');
  const components = commaSeparated ? body.split(',').map(part => part.trim()) : body.split(/\s+/);
  if (components.length !== 3) return null;
  const [first, second, third] = components as [string, string, string];

  if (functionColor[1]!.toLowerCase() === 'rgb') {
    // Legacy comma syntax requires either three percentages or three numbers.
    if (commaSeparated && components.some(part => part.endsWith('%')) && !components.every(part => part.endsWith('%'))) return null;
    const channels = components.map(rgbChannel);
    return channels.every(channel => channel !== null) ? hex(channels as number[]) : null;
  }

  const degrees = hue(first);
  const saturation = percentage(second);
  const lightness = percentage(third);
  if (degrees === null || saturation === null || lightness === null) return null;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const sector = degrees / 60;
  const intermediate = chroma * (1 - Math.abs(sector % 2 - 1));
  const offset = lightness - chroma / 2;
  const channels = sector < 1 ? [chroma, intermediate, 0]
    : sector < 2 ? [intermediate, chroma, 0]
    : sector < 3 ? [0, chroma, intermediate]
    : sector < 4 ? [0, intermediate, chroma]
    : sector < 5 ? [intermediate, 0, chroma]
    : [chroma, 0, intermediate];
  return hex(channels.map(channel => (channel + offset) * 255));
}

/** Keep old saved palette names readable while allowing normalized custom colors. */
export function paletteColor(palette: string): string {
  return LEGACY_COLORS.get(palette.trim()) ?? normalizeColor(palette) ?? COLOR_SWATCHES[0];
}

type Channels = [number, number, number];
const white: Channels = [255, 255, 255];
const black: Channels = [0, 0, 0];
const ink: Channels = [21, 29, 43];

function rgbFromHex(color: string): Channels {
  return [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
}

function blend(from: Channels, to: Channels, fraction: number): Channels {
  return [0, 1, 2].map(channel => Math.round(from[channel]! * (1 - fraction) + to[channel]! * fraction)) as Channels;
}

function luminance([red, green, blue]: Channels): number {
  const linear = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

const accentColumns = [
  COLOR_SWATCHES[1], COLOR_SWATCHES[5], COLOR_SWATCHES[2], '#177d83',
  COLOR_SWATCHES[0], COLOR_SWATCHES[3], COLOR_SWATCHES[4], COLOR_SWATCHES[6],
];
const accents = accentColumns.map(rgbFromHex);
const shadeRow = (neutral: Channels, weight: number) => accents.map(color => hex(blend(color, neutral, weight)));

export const CARD_COLOR_ROWS: readonly (readonly string[])[] = [
  ['#ffffff', '#f2f2f2', '#dedede', '#bfbfbf', '#969696', '#6b6b6b', '#3f3f3f', '#000000'],
  shadeRow(white, 0.78),
  shadeRow(white, 0.42),
  accentColumns,
  shadeRow(black, 0.22),
  shadeRow(black, 0.46),
];

/** Choose the more readable check mark color against the selected swatch. */
export function swatchCheckColor(color: string): string {
  const lightness = luminance(rgbFromHex(paletteColor(color))) + 0.05;
  return lightness / 0.05 >= 1.05 / lightness ? '#000000' : '#ffffff';
}

function readableAccent(color: Channels, background: Channels): Channels {
  // Allow for rounding when the browser composites the decoration over the card.
  const luminanceLimit = (luminance(background) + 0.05) / 4.55 - 0.05;
  if (luminance(color) <= luminanceLimit) return color;
  let dark = 0;
  let light = 1;
  for (let step = 0; step < 10; step += 1) {
    const middle = (dark + light) / 2;
    if (luminance(blend(black, color, middle)) <= luminanceLimit) dark = middle;
    else light = middle;
  }
  return blend(black, color, dark);
}

/** Keep the selected color for decoration and derive legible shades for card text. */
export function customCardPalette(palette: string) {
  const color = normalizeColor(palette);
  if (!color) return null;
  const channels = rgbFromHex(color);
  const soft = blend(white, channels, 0.08);
  // Text in the poster can overlap its faint decorative star.
  const accent = readableAccent(channels, blend(soft, channels, 0.075));
  return {
    color,
    accent: hex(accent),
    soft: hex(soft),
    deep: hex(blend(ink, accent, 0.45)),
    line: hex(blend(white, accent, 0.23)),
    text: hex(blend(ink, accent, 0.25)),
  };
}
