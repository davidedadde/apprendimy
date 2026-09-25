"use client";

import dynamic from "next/dynamic";
import { MotionConfig } from "framer-motion";
import { LandingHero } from "./landing-hero";
import { LandingLoop } from "./landing-loop";
import { LandingFooter, LandingNav } from "./landing-nav";
import "./landing.css";

const LandingLessons = dynamic(
  () => import("./landing-scenes").then((m) => m.LandingLessons),
  { ssr: true }
);
const LandingTutor = dynamic(
  () => import("./landing-scenes").then((m) => m.LandingTutor),
  { ssr: true }
);
const LandingExplore = dynamic(
  () => import("./landing-scenes").then((m) => m.LandingExplore),
  { ssr: true }
);
const LandingFree = dynamic(
  () => import("./landing-scenes").then((m) => m.LandingFree),
  { ssr: true }
);
const LandingClose = dynamic(
  () => import("./landing-scenes").then((m) => m.LandingClose),
  { ssr: true }
);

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
