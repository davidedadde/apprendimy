"use client";

import { MotionConfig } from "framer-motion";
import { LandingHero } from "./landing-hero";
import { LandingLoop } from "./landing-loop";
import {
  LandingClose,
  LandingExplore,
  LandingFree,
  LandingLessons,
  LandingTutor,
} from "./landing-scenes";
import { LandingFooter, LandingNav } from "./landing-nav";
import "./landing.css";

export function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="landing">
        <a className="landing-skip" href="#come-funziona">
          Vai al contenuto
        </a>
        <LandingNav />
        <main id="landing-main">
          <LandingHero />
          <LandingLoop />
          <LandingLessons />
          <LandingTutor />
          <LandingExplore />
          <LandingFree />
          <LandingClose />
        </main>
        <LandingFooter />
      </div>
    </MotionConfig>
  );
}
