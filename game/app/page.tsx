"use client";

import { useEffect, useState, type ReactNode } from "react";
import GameScreen from "./components/gameScreen";
import AsciiBackdrop from "./components/asciiBackdrop";

const ZOOM_MS = 800;

// Render size used by the ASCII canvas. This is close to a 16:9 video ratio.
const IMG_W = 344;
const IMG_H = 192;

// Set a number (for example, 4 or 5) to force a scale,
// or "auto" to use the largest whole-number scale that fits.
const BACKDROP_SCALE: number | "auto" = 5;

function ZoomIn({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setShown(true), 30);
    return () => clearTimeout(id);
  }, []);

  return (
    <div
      className={`flex min-h-svh items-center justify-center transition duration-700 ease-out motion-reduce:transition-none ${
        shown ? "scale-100 opacity-100" : "scale-90 opacity-0"
      }`}
    >
      {children}
    </div>
  );
}

export default function Home() {
  const [phase, setPhase] = useState<"idle" | "zooming" | "newspaper">("idle");
  const [scale, setScale] = useState<number | null>(null);

  useEffect(() => {
    if (BACKDROP_SCALE !== "auto") {
      setScale(BACKDROP_SCALE);
      return;
    }

    const updateScale = () => {
      const fitScale = Math.floor(
        Math.min(window.innerWidth / IMG_W, window.innerHeight / IMG_H)
      );

      setScale(Math.max(1, fitScale));
    };

    updateScale();
    window.addEventListener("resize", updateScale);

    return () => window.removeEventListener("resize", updateScale);
  }, []);

  useEffect(() => {
    if (phase !== "zooming") return;

    const id = setTimeout(() => setPhase("newspaper"), ZOOM_MS);
    return () => clearTimeout(id);
  }, [phase]);

  const zooming = phase === "zooming";

  return (
    <div
      className={`min-h-svh bg-[#2b1d14] ${
        phase === "newspaper" ? "" : "overflow-hidden"
      }`}
    >
      {phase === "newspaper" ? (
        <ZoomIn>
          <GameScreen />
        </ZoomIn>
      ) : (
        <main
          className={`relative flex h-svh w-full items-center justify-center overflow-hidden transition duration-[800ms] ease-in motion-reduce:transition-none ${
            zooming ? "scale-[8] opacity-0" : "scale-100 opacity-100"
          }`}
        >

          {scale !== null && (
            <AsciiBackdrop
              src="/backDrop.mp4"
              imgW={IMG_W}
              imgH={IMG_H}
              scale={scale}
              className="relative z-0 max-w-none"
            />
          )}


          <section className="absolute inset-0 z-20">
            <div className="flex h-full w-full flex-col items-center justify-center gap-6 px-4 text-center">
              <h1 className="my-4 text-4xl font-jacquard font-light sm:text-7xl">
                The Daily Brief
              </h1>

              <button
                type="button"
                disabled={zooming}
                onClick={() => setPhase("zooming")}
                className=" cursor-pointer font-light py-3 font-jacquard px-6 text-4xl"
              >
                Play
              </button>
            </div>
          </section>
        </main>
      )}


    </div>
  );
}
