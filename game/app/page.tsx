"use client";

import { useEffect, useState } from "react";
import GameScreen from "./components/gameScreen";
import NewspaperScene from "./components/newspaperScene";

const ZOOM_MS = 900; // how long the camera dives into the paper after Play
const TAGLINE = "six questions from the last 24 hours of news";

export default function Home() {
  const [phase, setPhase] = useState<"idle" | "zooming" | "playing">("idle");

  useEffect(() => {
    if (phase !== "zooming") return;
    const id = setTimeout(() => setPhase("playing"), ZOOM_MS);
    return () => clearTimeout(id);
  }, [phase]);

  const playing = phase === "playing";

  return (
    <div className="relative min-h-svh overflow-hidden bg-black">
      {/* The newspaper is the centrepiece: always there, it just moves with the phase */}
      <NewspaperScene
        mode={phase === "idle" ? "title" : phase === "zooming" ? "zoom" : "play"}
        className="fixed inset-0"
      />

      {playing ? (
        <main className="relative z-10 flex min-h-svh items-start justify-center pt-24 sm:pt-[7svh] animate-[fade-up_600ms_ease-out_500ms_both] motion-reduce:animate-none">
          <GameScreen />
        </main>
      ) : (
        <main
          className={`pointer-events-none relative z-10 flex min-h-svh flex-col items-center justify-between px-4 py-10 transition-opacity duration-500 ${
            phase === "zooming" ? "opacity-0" : "opacity-100"
          }`}
        >
          <div className="text-center text-sm">
            <h1 className="text-neutral-100">
              <span className="text-neutral-500">~/</span>catch24
            </h1>
            <div
              className="mx-auto mt-2 w-[var(--chars)] text-xs text-neutral-500"
              style={{ "--chars": `${TAGLINE.length}ch` } as React.CSSProperties}
            >
              <p className="animate-[typing_2s_steps(44)_0.4s_both] overflow-hidden whitespace-nowrap motion-reduce:animate-none">
                {TAGLINE}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={phase === "zooming"}
            onClick={() => setPhase("zooming")}
            className="pointer-events-auto cursor-pointer rounded-full bg-white px-9 py-3.5 text-sm font-medium text-black transition duration-200 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          >
            Play
          </button>
        </main>
      )}
    </div>
  );
}
