"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties, ReactNode } from "react";

export function Reveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={false}
      whileInView={reduced ? {} : { y: [24, 0], opacity: [0.6, 1] }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionLabel({
  children,
  number,
}: {
  children: ReactNode;
  number: string;
}) {
  return (
    <p className="landing-eyebrow">
      <span>{number}</span>
      {children}
    </p>
  );
}

export function Aperture({
  className = "",
  size = 260,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <div
      className={"landing-aperture " + className}
      style={{ "--aperture-size": size + "px" } as CSSProperties}
      aria-hidden="true"
    >
      <div className="aperture-ring" />
      <div className="aperture-blades">
        {Array.from({ length: 6 }, (_, i) => (
          <i key={i} style={{ "--blade": i } as CSSProperties} />
        ))}
      </div>
      <span />
    </div>
  );
}
