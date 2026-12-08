export type ThemeName = 'day' | 'dusk' | 'night';
export type ThemeSetting = ThemeName | 'auto';

export type RGB = [number, number, number];

export interface Palette {
  skyTop: RGB;
  skyMid: RGB;
  skyHorizon: RGB;
  cloudLight: RGB;
  cloudShadow: RGB;
  sunColor: RGB;
  sunPos: [number, number];
  sunSize: number;
  sunDisc: number;
  stars: number;
  coverage: number;
}

const hex = (h: string): RGB => {
  const n = parseInt(h.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const PALETTES: Record<ThemeName, Palette> = {
  day: {
    skyTop: hex('#3d63a8'),
    skyMid: hex('#6a8fc8'),
    skyHorizon: hex('#a9bfdf'),
    cloudLight: hex('#f7f6fc'),
    cloudShadow: hex('#7e8bb0'),
    sunColor: hex('#fff1d6'),
    sunPos: [0.82, 0.92],
    sunSize: 0.07,
    sunDisc: 0.0,
    stars: 0,
    coverage: 0.5,
  },
  dusk: {
    skyTop: hex('#1b2050'),
    skyMid: hex('#5f4685'),
    skyHorizon: hex('#ee9677'),
    cloudLight: hex('#ffc6a6'),
    cloudShadow: hex('#45345f'),
    sunColor: hex('#ffad6b'),
    sunPos: [0.24, 0.14],
    sunSize: 0.085,
    sunDisc: 0.55,
    stars: 0.18,
    coverage: 0.49,
  },
  night: {
    skyTop: hex('#04071a'),
    skyMid: hex('#0c1331'),
    skyHorizon: hex('#243061'),
    cloudLight: hex('#a4b3e2'),
    cloudShadow: hex('#141b3a'),
    sunColor: hex('#e2e8ff'),
    sunPos: [0.78, 0.8],
    sunSize: 0.03,
    sunDisc: 1.0,
    stars: 1.0,
    coverage: 0.5,
  },
};

export function themeForHour(hour: number): ThemeName {
  if (hour >= 7 && hour < 17) return 'day';
  if ((hour >= 17 && hour < 20) || (hour >= 5 && hour < 7)) return 'dusk';
  return 'night';
}

export function resolveTheme(setting: ThemeSetting, now = new Date()): ThemeName {
  return setting === 'auto' ? themeForHour(now.getHours()) : setting;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** Moves `cur` toward `target` in place by fraction t (used for smooth theme transitions). */
export function blendPalette(cur: Palette, target: Palette, t: number): Palette {
  return {
    skyTop: lerp3(cur.skyTop, target.skyTop, t),
    skyMid: lerp3(cur.skyMid, target.skyMid, t),
    skyHorizon: lerp3(cur.skyHorizon, target.skyHorizon, t),
    cloudLight: lerp3(cur.cloudLight, target.cloudLight, t),
    cloudShadow: lerp3(cur.cloudShadow, target.cloudShadow, t),
    sunColor: lerp3(cur.sunColor, target.sunColor, t),
    sunPos: [lerp(cur.sunPos[0], target.sunPos[0], t), lerp(cur.sunPos[1], target.sunPos[1], t)],
    sunSize: lerp(cur.sunSize, target.sunSize, t),
    sunDisc: lerp(cur.sunDisc, target.sunDisc, t),
    stars: lerp(cur.stars, target.stars, t),
    coverage: lerp(cur.coverage, target.coverage, t),
  };
}

export function clonePalette(p: Palette): Palette {
  return blendPalette(p, p, 0);
}
