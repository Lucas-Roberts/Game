"use client";

import { useEffect, useRef } from "react";

const CHARS = "_.,-=+:;cba!?0123456789$W#@";   // dark -> light
//.:-=+*#%@
const CELL_ART_PX = 0.9;        // each character covers 2x2 art pixels (use a whole number)
const GLYPH = 10;             // atlas glyph size

type Props = {
  src: string;
  imgW: number;
  imgH: number;
  scale: number;
  className?: string;
};

const VS = `
attribute vec2 p;
void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FS = `
precision mediump float;
uniform sampler2D uImage, uAtlas;
uniform vec2 uRes;
uniform float uCell, uCount;
void main(){
  vec2 cell   = floor(gl_FragCoord.xy / uCell);
  vec2 center = (cell + 0.5) * uCell / uRes;
  vec3 col    = texture2D(uImage, center).rgb;
  float lum   = dot(col, vec3(0.299, 0.587, 0.114));
  lum = pow(lum, 0.8);

  float idx   = floor(lum * (uCount - 0.001));
  vec2 local  = fract(gl_FragCoord.xy / uCell);
  float glyph = texture2D(uAtlas, vec2((idx + local.x) / uCount, local.y)).r;
  glyph = smoothstep(0.35, 0.65, glyph);   // sharpen glyph edges

  // near-black between glyphs for strong contrast
  gl_FragColor = vec4(mix(col * 0.04, col * 1.3, glyph), 1.0);
}`;

export default function AsciiBackdrop({ src, imgW, imgH, scale, className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    // Cap DPR to keep the video + shader pass manageable on high-density screens.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(imgW * scale * dpr);
    canvas.height = Math.round(imgH * scale * dpr);

    const gl = canvas.getContext("webgl");
    if (!gl) return;

    let cancelled = false;
    let animationFrame = 0;
    let videoTexture: WebGLTexture | null = null;
    let atlasTexture: WebGLTexture | null = null;
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let lastVideoTime = -1;

    const video = document.createElement("video");
    video.src = src;
    video.muted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    video.preload = "auto";

    const atlas = document.createElement("canvas");
    atlas.width = CHARS.length * GLYPH;
    atlas.height = GLYPH;
    const a = atlas.getContext("2d");
    if (!a) return;
    a.fillStyle = "#000";
    a.fillRect(0, 0, atlas.width, atlas.height);
    a.fillStyle = "#fff";
    a.font = "bold 14px monospace";
    a.textAlign = "center";
    a.textBaseline = "middle";
    [...CHARS].forEach((c, i) => a.fillText(c, i * GLYPH + GLYPH / 2, GLYPH / 2));

    const compile = (type: number, shaderSource: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, shaderSource);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vertexShader = compile(gl.VERTEX_SHADER, VS);
    const fragmentShader = compile(gl.FRAGMENT_SHADER, FS);
    if (!vertexShader || !fragmentShader) return;

    program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);

    buffer = gl.createBuffer();
    if (!buffer) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    videoTexture = gl.createTexture();
    atlasTexture = gl.createTexture();
    if (!videoTexture || !atlasTexture) return;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, videoTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    gl.uniform1i(gl.getUniformLocation(program, "uImage"), 0);
    gl.uniform1i(gl.getUniformLocation(program, "uAtlas"), 1);
    gl.uniform2f(gl.getUniformLocation(program, "uRes"), canvas.width, canvas.height);
    gl.uniform1f(gl.getUniformLocation(program, "uCell"), CELL_ART_PX * scale * dpr);
    gl.uniform1f(gl.getUniformLocation(program, "uCount"), CHARS.length);

    gl.viewport(0, 0, canvas.width, canvas.height);

    const render = () => {
      if (cancelled) return;

      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, videoTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        lastVideoTime = video.currentTime;
      }

      animationFrame = window.requestAnimationFrame(render);
    };

    const startVideo = () => {
      if (cancelled) return;
      void video.play().catch((error: unknown) => {
        console.warn("Backdrop video autoplay was blocked:", error);
      });
      if (!animationFrame) animationFrame = window.requestAnimationFrame(render);
    };

    video.addEventListener("loadeddata", startVideo);
    video.addEventListener("error", () => {
      console.error("Could not load the ASCII backdrop video:", src);
    });
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) startVideo();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(animationFrame);
      video.pause();
      video.removeAttribute("src");
      video.load();
      if (videoTexture) gl.deleteTexture(videoTexture);
      if (atlasTexture) gl.deleteTexture(atlasTexture);
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
    };
  }, [src, imgW, imgH, scale]);

  return (
    <canvas
      ref={ref}
      className={className}
      aria-hidden="true"
      style={{ width: imgW * scale, height: imgH * scale }}
    />
  );
}
