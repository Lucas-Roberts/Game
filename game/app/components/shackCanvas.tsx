"use client";

import { useEffect, useRef } from "react";

export default function ShackCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let frameId = 0;
    let tick = 0;

    function draw() {
      if (!ctx) return;

      // Draw at a small resolution, then CSS scales it up.
      ctx.imageSmoothingEnabled = false;

      // Walls and floor
      ctx.fillStyle = "#30251f";
      ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = "#4b3529";
      ctx.fillRect(0, 0, 320, 125);
      ctx.fillStyle = "#211a17";
      ctx.fillRect(0, 125, 320, 55);

      // Floorboards
      ctx.fillStyle = "#684832";
      for (let y = 135; y < 180; y += 14) {
        ctx.fillRect(0, y, 320, 2);
      }

      // Window
      ctx.fillStyle = "#111b2b";
      ctx.fillRect(34, 35, 66, 54);
      ctx.fillStyle = "#7185a0";
      ctx.fillRect(65, 35, 3, 54);
      ctx.fillRect(34, 60, 66, 3);

      // Fireplace
      ctx.fillStyle = "#171311";
      ctx.fillRect(215, 75, 64, 60);
      ctx.fillStyle = "#81563b";
      ctx.fillRect(209, 70, 76, 8);

      // Flickering fire (changes size and color over time)
      const flicker = Math.sin(tick * 0.25) * 2;
      ctx.fillStyle = "#e65328";
      ctx.fillRect(234, 105 - flicker, 26, 23 + flicker);
      ctx.fillStyle = "#ffbf45";
      ctx.fillRect(241, 111 - flicker, 12, 17 + flicker);

      tick += 1;
      frameId = requestAnimationFrame(draw);
    }

    draw();
    return () => cancelAnimationFrame(frameId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={180}
      style={{
        width: "min(100vw, 960px)",
        height: "auto",
        imageRendering: "pixelated",
        display: "block",
      }}
    />
  );
}