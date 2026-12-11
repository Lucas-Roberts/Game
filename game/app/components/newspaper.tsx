"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import "../newspaper.css";

/* ---------- sizes (keep in sync with newspaper.css) ---------- */
const PAGE_W = 300;
const PAGE_H = 420;
const STRIPS = 6; // more strips = smoother bend, more DOM
const STRIP_W = PAGE_W / STRIPS;

/* ---------- spring settings ---------- */
const STIFFNESS = 140; // higher = snappier
const DAMPING = 11; // lower = more wobble
const MAX_CURL = 9; // degrees per strip at the outer edge

const KEYS = ["rx", "ry", "curlR", "curlL", "lift"] as const;
type Key = (typeof KEYS)[number];
type Vec = Record<Key, number>;
type Side = "left" | "right";

type Sim = {
  x: Vec;
  v: Vec;
  t: Vec;
  raf: number;
  last: number;
  ptr: { x: number; y: number } | null;
};

const zero = (): Vec => ({ rx: 0, ry: 0, curlR: 0, curlL: 0, lift: 0 });
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- page artwork (plain HTML, so it stays sharp) ---------- */
function PageContent({ side, title }: { side: Side; title: string }) {
  if (side === "left") {
    return (
      <>
        <h1 className="np-masthead font-jacquard">{title}</h1>
        <div className="np-dateline">
          <span>Friday 4 December 2026</span>
          <span>Price 2p</span>
        </div>
        <h2 className="np-headline">Lighthouse Lamp Lit Again After Ten Dark Winters</h2>
        <div className="np-photo" />
        <div className="np-cols">
          <div className="np-bars" style={{ height: 96 }} />
          <div className="np-bars" style={{ height: 80 }} />
        </div>
      </>
    );
  }
  return (
    <>
      <h2 className="np-headline">Council Approves Tide Wall</h2>
      <div className="np-cols">
        <div className="np-bars" style={{ height: 100 }} />
        <div className="np-bars" style={{ height: 100 }} />
      </div>
      <h2 className="np-headline np-small">Fishing Fleet Returns Early</h2>
      <div className="np-cols">
        <div className="np-bars" style={{ height: 70 }} />
        <div className="np-bars" style={{ height: 70 }} />
      </div>
      <div className="np-notice">Boat for sale. Enquire within.</div>
    </>
  );
}

/* ---------- one vertical slice of a page ----------
   Strips are nested: each one is a child of the previous strip and
   rotates around its inner edge, so their rotations add up into a curve. */
function Strip({
  side,
  index,
  title,
  children,
}: {
  side: Side;
  index: number;
  title: string;
  children: ReactNode;
}) {
  const edge = index === 0 ? 0 : STRIP_W;
  const contentLeft =
    side === "right"
      ? -index * STRIP_W
      : -(PAGE_W - index * STRIP_W - (STRIP_W + 1));

  const style: CSSProperties = {
    width: STRIP_W + 1, // +1px overlap hides hairline gaps
    height: PAGE_H,
  };
  if (side === "right") style.left = edge;
  else style.right = edge;

  return (
    <div className={`np-strip np-${side}`} style={style}>
      <div className="np-strip-face">
        <div className="np-strip-content" style={{ width: PAGE_W, left: contentLeft }}>
          <PageContent side={side} title={title} />
        </div>
      </div>
      {children}
    </div>
  );
}

function Page({ side, title }: { side: Side; title: string }) {
  let node: ReactNode = null;
  for (let i = STRIPS - 1; i >= 0; i--) {
    node = (
      <Strip key={i} side={side} index={i} title={title}>
        {node}
      </Strip>
    );
  }
  return <div className={`np-page np-${side}`}>{node}</div>;
}

/* ---------- the interactive part ---------- */
export default function Newspaper({ title = "The Daily Brief" }: { title?: string }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const sim = useRef<Sim>({
    x: zero(),
    v: zero(),
    t: zero(),
    raf: 0,
    last: 0,
    ptr: null,
  });

  // Runs every frame until all springs settle, then stops itself.
  const tick = (now: number) => {
    const s = sim.current;
    const book = bookRef.current;
    if (!book) return;
    const dt = Math.min((now - s.last) / 1000, 1 / 30);
    s.last = now;
    let moving = false;
    for (const k of KEYS) {
      const accel = -STIFFNESS * (s.x[k] - s.t[k]) - DAMPING * s.v[k];
      s.v[k] += accel * dt;
      s.x[k] += s.v[k] * dt;
      if (Math.abs(s.v[k]) > 0.02 || Math.abs(s.x[k] - s.t[k]) > 0.02) moving = true;
      book.style.setProperty(`--${k}`, s.x[k].toFixed(3));
    }
    s.raf = moving ? requestAnimationFrame(tick) : 0;
  };

  const wake = () => {
    const s = sim.current;
    if (!s.raf) {
      s.last = performance.now();
      s.raf = requestAnimationFrame(tick);
    }
  };

  useEffect(() => {
    const s = sim.current;
    return () => cancelAnimationFrame(s.raf);
  }, []);

  const locate = (e: React.PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { nx: (e.clientX - r.left) / r.width, ny: (e.clientY - r.top) / r.height };
  };

  const onEnter = (e: React.PointerEvent) => {
    if (prefersReducedMotion()) return;
    const { nx, ny } = locate(e);
    const s = sim.current;
    // Which edge did the cursor come in through? Give that side a kick.
    const d = {
      left: nx * 2 * PAGE_W,
      right: (1 - nx) * 2 * PAGE_W,
      top: ny * PAGE_H,
      bottom: (1 - ny) * PAGE_H,
    };
    const edge = (Object.keys(d) as (keyof typeof d)[]).reduce((a, b) =>
      d[a] < d[b] ? a : b
    );
    if (edge === "right") s.v.curlR += 90;
    if (edge === "left") s.v.curlL += 90;
    if (edge === "top") s.v.rx += 120;
    if (edge === "bottom") {
      s.v.rx -= 120;
      s.v.curlL += 40;
      s.v.curlR += 40;
    }
    wake();
  };

  const onMove = (e: React.PointerEvent) => {
    if (prefersReducedMotion()) return;
    const { nx, ny } = locate(e);
    const s = sim.current;

    // Pointer speed: a fast swipe lifts the pages more than a slow drift.
    const prev = s.ptr;
    const speed = prev ? Math.hypot(e.clientX - prev.x, e.clientY - prev.y) : 0;
    s.ptr = { x: e.clientX, y: e.clientY };
    const flutter = clamp(speed, 0, 60) * 0.08;

    // 0 at the spine, 1 at the outer edge of each page.
    const uR = clamp((nx - 0.5) * 2, 0, 1);
    const uL = clamp((0.5 - nx) * 2, 0, 1);

    s.t.ry = (nx - 0.5) * 16;
    s.t.rx = -(ny - 0.5) * 12;
    s.t.curlR = uR ** 1.5 * MAX_CURL + (uR > 0 ? flutter : 0);
    s.t.curlL = uL ** 1.5 * MAX_CURL + (uL > 0 ? flutter : 0);
    s.t.lift = 30;
    wake();
  };

  const onLeave = () => {
    const s = sim.current;
    s.t = zero();
    s.ptr = null;
    wake();
  };

  return (
    <div className="np">
      <div
        ref={stageRef}
        className="np-stage"
        onPointerEnter={onEnter}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        <div className="np-ground" />
        <div ref={bookRef} className="np-book">
          <Page side="left" title={title} />
          <Page side="right" title={title} />
          <div className="np-spine" />
        </div>
      </div>
    </div>
  );
}