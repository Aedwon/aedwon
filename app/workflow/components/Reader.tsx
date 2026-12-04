"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

interface ReaderState {
  /** The section being read: "top" above the first section, otherwise a section id. */
  current: string;
  /** True when the wide layout, with the sticky stage, is showing. */
  wide: boolean;
}

const ReaderCtx = createContext<ReaderState>({ current: "top", wide: false });

export function useReader(): ReaderState {
  return useContext(ReaderCtx);
}

/** Where the line that decides "current" sits, as a share of the viewport height. */
const READING_LINE = 0.16;

/** Tracks which section the reader is on, for the stage to follow. */
export function Reader({ sections, className, children }: { sections: string[]; className?: string; children: ReactNode }) {
  const [current, setCurrent] = useState("top");
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1100px)");
    const onMq = () => setWide(mq.matches);
    onMq();
    mq.addEventListener?.("change", onMq);

    let raf = 0;
    const compute = () => {
      raf = 0;
      const line = window.innerHeight * READING_LINE;
      let cur = "top";
      for (const id of sections) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) cur = id;
      }
      setCurrent(cur);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };
    compute();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      mq.removeEventListener?.("change", onMq);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [sections]);

  return (
    <ReaderCtx.Provider value={{ current, wide }}>
      <div className={className}>{children}</div>
    </ReaderCtx.Provider>
  );
}
