"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export type SceneMode = "title" | "zoom" | "play";

/* ---------- sizes (world units) ---------- */
const PAGE_W = 1.5;
const PAGE_H = 2.1;
const SEGMENTS = 24; // more = smoother bend
const TEX_W = 768;
const TEX_H = Math.round((TEX_W * PAGE_H) / PAGE_W); // keep the page's aspect ratio
const DUST = 90;
const MAX_TILT = THREE.MathUtils.degToRad(30); // how far the cursor can turn the paper

/* ---------- where the camera/model go in each mode ---------- */
type Pose = {
  camZ: number; // camera distance
  x: number; // model position
  y: number;
  z: number; // model depth (negative = further away)
  scale: number;
  light: number; // 1 = full brightness
  wallZ: number; // how far behind the paper the wall is (close = a tight shadow)
};
const POSES: Record<SceneMode, Pose> = {
  title: { camZ: 6.6, x: 0, y: 0.25, z: 0, scale: 1, light: 1, wallZ: -1.5 },
  zoom: { camZ: 3.4, x: 0, y: 0.1, z: 0.2, scale: 1, light: 1.15, wallZ: -1.5 },
  // while playing, the paper shrinks into the top-right corner (x, y and scale are set from the screen size)
  play: { camZ: 6.6, x: 0, y: 0, z: 0, scale: 0.2, light: 1, wallZ: -0.25 },
};

const damp = (from: number, to: number, rate: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-rate * dt));

// Small seeded random generator, so the paper looks the same on every load
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------- paper: base colour with grain, fibres and slight ageing ---------- */
function drawPaper(canvas: HTMLCanvasElement, seed: number) {
  const c = canvas.getContext("2d")!;
  const rand = rng(seed);
  const W = canvas.width;
  const H = canvas.height;

  const image = c.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const grain = (rand() - 0.5) * 14;
    image.data[i * 4] = 238 + grain;
    image.data[i * 4 + 1] = 233 + grain;
    image.data[i * 4 + 2] = 220 + grain;
    image.data[i * 4 + 3] = 255;
  }
  c.putImageData(image, 0, 0);

  // soft blotches, like uneven newsprint
  for (let i = 0; i < 14; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 120 + rand() * 260;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() > 0.5 ? "120,95,50" : "255,255,255";
    g.addColorStop(0, `rgba(${tone},0.07)`);
    g.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }

  // fibres
  for (let i = 0; i < 2600; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const len = 6 + rand() * 22;
    const angle = rand() * Math.PI;
    c.strokeStyle = rand() > 0.5 ? "rgba(90,70,40,0.10)" : "rgba(255,255,255,0.16)";
    c.lineWidth = 0.6 + rand() * 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    c.stroke();
  }
}

/* ---------- print: ink on top of the paper ---------- */
const WORDS =
  "the of and to in a is that for it as was with be by on not he this are or his from at which but have an had they you were their one all we can her has there been if more when will would who so no".split(
    " "
  );
const SERIF = 'Georgia, "Times New Roman", serif';
const INK = "rgba(28,26,23,0.88)";
const INK_SOFT = "rgba(28,26,23,0.62)";

function drawPrint(canvas: HTMLCanvasElement, side: "left" | "right", seed: number) {
  const c = canvas.getContext("2d")!;
  const rand = rng(seed);
  const W = canvas.width;
  const H = canvas.height;
  const M = 52; // page margin
  const CONTENT = W - M * 2;
  const COL = (CONTENT - 28) / 2;

  // lines of pretend text, so the page reads as a real newspaper from a distance
  const column = (x: number, y: number, w: number, lines: number) => {
    c.font = `13px ${SERIF}`;
    c.fillStyle = INK_SOFT;
    c.textBaseline = "alphabetic";
    for (let l = 0; l < lines; l++) {
      let line = "";
      for (;;) {
        const word = WORDS[Math.floor(rand() * WORDS.length)];
        const next = line ? `${line} ${word}` : word;
        if (c.measureText(next).width > w) break;
        line = next;
      }
      c.fillText(l === lines - 1 ? line.split(" ").slice(0, 4).join(" ") : line, x, y + l * 17);
    }
  };

  const rule = (y: number, thick = 1.5) => {
    c.fillStyle = INK;
    c.fillRect(M, y, CONTENT, thick);
  };

  const fitText = (text: string, size: number, maxWidth: number, weight = "bold") => {
    c.font = `${weight} ${size}px ${SERIF}`;
    const w = c.measureText(text).width;
    if (w > maxWidth) c.font = `${weight} ${Math.floor((size * maxWidth) / w)}px ${SERIF}`;
  };

  c.fillStyle = INK;
  c.textAlign = "left";

  if (side === "left") {
    c.font = `12px ${SERIF}`;
    c.fillStyle = INK_SOFT;
    c.fillText("VOL. CXXIV  ·  No. 24", M, 56);
    c.textAlign = "right";
    c.fillText("PRICE 2p", W - M, 56);
    c.textAlign = "center";

    c.fillStyle = INK;
    fitText("The Daily Brief", 92, CONTENT, "bold italic");
    c.fillText("The Daily Brief", W / 2, 142);
    c.textAlign = "left";
    rule(164, 4);
    rule(172, 1);

    const date = new Date()
      .toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      .toUpperCase();
    c.font = `12px ${SERIF}`;
    c.fillStyle = INK_SOFT;
    c.textAlign = "center";
    c.fillText(date, W / 2, 196);
    c.textAlign = "left";
    rule(208, 1);

    c.fillStyle = INK;
    c.font = `bold 60px ${SERIF}`;
    c.fillText("Six questions.", M, 290);
    c.fillText("One day.", M, 352);
    c.font = `italic 20px ${SERIF}`;
    c.fillStyle = INK_SOFT;
    c.fillText("A daily quiz built from the last 24 hours of news.", M, 392);

    // halftone "photograph"
    const px = M;
    const py = 420;
    const pw = CONTENT;
    const ph = 230;
    c.save();
    c.beginPath();
    c.rect(px, py, pw, ph);
    c.clip();
    for (let y = py; y < py + ph; y += 7) {
      for (let x = px; x < px + pw; x += 7) {
        const nx = (x - px) / pw;
        const ny = (y - py) / ph;
        const sun = Math.exp(-(((nx - 0.68) ** 2) / 0.02 + ((ny - 0.35) ** 2) / 0.05));
        const hill = ny > 0.62 + Math.sin(nx * 6) * 0.07 ? 0.85 : 0;
        const tone = Math.min(1, 0.18 + sun * 0.9 * (1 - hill) + hill * 0.6 + (1 - ny) * 0.12);
        c.fillStyle = INK;
        c.beginPath();
        c.arc(x, y, (1 - tone) * 3.2 + 0.3, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
    c.strokeStyle = INK;
    c.lineWidth = 1.5;
    c.strokeRect(px, py, pw, ph);
    c.font = `italic 12px ${SERIF}`;
    c.fillStyle = INK_SOFT;
    c.fillText("Fig. 1. The news, as it happened.", px, py + ph + 20);

    column(M, 720, COL, 17);
    column(M + COL + 28, 720, COL, 17);
    c.fillStyle = INK;
    c.fillRect(M + COL + 13, 708, 1, 300);
  } else {
    c.font = `12px ${SERIF}`;
    c.fillStyle = INK_SOFT;
    c.fillText("A2  ·  THE QUIZ", M, 56);
    c.textAlign = "right";
    c.fillText("TUESDAY'S EDITION", W - M, 56);
    c.textAlign = "left";
    rule(72, 1);

    c.fillStyle = INK;
    c.font = `bold 50px ${SERIF}`;
    c.fillText("How much did", M, 148);
    c.fillText("you catch?", M, 204);
    rule(228, 4);

    column(M, 262, COL, 11);
    column(M + COL + 28, 262, COL, 11);
    c.fillStyle = INK;
    c.fillRect(M + COL + 13, 250, 1, 200);

    // "by the numbers" box
    const by = 500;
    const bh = 200;
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.strokeRect(M, by, CONTENT, bh);
    c.lineWidth = 1;
    c.strokeRect(M + 6, by + 6, CONTENT - 12, bh - 12);
    c.textAlign = "center";
    c.font = `bold 13px ${SERIF}`;
    c.fillStyle = INK_SOFT;
    c.fillText("TODAY BY THE NUMBERS", W / 2, by + 36);
    const stats: [string, string][] = [
      ["6", "questions"],
      ["24", "hours of news"],
      ["100", "points each"],
    ];
    stats.forEach(([big, small], i) => {
      const cx = M + (CONTENT / 3) * (i + 0.5);
      c.fillStyle = INK;
      c.font = `bold 62px ${SERIF}`;
      c.fillText(big, cx, by + 120);
      c.font = `italic 14px ${SERIF}`;
      c.fillStyle = INK_SOFT;
      c.fillText(small, cx, by + 152);
    });
    c.textAlign = "left";

    column(M, 750, COL, 11);
    column(M + COL + 28, 750, COL, 11);
    c.fillStyle = INK;
    c.fillRect(M + COL + 13, 738, 1, 200);

    rule(978, 1);
    c.font = `italic 12px ${SERIF}`;
    c.fillStyle = INK_SOFT;
    c.textAlign = "right";
    c.fillText("Turn the page to play  ›", W - M, 1000);
  }

  // the fold: a soft shadow along the spine edge, and a faint edge line
  const spineX = side === "left" ? W : 0;
  const crease = c.createLinearGradient(spineX, 0, spineX + (side === "left" ? -90 : 90), 0);
  crease.addColorStop(0, "rgba(40,28,10,0.28)");
  crease.addColorStop(1, "rgba(40,28,10,0)");
  c.fillStyle = crease;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgba(60,45,20,0.18)";
  c.lineWidth = 3;
  c.strokeRect(0, 0, W, H);
}

/* ---------- the component ---------- */
export default function NewspaperScene({
  mode,
  className,
}: {
  mode: SceneMode;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<SceneMode>(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch {
      return; // no WebGL: the page still works, just without the 3D model
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.VSMShadowMap; // soft, blurred shadow edges
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
    camera.position.set(0, 0, POSES.title.camZ);

    /* light: one warm spotlight from the upper left, plus a little fill */
    const ambient = new THREE.AmbientLight(0xffffff, 0.18);
    const key = new THREE.SpotLight(0xfff8ee, 200, 0, THREE.MathUtils.degToRad(20), 1, 2);
    key.position.set(-1.6, 2.4, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0004;
    key.shadow.radius = 10;
    key.shadow.blurSamples = 20;
    key.target.position.set(0, 0, -0.5);
    scene.add(ambient, key, key.target);

    /* a faint wall behind: catches the spotlight and the paper's shadow, which is what gives depth */
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 40),
      new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 1 })
    );
    wall.position.z = -1.5;
    wall.receiveShadow = true;
    scene.add(wall);

    /* dust drifting through the light */
    const dustPositions = new Float32Array(DUST * 3);
    const dustSpeed = new Float32Array(DUST);
    for (let i = 0; i < DUST; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 9;
      dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 6;
      dustPositions[i * 3 + 2] = -1.8 + Math.random() * 5;
      dustSpeed[i] = 0.02 + Math.random() * 0.05;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
    const dustMaterial = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.022,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    scene.add(new THREE.Points(dustGeometry, dustMaterial));

    /* the newspaper: two pages meeting at a spine */
    const paper = new THREE.Group();
    scene.add(paper);

    type PageParts = { geometry: THREE.PlaneGeometry; base: Float32Array; side: 1 | -1 };
    const pages: PageParts[] = [];
    const textures: THREE.CanvasTexture[] = [];
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    (["left", "right"] as const).forEach((side, index) => {
      const sign = side === "right" ? 1 : -1;

      // fibres alone make the bump map; fibres + print make the colour map
      const bumpCanvas = document.createElement("canvas");
      bumpCanvas.width = TEX_W;
      bumpCanvas.height = TEX_H;
      drawPaper(bumpCanvas, 11 + index * 7);

      const colorCanvas = document.createElement("canvas");
      colorCanvas.width = TEX_W;
      colorCanvas.height = TEX_H;
      colorCanvas.getContext("2d")!.drawImage(bumpCanvas, 0, 0);
      drawPrint(colorCanvas, side, 5 + index * 13);

      const map = new THREE.CanvasTexture(colorCanvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = maxAnisotropy;
      const bumpMap = new THREE.CanvasTexture(bumpCanvas);
      bumpMap.anisotropy = maxAnisotropy;
      textures.push(map, bumpMap);

      const geometry = new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEGMENTS, 1);
      geometry.translate((sign * PAGE_W) / 2, 0, 0);
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
          map,
          bumpMap,
          bumpScale: 1.4,
          roughness: 0.95,
          metalness: 0,
          side: THREE.DoubleSide,
        })
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      paper.add(mesh);
      pages.push({
        geometry,
        base: Float32Array.from(geometry.attributes.position.array as Float32Array),
        side: sign,
      });
    });

    /* sizing */
    let fit = 1; // shrinks the paper on narrow screens
    const corner = { x: 0, y: 0, scale: 0.2 }; // where the little sprite sits while playing
    const resize = () => {
      const w = Math.max(host.clientWidth, 1);
      const h = Math.max(host.clientHeight, 1);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const visibleHeight = 2 * POSES.title.camZ * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const visibleWidth = visibleHeight * camera.aspect;
      fit = Math.min(1, (visibleWidth * 0.86) / (PAGE_W * 2), (visibleHeight * 0.6) / PAGE_H);

      // top-right corner: pick a size and margin in pixels, then convert to world units
      const spritePx = THREE.MathUtils.clamp(w * 0.12, 96, 150);
      const margin = w < 600 ? 16 : 24;
      const centerX = w - margin - spritePx / 2;
      const centerY = margin + (spritePx * PAGE_H) / (PAGE_W * 2) / 2;
      corner.x = (centerX / w - 0.5) * visibleWidth;
      corner.y = (0.5 - centerY / h) * visibleHeight;
      corner.scale = ((spritePx / w) * visibleWidth) / (PAGE_W * 2);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    /* pointer: turn the paper (up to 30 degrees) and nudge the camera for parallax */
    const pointer = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.x = THREE.MathUtils.clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1);
      pointer.y = THREE.MathUtils.clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1);
    };
    window.addEventListener("pointermove", onMove);

    /* animation loop */
    const current: Pose = { ...POSES.title, scale: fit };
    let rotX = 0;
    let rotY = 0;
    let camX = 0;
    let camY = 0;
    let last = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.max(0, Math.min((now - last) / 1000, 1 / 20));
      last = now;
      const t = now / 1000;
      const motion = reduceMotion ? 0 : 1;
      const m = modeRef.current;
      const target: Pose =
        m === "play"
          ? { ...POSES.play, x: corner.x, y: corner.y, scale: corner.scale }
          : { ...POSES[m], scale: POSES[m].scale * fit };

      // glide toward the pose for the current mode
      const rate = m === "zoom" ? 3 : 2.2;
      current.camZ = damp(current.camZ, target.camZ, rate, dt);
      current.x = damp(current.x, target.x, rate, dt);
      current.y = damp(current.y, target.y, rate, dt);
      current.z = damp(current.z, target.z, rate, dt);
      current.scale = damp(current.scale, target.scale, rate, dt);
      current.light = damp(current.light, target.light, rate, dt);
      current.wallZ = damp(current.wallZ, target.wallZ, rate, dt);
      wall.position.z = current.wallZ;

      key.intensity = 200 * current.light;
      ambient.intensity = 0.18 * current.light;

      // the paper follows the pointer, up to MAX_TILT either way
      const tilts = m !== "zoom"; // the little sprite keeps following the cursor too
      const parallax = m === "title"; // but only the big title view moves the camera
      rotY = damp(rotY, (tilts ? pointer.x : 0) * MAX_TILT * motion, 4, dt);
      rotX = damp(rotX, (tilts ? pointer.y : 0) * MAX_TILT * motion, 4, dt);
      camX = damp(camX, (parallax ? pointer.x : 0) * 0.35 * motion, 3, dt);
      camY = damp(camY, (parallax ? -pointer.y : 0) * 0.2 * motion, 3, dt);

      paper.rotation.set(rotX, rotY, 0);
      paper.position.set(current.x, current.y + Math.sin(t * 0.8) * 0.04 * motion * current.scale, current.z);
      paper.scale.setScalar(current.scale);

      // the spotlight (and so the shadow on the wall) follows the paper
      // (a smaller paper gets a lighter offset, so its shadow stays close to it)
      const reach = THREE.MathUtils.clamp(current.scale, 0.35, 1.2);
      key.position.set(paper.position.x - 1.6 * reach, paper.position.y + 2.4 * reach, 7);
      key.target.position.set(paper.position.x, paper.position.y, -0.5);
      camera.position.set(camX, camY, current.camZ);
      camera.lookAt(0, 0, 0);

      // a gentle bend: the pages lift away from the spine and breathe slightly
      for (const { geometry, base, side } of pages) {
        const position = geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < position.count; i++) {
          const u = Math.abs(base[i * 3]) / PAGE_W; // 0 at the spine, 1 at the outer edge
          const lift = 0.14 * u ** 1.5;
          const breathe = Math.sin(u * 2.6 - t * 0.9 + (side > 0 ? 0 : 1.1)) * 0.012 * u;
          position.setZ(i, lift + breathe * motion);
        }
        position.needsUpdate = true;
        geometry.computeVertexNormals();
      }

      // dust drifts slowly upward and wraps around
      const pos = dustGeometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < DUST; i++) {
        let y = pos.getY(i) + dustSpeed[i] * dt * motion;
        if (y > 3) y = -3;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      dustMaterial.opacity = 0.45 * Math.min(1, current.light);

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("pointermove", onMove);
      scene.traverse((obj) => {
        const o = obj as THREE.Mesh;
        o.geometry?.dispose();
        const materials = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        materials.forEach((material) => material.dispose());
      });
      textures.forEach((texture) => texture.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className={className} aria-hidden="true" />;
}
