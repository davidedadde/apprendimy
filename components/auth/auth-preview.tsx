"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Captions,
  Check,
  MessageCircle,
  NotebookPen,
  Play,
  Sparkles,
} from "lucide-react";

const LESSONS = [
  {
    course: "Corso di fotografia",
    title: "La luce, prima di tutto",
    time: "02:14",
    cue: "Il diaframma controlla quanta luce entra nell’obiettivo…",
    note: "▶ 02:14 · f più piccolo = più luce, meno profondità",
    tutor: "Vuoi un esempio con ISO e tempo di scatto?",
  },
  {
    course: "Analisi 1",
    title: "Limiti e continuità",
    time: "08:41",
    cue: "Un limite esiste quando la funzione si avvicina a un valore…",
    note: "▶ 08:41 · definizione ε-δ in una riga",
    tutor: "Posso farti un quiz da 3 domande su questo punto.",
  },
  {
    course: "Patente B",
    title: "Precedenze e intersezioni",
    time: "05:02",
    cue: "In assenza di segnali vale la regola della precedenza a destra…",
    note: "▶ 05:02 · schema rapido: stop vs yield",
    tutor: "Ripassiamo i casi con le rotatorie?",
  },
];

export function AuthPreview({ mode }: { mode: "login" | "signup" }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const lesson = LESSONS[index];

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % LESSONS.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, [reduced]);

  return (
    <aside className="auth-preview" aria-hidden="true">
      <div className="auth-preview-glow" />
      <div className="auth-preview-grid" />

      <div className="auth-preview-copy">
        <p className="auth-preview-kicker">
          {mode === "login" ? "Bentornato nello studio" : "Il tuo spazio di studio"}
        </p>
        <h2>
          {mode === "login" ? (
            <>
              Riprendi
              <br />
              <span>dove eri rimasto.</span>
            </>
          ) : (
            <>
              Segui la
              <br />
              <span>curiosità.</span>
            </>
          )}
        </h2>
        <p>
          Video, trascrizioni, appunti e tutor AI — nello stesso posto, senza
          paywall sul nucleo.
        </p>
      </div>

      <div className="auth-preview-stage">
        <AnimatePresence mode="wait">
          <motion.div
            key={lesson.title}
            className="auth-preview-stack"
            initial={reduced ? false : { opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -12, scale: 0.99 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="auth-preview-player">
              <div className="auth-preview-player-top">
                <span>
                  <i />
                  {lesson.course}
                </span>
                <span>Lezione live</span>
              </div>
              <div className="auth-preview-player-visual">
                <motion.button
                  type="button"
                  className="auth-preview-play"
                  animate={
                    reduced
                      ? undefined
                      : { scale: [1, 1.06, 1], opacity: [0.92, 1, 0.92] }
                  }
                  transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                >
                  <Play size={22} fill="currentColor" />
                </motion.button>
                <div className="auth-preview-player-meta">
                  <span>01 / Studio</span>
                  <strong>{lesson.title}</strong>
                </div>
                <div className="auth-preview-scrub">
                  <motion.span
                    initial={{ width: "18%" }}
                    animate={{ width: "62%" }}
                    transition={{ duration: 3.8, ease: "linear" }}
                  />
                </div>
                <div className="auth-preview-time">
                  <span>{lesson.time}</span>
                  <span>12:40</span>
                </div>
              </div>
            </div>

            <motion.div
              className="auth-preview-card auth-preview-transcript"
              initial={reduced ? false : { opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.12, duration: 0.45 }}
            >
              <Captions size={14} />
              <div>
                <p>Trascrizione</p>
                <span>{lesson.cue}</span>
              </div>
            </motion.div>

            <motion.div
              className="auth-preview-card auth-preview-note"
              initial={reduced ? false : { opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.45 }}
            >
              <NotebookPen size={14} />
              <div>
                <p>Appunto</p>
                <span>{lesson.note}</span>
              </div>
            </motion.div>

            <motion.div
              className="auth-preview-card auth-preview-tutor"
              initial={reduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28, duration: 0.45 }}
            >
              <MessageCircle size={14} />
              <div>
                <p>
                  <Sparkles size={12} /> Tutor
                </p>
                <span>{lesson.tutor}</span>
              </div>
            </motion.div>
          </motion.div>
        </AnimatePresence>

        <ul className="auth-preview-dots" aria-hidden="true">
          {LESSONS.map((l, i) => (
            <li key={l.title} data-active={i === index} />
          ))}
        </ul>
      </div>

      <ul className="auth-preview-perks">
        {[
          "100% gratuito sul nucleo",
          "Appunti privati",
          "Esporta riassunti",
        ].map((label, i) => (
          <motion.li
            key={label}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 + i * 0.08 }}
          >
            <Check size={13} />
            {label}
          </motion.li>
        ))}
      </ul>
    </aside>
  );
}
