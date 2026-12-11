"use client";

import { useEffect, useState, type ReactNode } from "react";
import GameScreen from "./components/gameScreen";
import Newspaper from "./components/newspaper";

const ZOOM_MS = 800;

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
  const [phase, setPhase] = useState<"idle" | "zooming" | "playing">("idle");

  useEffect(() => {
    if (phase !== "zooming") return;

    const id = setTimeout(() => setPhase("playing"), ZOOM_MS);
    return () => clearTimeout(id);
  }, [phase]);

  const zooming = phase === "zooming";

  return (
    <div
      className={`min-h-svh bg-[#2b1d14] ${
        phase === "playing" ? "" : "overflow-hidden"
      }`}
    >
      {phase === "playing" ? (
        <ZoomIn>
          <GameScreen />
        </ZoomIn>
      ) : (
        <main
          className={`relative flex h-svh w-full flex-col items-center justify-center gap-10 overflow-hidden transition duration-[800ms] ease-in motion-reduce:transition-none ${
            zooming ? "scale-[8] opacity-0" : "scale-100 opacity-100"
          }`}
        >
          <Newspaper title="The Daily Brief" />

          <button
            type="button"
            disabled={zooming}
            onClick={() => setPhase("zooming")}
            className="cursor-pointer px-6 py-3 font-jacquard text-4xl font-light text-[#f4ecd8]"
          >
            Play
          </button>
        </main>
      )}
    </div>
  );
}
