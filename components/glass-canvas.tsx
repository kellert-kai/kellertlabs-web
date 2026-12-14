"use client";

import { useEffect, useRef } from "react";

import { TIMELINE, slice } from "@/lib/timeline";

/**
 * The glass (Kai, 2026-12-14: "Remove the spiral and make the page this cool
 * glass effect across it", with a screenshot of the Codrops "Reactive Depth"
 * demo: a glossy faceted glass object floating in a curved grid tube).
 *
 * WHAT THE READER SEES. Once the three words have gone and the page is
 * white, the page becomes the inside of a tube: fine ink grid lines that
 * curve away into the distance and slide past as you scroll. In the middle
 * of the screen floats a clear faceted glass object, turning slowly, turned
 * further by the scroll and leaning toward the pointer. Behind it the grid
 * is bent and magnified, with the faint colour split at its edges that real
 * glass gives; its facets catch dark reflections and a fine dark rim. Tiles,
 * books and text pass in front of it, so it shows wherever the page is open.
 *
 * HOW. One WebGL2 canvas pinned to the screen (`.glass-tube` in globals.css,
 * under `.thread-zone` and the footer), one full-screen triangle and one
 * fragment shader, no library: three.js alone would cost more than the
 * whole home page's 125 KB budget, and this is a few KB in a lazy chunk
 * that is not part of that budget at all. Per pixel the shader finds where
 * a ray from the eye meets the tube's wall and draws the grid there; inside
 * the glass's bounding sphere only, it ray-marches the glass (a rounded box
 * cut by an octahedron, which gives the facets), refracts the ray three
 * times with slightly different strength for red, green and blue, and
 * samples the grid again. It draws ink on transparent only, premultiplied,
 * so it composites over the white page exactly and is never drawn on the
 * graphite hero: the canvas fades in over the hero's "white" range
 * (lib/timeline.ts).
 *
 * COST. It renders below the screen's full density (at most 1.5x), stops
 * when the footer covers the screen, when the tab is hidden, and before the
 * page turns white. No WebGL2: no glass, a plain white page. Reduced motion:
 * no glass at all, as the page never turns white there.
 */

const VERT = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 R;
uniform float T;
uniform float S;
uniform float Z;
uniform vec2 M;
out vec4 o;

const float PI = 3.14159265;
const vec3 C = vec3(0.0, 0.0, 2.2);
mat3 rot;

// Grid ink, 0 to 1, where a ray meets the inside of a tube of radius 1
// running down +z. The ring lines slide with the scroll.
float tube(vec3 ro, vec3 rd) {
  float A = dot(rd.xy, rd.xy);
  float B = dot(ro.xy, rd.xy);
  float D = dot(ro.xy, ro.xy) - 1.0;
  float t = (-B + sqrt(max(B * B - A * D, 0.0))) / max(A, 1e-5);
  vec3 h = ro + rd * t;
  float z = h.z;
  float turn = T * 0.04 + z * 0.035;
  float ga = atan(h.y, h.x) * (28.0 / (2.0 * PI)) + turn;
  float gb = atan(-h.y, -h.x) * (28.0 / (2.0 * PI)) + turn;
  float gz = z * 1.25 + S * 0.0024;
  vec2 w = vec2(min(fwidth(ga), fwidth(gb)), fwidth(gz));
  vec2 d = vec2(0.5 - abs(fract(ga) - 0.5), 0.5 - abs(fract(gz) - 0.5)) / max(w, vec2(1e-4));
  float line = 1.0 - clamp(min(d.x, d.y) * 0.85, 0.0, 1.0);
  float crowd = clamp(1.0 - max(w.x, w.y) * 2.2, 0.0, 1.0);
  return line * crowd * exp(-z * 0.17);
}

float sdf(vec3 p) {
  vec3 q = abs(rot * (p - C) / Z);
  float box = length(max(q - vec3(0.40, 0.50, 0.34), 0.0)) - 0.16;
  float oct = (q.x + q.y + q.z - 0.98) * 0.57735;
  return max(box, oct) * Z;
}

vec3 nor(vec3 p) {
  const vec2 e = vec2(0.0015, -0.0015);
  return normalize(e.xyy * sdf(p + e.xyy) + e.yyx * sdf(p + e.yyx) +
                   e.yxy * sdf(p + e.yxy) + e.xxx * sdf(p + e.xxx));
}

// A studio for the facets to reflect: dark, with two soft light bars.
float studio(vec3 d) {
  float bars = exp(-pow((d.y - 0.35) / 0.14, 2.0)) +
               0.7 * exp(-pow((d.x - 0.5) / 0.12, 2.0));
  return mix(0.16, 1.0, clamp(bars, 0.0, 1.0));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * R) / R.y;
  vec3 rd = normalize(vec3(uv * 1.6, 1.0));

  float ay = T * 0.22 + S * 0.0011 + M.x * 0.5;
  float ax = 0.35 + sin(T * 0.31) * 0.12 + M.y * 0.35;
  float cy = cos(ay), sy = sin(ay), cx = cos(ax), sx = sin(ax);
  rot = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) *
        mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);

  // Off the glass: the tube's grid, faint.
  float grid = tube(vec3(0.0), rd);
  vec3 col = vec3(1.0 - grid * 0.2);

  // The glass, marched only inside its bounding sphere.
  float b = dot(C, rd);
  float r = 0.9 * Z;
  float disc = b * b - dot(C, C) + r * r;
  if (disc > 0.0) {
    float s = sqrt(disc);
    float t = b - s;
    float hit = -1.0;
    for (int i = 0; i < 56; i++) {
      float d = sdf(rd * t);
      if (d < 0.0015) { hit = t; break; }
      t += d;
      if (t > b + s) break;
    }
    if (hit > 0.0) {
      vec3 p = rd * hit;
      vec3 n = nor(p);
      float facing = max(dot(-rd, n), 0.0);
      float F = 0.04 + 0.96 * pow(1.0 - facing, 5.0);
      // Three refractions, a touch stronger toward blue: the colour split.
      vec3 ink;
      for (int c = 0; c < 3; c++) {
        vec3 q = refract(rd, n, 1.0 / (1.45 + 0.03 * float(c)));
        q = normalize(rd + (q - rd) * 2.4);
        ink[c] = tube(p, q);
      }
      // Smoked glass: the grid behind shows through it, darker, and where
      // the red ray finds a line the blue ray misses, the edge goes red.
      float m = (ink.r + ink.g + ink.b) / 3.0;
      vec3 glass = vec3(0.70 - m * 0.45);
      glass -= vec3(0.0, 0.55, 0.6) * max(ink.r - ink.b, 0.0);
      vec3 rf = reflect(rd, n);
      float spec = pow(max(dot(rf, normalize(vec3(-0.4, 0.6, -0.7))), 0.0), 80.0);
      col = mix(glass, vec3(studio(rf)), clamp(F * 1.4 + 0.15, 0.0, 1.0)) + spec;
      // A fine dark rim where the surface turns away.
      col *= 1.0 - 0.6 * smoothstep(0.25, 0.02, facing);
    }
  }

  // Ink on transparent, premultiplied, so it composites over white exactly.
  float a = 1.0 - min(col.r, min(col.g, col.b));
  o = vec4(col - (1.0 - a), a);
}`;

export function GlassCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const track = document.querySelector<HTMLElement>(".fade-track");
    if (!canvas || !track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) return;

    const shader = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = shader(gl.VERTEX_SHADER, VERT);
    const fs = shader(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    // One triangle that covers the screen.
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, "R");
    const uT = gl.getUniformLocation(prog, "T");
    const uS = gl.getUniformLocation(prog, "S");
    const uZ = gl.getUniformLocation(prog, "Z");
    const uM = gl.getUniformLocation(prog, "M");

    const footer = document.querySelector(".site-footer");
    let raf = 0;
    let lost = false;
    let w = 0;
    let h = 0;
    /** The pointer, -1 to 1 across the screen, and where the glass leans now. */
    let px = 0;
    let py = 0;
    let mx = 0;
    let my = 0;

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      // Below full density on purpose: thin lines stay crisp, phones stay cool.
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const smooth = (v: number) => {
      const k = Math.min(1, Math.max(0, v));
      return k * k * (3 - 2 * k);
    };
    /** 0 on the graphite hero, 1 once the page is white. */
    const fade = () => {
      const span = track.offsetHeight - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, (window.scrollY - track.offsetTop) / span)) : 1;
      return smooth(slice(p, [TIMELINE.white[0] + 0.02, TIMELINE.white[1]]));
    };

    const frame = () => {
      raf = 0;
      const f = fade();
      canvas.style.opacity = f.toFixed(3);
      const covered = (footer?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY) <= 0;
      if (lost || f <= 0 || covered || document.hidden) return;
      mx += (px - mx) * 0.06;
      my += (py - my) * 0.06;
      // On a phone the glass is smaller, so it does not fill the width.
      const zoom = Math.min(1, Math.max(0.62, (w / h) * 1.35));
      gl.uniform2f(uR, canvas.width, canvas.height);
      gl.uniform1f(uT, performance.now() / 1000);
      gl.uniform1f(uS, window.scrollY);
      gl.uniform1f(uZ, zoom);
      gl.uniform2f(uM, mx, my);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      px = (e.clientX / window.innerWidth) * 2 - 1;
      py = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const onResize = () => {
      resize();
      wake();
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      canvas.style.opacity = "0";
    };

    resize();
    wake();
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", wake);
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", onLost);
    };
  }, []);

  return <canvas ref={ref} className="glass-tube" aria-hidden="true" />;
}
