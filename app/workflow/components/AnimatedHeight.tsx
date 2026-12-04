"use client";

import { useLayoutEffect, useRef } from "react";
import type { HTMLAttributes, ReactNode } from "react";

/** A block that animates from one natural height to the next when `k` changes. Instant under reduced motion. */
export function AnimatedHeight({ k, children, ...rest }: { k: string | number; children: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<{ k: string | number; h: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prev = last.current;
    el.classList.remove("ah-run");
    el.style.height = "";
    const to = el.offsetHeight;
    last.current = { k, h: to };
    if (!prev || prev.k === k || prev.h === to) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.style.height = `${prev.h}px`;
    void el.offsetHeight;
    el.classList.add("ah-run");
    el.style.height = `${to}px`;
    const done = () => {
      el.classList.remove("ah-run");
      el.style.height = "";
      el.removeEventListener("transitionend", done);
    };
    el.addEventListener("transitionend", done);
  }, [k]);

  return (
    <div ref={ref} {...rest}>
      {children}
    </div>
  );
}
