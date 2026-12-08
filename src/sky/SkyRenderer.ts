import { FRAG, VERT } from './shaders';
import type { Palette } from './themes';

export interface SkyState {
  time: number;
  wind: [number, number];
  storm: number;
  rain: number;
  fog: number;
  warm: number;
  clear: number;
  turb: number;
  flash: number;
  flashPos: [number, number];
  breath: number;
  glow: number;
  palette: Palette;
}

const UNIFORMS = [
  'uNoise', 'uRes', 'uTime', 'uWind', 'uStorm', 'uRain', 'uFog', 'uWarm', 'uClear', 'uTurb',
  'uFlash', 'uFlashPos', 'uBreath', 'uGlow', 'uSkyTop', 'uSkyMid', 'uSkyHorizon', 'uCloudLight',
  'uCloudShadow', 'uSunColor', 'uSunPos', 'uSunSize', 'uSunDisc', 'uStars', 'uCoverage',
] as const;

type UniformName = (typeof UNIFORMS)[number];

/**
 * Full-screen WebGL cloud sky. Renders at reduced resolution (clouds are soft,
 * so upscaling is invisible) and lowers the resolution further if frames run slow.
 */
export class SkyRenderer {
  private gl: WebGLRenderingContext;
  private u = {} as Record<UniformName, WebGLUniformLocation | null>;
  private scale = 0.55;
  private slowFrames = 0;
  private lastW = 0;
  private lastH = 0;

  static create(canvas: HTMLCanvasElement): SkyRenderer | null {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power' });
    if (!gl) return null;
    try {
      return new SkyRenderer(canvas, gl);
    } catch (err) {
      console.warn('Ghost Typer: sky shader unavailable', err);
      return null;
    }
  }

  private constructor(private canvas: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.gl = gl;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, this.compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, this.compile(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) ?? 'link failed');
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    for (const name of UNIFORMS) this.u[name] = gl.getUniformLocation(prog, name);

    // Random noise texture, sampled with linear filtering for smooth value noise.
    const size = 256;
    const data = new Uint8Array(size * size);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 256) | 0;
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, size, size, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.uniform1i(this.u.uNoise, 0);
  }

  private compile(type: number, src: string): WebGLShader {
    const gl = this.gl;
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) ?? 'compile failed');
    }
    return sh;
  }

  /** Feed the last frame's duration so resolution can adapt on slow GPUs. */
  reportFrame(dtMs: number) {
    if (dtMs > 26) this.slowFrames++;
    else this.slowFrames = Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 90 && this.scale > 0.3) {
      this.scale = Math.max(0.3, this.scale * 0.8);
      this.slowFrames = 0;
    }
  }

  private resize() {
    const w = Math.max(1, Math.round(this.canvas.clientWidth * this.scale));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * this.scale));
    if (w !== this.lastW || h !== this.lastH) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.lastW = w;
      this.lastH = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  render(s: SkyState) {
    this.resize();
    const gl = this.gl;
    const u = this.u;
    const p = s.palette;
    gl.uniform2f(u.uRes, this.lastW, this.lastH);
    gl.uniform1f(u.uTime, s.time);
    gl.uniform2f(u.uWind, s.wind[0], s.wind[1]);
    gl.uniform1f(u.uStorm, s.storm);
    gl.uniform1f(u.uRain, s.rain);
    gl.uniform1f(u.uFog, s.fog);
    gl.uniform1f(u.uWarm, s.warm);
    gl.uniform1f(u.uClear, s.clear);
    gl.uniform1f(u.uTurb, s.turb);
    gl.uniform1f(u.uFlash, s.flash);
    gl.uniform2f(u.uFlashPos, s.flashPos[0], s.flashPos[1]);
    gl.uniform1f(u.uBreath, s.breath);
    gl.uniform1f(u.uGlow, s.glow);
    gl.uniform3fv(u.uSkyTop, p.skyTop);
    gl.uniform3fv(u.uSkyMid, p.skyMid);
    gl.uniform3fv(u.uSkyHorizon, p.skyHorizon);
    gl.uniform3fv(u.uCloudLight, p.cloudLight);
    gl.uniform3fv(u.uCloudShadow, p.cloudShadow);
    gl.uniform3fv(u.uSunColor, p.sunColor);
    gl.uniform2f(u.uSunPos, p.sunPos[0], p.sunPos[1]);
    gl.uniform1f(u.uSunSize, p.sunSize);
    gl.uniform1f(u.uSunDisc, p.sunDisc);
    gl.uniform1f(u.uStars, p.stars);
    gl.uniform1f(u.uCoverage, p.coverage);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
