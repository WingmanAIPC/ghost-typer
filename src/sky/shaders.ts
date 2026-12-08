export const VERT = /* glsl */ `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const FRAG = /* glsl */ `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform sampler2D uNoise;
uniform vec2  uRes;
uniform float uTime;
uniform vec2  uWind;
uniform float uStorm;
uniform float uRain;
uniform float uFog;
uniform float uWarm;
uniform float uClear;
uniform float uTurb;
uniform float uFlash;
uniform vec2  uFlashPos;
uniform float uBreath;
uniform float uGlow;

uniform vec3  uSkyTop;
uniform vec3  uSkyMid;
uniform vec3  uSkyHorizon;
uniform vec3  uCloudLight;
uniform vec3  uCloudShadow;
uniform vec3  uSunColor;
uniform vec2  uSunPos;
uniform float uSunSize;
uniform float uSunDisc;
uniform float uStars;
uniform float uCoverage;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

// Smooth value noise from a random texture: one fetch per sample.
float noise(vec2 x) {
  vec2 p = floor(x);
  vec2 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return texture2D(uNoise, (p + f + 0.5) / 256.0).r;
}

const mat2 M2 = mat2(1.6, 1.2, -1.2, 1.6);

float fbm(vec2 p) {
  float f = 0.0;
  f += 0.5000 * noise(p); p = M2 * p;
  f += 0.2500 * noise(p); p = M2 * p;
  f += 0.1250 * noise(p); p = M2 * p;
  f += 0.0625 * noise(p); p = M2 * p;
  f += 0.0312 * noise(p);
  return f / 0.9687;
}

float fbm3(vec2 p) {
  float f = 0.0;
  f += 0.5000 * noise(p); p = M2 * p;
  f += 0.2500 * noise(p); p = M2 * p;
  f += 0.1250 * noise(p);
  return f / 0.875;
}

// One layer of clouds. Returns premultiplied colour (rgb) and alpha (a).
vec4 cloudLayer(vec2 p, float scale, vec2 drift, float cover, float soft, vec2 lightDir,
                vec3 lightCol, vec3 shadowCol, float seed) {
  vec2 q = p * scale + drift + seed;
  float swirl = uTime * (0.015 + uTurb * 0.06);
  vec2 w = vec2(fbm3(q * 0.55 + vec2(swirl, seed)), fbm3(q * 0.55 + vec2(seed * 1.7, -swirl)));
  q += (w - 0.5) * (0.9 + uTurb * 2.2);
  float d = fbm(q);
  float dl = fbm(q + lightDir * 0.22);
  float a = smoothstep(cover, cover + soft, d);
  float lit = clamp(0.5 + (d - dl) * 4.5, 0.0, 1.0);
  float body = smoothstep(cover, cover + 0.45, d); // thicker = darker underside
  vec3 col = mix(shadowCol, lightCol, lit * (1.0 - body * 0.45));
  // Silver lining on thin edges facing the light.
  col += uSunColor * pow(1.0 - a, 3.0) * lit * 0.35;
  return vec4(col * a, a);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;

  // Mood-adjusted palette
  float lum;
  vec3 skyTop = uSkyTop;
  vec3 skyMid = uSkyMid;
  vec3 skyHor = uSkyHorizon;
  vec3 cLight = uCloudLight;
  vec3 cShadow = uCloudShadow;

  // Storm: darken everything, ember underglow near the horizon.
  skyTop = mix(skyTop, vec3(0.06, 0.06, 0.09), uStorm * 0.7);
  skyMid = mix(skyMid, vec3(0.12, 0.10, 0.14), uStorm * 0.7);
  skyHor = mix(skyHor, vec3(0.42, 0.16, 0.12), uStorm * 0.6);
  cLight = mix(cLight, vec3(0.38, 0.38, 0.45), uStorm * 0.75);
  cShadow = mix(cShadow, vec3(0.06, 0.06, 0.09), uStorm * 0.8);

  // Rain: cool and desaturate.
  lum = dot(skyMid, vec3(0.299, 0.587, 0.114));
  skyTop = mix(skyTop, vec3(lum) * vec3(0.75, 0.85, 1.05), uRain * 0.55);
  skyMid = mix(skyMid, vec3(lum) * vec3(0.8, 0.9, 1.1), uRain * 0.55);
  skyHor = mix(skyHor, vec3(lum) * vec3(0.85, 0.95, 1.15), uRain * 0.5);
  cLight = mix(cLight, vec3(0.56, 0.62, 0.72), uRain * 0.45);
  cShadow = mix(cShadow, cShadow * vec3(0.7, 0.8, 1.0), uRain * 0.5);

  // Warmth: golden light.
  skyHor = mix(skyHor, vec3(1.0, 0.72, 0.42), uWarm * 0.45);
  skyMid = mix(skyMid, skyMid * vec3(1.15, 1.0, 0.85), uWarm * 0.5);
  cLight = mix(cLight, vec3(1.0, 0.85, 0.6), uWarm * 0.5);

  // Sky gradient
  vec3 col = mix(skyHor, skyMid, smoothstep(0.0, 0.5, uv.y));
  col = mix(col, skyTop, smoothstep(0.45, 1.05, uv.y));

  // Stars (hidden behind clouds later)
  vec2 sp = gl_FragCoord.xy / 2.2;
  vec2 cell = floor(sp);
  float h = hash(cell);
  if (h > 0.982) {
    vec2 sf = fract(sp) - vec2(hash(cell + 1.7), hash(cell + 9.3));
    float tw = 0.55 + 0.45 * sin(uTime * (0.8 + h * 3.0) + h * 60.0);
    float s = smoothstep(0.5, 0.0, length(sf)) * tw * ((h - 0.982) / 0.018);
    col += vec3(0.85, 0.9, 1.0) * s * uStars * (1.0 - uStorm) * smoothstep(0.15, 0.6, uv.y);
  }

  // Sun / moon
  vec2 sd = (uv - uSunPos) * vec2(aspect, 1.0);
  float sdist = length(sd);
  float sunSize = uSunSize * (1.0 + uWarm * 0.6);
  vec3 sunCol = uSunColor * (1.0 + uWarm * 0.3);
  col += sunCol * exp(-sdist / (sunSize * 3.2)) * 0.55 * (1.0 - uStorm * 0.7);
  col += sunCol * exp(-sdist / (sunSize * 9.0)) * 0.22 * (1.0 - uStorm * 0.6);
  col = mix(col, sunCol * 1.15, smoothstep(sunSize, sunSize * 0.82, sdist) * uSunDisc * (1.0 - uStorm * 0.8));

  // Cloud space: gentle perspective so clouds compress toward the horizon.
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
  float persp = 1.0 / (0.55 + uv.y * 0.75);
  p.x *= persp;
  p.y = p.y * 1.25 + persp * 0.35;

  // Light points toward the sun/moon, fading to neutral right at it (no pinch).
  vec2 toSun = (uSunPos - uv) * vec2(aspect, 1.0);
  vec2 lightDir = toSun / (length(toSun) + 0.35);

  float cover = uCoverage - uStorm * 0.16 - uRain * 0.08 - uFog * 0.04 + uClear * 0.17 + uBreath * 0.03;
  float soft = 0.15 + uFog * 0.12 + uClear * 0.04;

  vec3 farLight = mix(cLight, skyHor, 0.35);
  vec3 farShadow = mix(cShadow, skyMid, 0.45);
  vec4 c1 = cloudLayer(p, 3.2, uWind * 1.1, cover + 0.05, soft, lightDir, farLight, farShadow, 3.1);
  vec4 c2 = cloudLayer(p, 2.0, uWind * 1.6, cover + 0.01, soft, lightDir, cLight, cShadow, 17.3);
  vec4 c3 = cloudLayer(p, 1.25, uWind * 2.2, cover + 0.07 - uStorm * 0.05, soft + 0.04, lightDir, cLight, cShadow * 0.85, 41.7);

  col = col * (1.0 - c1.a * 0.75) + c1.rgb * 0.75;
  col = col * (1.0 - c2.a * 0.9) + c2.rgb * 0.9;
  col = col * (1.0 - c3.a) + c3.rgb;
  float cloudA = max(max(c1.a, c2.a), c3.a);

  // Lightning lights the clouds from within.
  vec2 fd = (uv - uFlashPos) * vec2(aspect, 1.0);
  float fl = uFlash * exp(-length(fd) * 2.4);
  col += vec3(0.85, 0.88, 1.0) * fl * (0.35 + cloudA * 0.9);
  col += vec3(0.8, 0.85, 1.0) * uFlash * 0.08;

  // Release glow: a soft bloom rising from the writing line.
  vec2 gd = (uv - vec2(0.5, 0.42)) * vec2(aspect, 1.0);
  col += vec3(1.0, 0.95, 0.85) * uGlow * exp(-length(gd) * 2.2) * 0.35;

  // Fog: drifting haze, thicker low down.
  float fogN = fbm3(p * 1.6 + uWind * 1.3 + vec2(uTime * 0.03, 0.0));
  vec3 fogCol = mix(skyHor, cLight, 0.45);
  col = mix(col, fogCol, clamp(uFog * (0.25 + (1.0 - uv.y) * 0.45) * (0.6 + fogN * 0.8), 0.0, 0.85));

  // Breath brightens the sky a touch on the inhale.
  col *= 1.0 + uBreath * 0.05;

  // Vignette
  vec2 vc = uv - 0.5;
  col *= 1.0 - dot(vc, vc) * 0.55;

  // Dither to hide gradient banding.
  col += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 160.0;

  gl_FragColor = vec4(col, 1.0);
}
`;
