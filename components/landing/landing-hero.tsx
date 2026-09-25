"use client";

import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";

/** An original atlas of learning paths. Local SVG, no image or tracking requests. */
function LearningAtlas() {
  return (
    <div className="landing-atlas" aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="atlas-fade">
            <stop offset="0" stopColor="white" />
            <stop offset="1" stopColor="black" />
          </radialGradient>
          <mask id="atlas-mask">
            <rect width="1440" height="900" fill="url(#atlas-fade)" />
          </mask>
          <linearGradient id="atlas-stroke" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#c8f06a" stopOpacity=".08" />
            <stop offset=".5" stopColor="#c8f06a" stopOpacity=".55" />
            <stop offset="1" stopColor="#c8f06a" stopOpacity=".05" />
          </linearGradient>
        </defs>
        <g
          mask="url(#atlas-mask)"
          fill="none"
          stroke="#c8f06a"
          strokeWidth=".7"
        >
          {Array.from({ length: 17 }, (_, i) => (
            <ellipse
              key={i}
              cx="900"
              cy="490"
              rx={190 + i * 29}
              ry={100 + i * 18}
              transform="rotate(-24 900 490)"
              opacity={i % 4 === 0 ? 0.23 : 0.1}
            />
          ))}
          {[0, 35, 70, 105, 140].map((angle) => (
            <ellipse
              key={angle}
              cx="900"
              cy="490"
              rx="630"
              ry="145"
              transform={"rotate(" + angle + " 900 490)"}
              opacity=".14"
            />
          ))}
        </g>
        <ellipse
          className="atlas-orbit"
          cx="900"
          cy="490"
          rx="566"
          ry="330"
          transform="rotate(-24 900 490)"
          fill="none"
          stroke="url(#atlas-stroke)"
          strokeWidth="1.4"
          pathLength="100"
        />
        <g fill="#c8f06a">
          {[
            [379, 673],
            [1156, 140],
            [1322, 598],
            [675, 201],
            [1093, 776],
          ].map(([x, y], i) => (
            <g key={x}>
              <circle cx={x} cy={y} r="12" opacity=".06" />
              <circle cx={x} cy={y} r={i === 0 ? 3 : 2} opacity=".8" />
            </g>
          ))}
        </g>
      </svg>
      <div className="landing-grain" />
    </div>
  );
}

export function LandingHero() {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <LearningAtlas />
      <div className="landing-container landing-hero-content">
        <h1 id="landing-title" className="landing-wordmark">
          Apprendimy
          <span className="sr-only">
            {" "}
            — Il tuo spazio per imparare, gratis.
          </span>
        </h1>
        <div className="landing-hero-bottom">
          <p className="landing-hero-claim">
            Segui la curiosità.
            <br />
            <span>Trova la tua strada.</span>
          </p>
          <div className="landing-hero-intro">
            <p>
              Il web è pieno di cose da imparare. Noi le trasformiamo nel tuo
              percorso: corsi gratuiti, un tutor AI e una community con cui
              crescere.
            </p>
            <div className="landing-hero-ctas">
              <Link href="/signup" className="landing-button">
                Inizia a imparare <ArrowUpRight size={18} />
              </Link>
              <a href="#come-funziona" className="landing-text-link">
                Scopri come <ArrowDown size={15} />
              </a>
            </div>
          </div>
        </div>
      </div>
      <div className="landing-container landing-hero-foot">
        <span>
          <i />
          100% gratuito. Nessun abbonamento.
        </span>
        <a href="#come-funziona" aria-label="Scopri come funziona">
          <ArrowDown size={18} />
        </a>
      </div>
    </section>
  );
}
