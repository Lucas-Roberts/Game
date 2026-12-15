"use client";

import { useEffect, useRef, useState } from "react";

// Types text out one character at a time, like a terminal.
// The not-yet-typed part is rendered invisibly, so the layout never jumps around.
export default function Typewriter({
  text,
  speed = 18,
  cursor = false,
  onDone,
  className,
}: {
  text: string;
  speed?: number; // ms per character
  cursor?: boolean; // show a blinking block cursor
  onDone?: () => void;
  className?: string;
}) {
  const [count, setCount] = useState(0);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let n = 0;
    const id = setInterval(
      () => {
        n = reduceMotion ? text.length : Math.min(text.length, n + 1);
        setCount(n);
        if (n >= text.length) {
          clearInterval(id);
          onDoneRef.current?.();
        }
      },
      reduceMotion ? 0 : speed
    );
    return () => clearInterval(id);
  }, [text, speed]);

  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, count)}
        {cursor && (
          <span className="relative inline-block w-0">
            <span className="absolute bottom-[-0.2em] left-px h-[1.1em] w-[0.55ch] animate-[blink_1.1s_steps(1)_infinite] bg-current" />
          </span>
        )}
        <span className="opacity-0">{text.slice(count)}</span>
      </span>
    </span>
  );
}
