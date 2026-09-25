"use client";

import { useRef, useState } from "react";
import {
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronRight,
  FileText,
  Globe2,
  Play,
  Search,
} from "lucide-react";
import { SectionLabel } from "./landing-shared";
import { LogoMark, LogoWord } from "@/components/logo-mark";

const STEPS = [
  {
    title: "Parti da una curiosità.",
    body: "Racconta cosa vuoi imparare. Livello, lingua e tempo a disposizione ci aiutano a trovare le risorse adatte a te.",
  },
  {
    title: "Scegli la tua strada.",
    body: "L’AI cerca risorse gratuite sul web e propone tre percorsi di studio. Scegli quello che rispecchia il tuo modo di imparare.",
  },
  {
    title: "Dai spazio allo studio.",
    body: "Video, documentazione e materiali in un unico posto. Riprendi dalla lezione che hai lasciato e segui i tuoi progressi.",
  },
  {
    title: "Fai tuo quello che impari.",
    body: "Chiarisci i dubbi con il tutor, ripassa con le flashcard e mettiti alla prova con i quiz.",
  },
];
const TOPICS = {
  JavaScript: {
    title: "Corso di JavaScript",
    lessons: [
      "Variabili e tipi",
      "Funzioni, passo passo",
      "Il tuo primo progetto",
    ],
    question: "Come dichiari una variabile che può cambiare?",
    answers: ["const", "let", "return"],
    correct: 1,
  },
  Fotografia: {
    title: "Corso di fotografia",
    lessons: [
      "Conoscere la luce",
      "Il triangolo dell’esposizione",
      "Comporre un’immagine",
    ],
    question: "Quale apertura lascia entrare più luce?",
    answers: ["f/16", "f/8", "f/1.8"],
    correct: 2,
  },
  Pianoforte: {
    title: "Corso di pianoforte",
    lessons: [
      "Orientarsi sulla tastiera",
      "I primi accordi",
      "Suonare a due mani",
    ],
    question: "Da quante note è formata una triade?",
    answers: ["Due", "Tre", "Quattro"],
    correct: 1,
  },
};
type Topic = keyof typeof TOPICS;

export function LandingLoop() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [active, setActive] = useState(0);
  const [topic, setTopic] = useState<Topic>("JavaScript");
  const [path, setPath] = useState(1);
  const [answer, setAnswer] = useState<number | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });
  useMotionValueEvent(scrollYProgress, "change", (value) => {
    if (
      !reduced &&
      window.matchMedia("(min-width: 960px) and (min-height: 700px)").matches
    ) {
      setActive(Math.min(3, Math.floor(value * 4)));
    }
  });
  const course = TOPICS[topic];

  function selectStep(index: number) {
    setActive(index);
    if (
      !reduced &&
      window.matchMedia("(min-width: 960px) and (min-height: 700px)").matches &&
      ref.current
    ) {
      const start = ref.current.getBoundingClientRect().top + window.scrollY;
      const travel = ref.current.offsetHeight - window.innerHeight;
      // Land inside the selected interval, away from rounding boundaries.
      window.scrollTo({
        top: start + travel * ((index + 0.12) / 4),
        behavior: "instant",
      });
    }
  }

  return (
    <section
      ref={ref}
      id="come-funziona"
      className="landing-loop"
      aria-labelledby="loop-heading"
    >
      <div className="landing-loop-sticky landing-container">
        <div className="landing-loop-copy">
          <SectionLabel number="01">Un metodo, il tuo</SectionLabel>
          <h2 id="loop-heading" className="landing-heading">
            Da «vorrei»
            <br />a «lo so fare».
          </h2>
          <div className="landing-steps" aria-label="Passaggi del percorso">
            {STEPS.map((step, i) => (
              <button
                key={step.title}
                className={"landing-step " + (active === i ? "is-active" : "")}
                onClick={() => selectStep(i)}
                aria-pressed={active === i}
                aria-controls="journey-preview"
              >
                <span className="landing-step-number">0{i + 1}</span>
                <span>
                  <strong>{step.title}</strong>
                  <span className="landing-step-description">{step.body}</span>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </div>
        <div className="landing-journey-wrap">
          <div className="landing-demo-chrome">
            <span>
              <LogoMark size="sm" />
              Il tuo spazio di studio
            </span>
            <span>Anteprima interattiva</span>
          </div>
          <div
            id="journey-preview"
            className="landing-journey"
            aria-label={"Anteprima: " + STEPS[active].title}
          >
            <div className="journey-scene" key={active}>
              {active === 0 && (
                <>
                  <div className="demo-mark">
                    <LogoWord size="md" />
                  </div>
                  <p className="demo-kicker">Tutto inizia da qui</p>
                  <h3>Cosa ti incuriosisce?</h3>
                  <div className="demo-prompt">
                    <span>
                      Voglio imparare{" "}
                      {topic === "Pianoforte"
                        ? "a suonare il pianoforte"
                        : topic === "Fotografia"
                          ? "a fotografare"
                          : "JavaScript"}
                      ,<br />
                      partendo da zero.
                    </span>
                    <button
                      aria-label="Scopri i percorsi di esempio"
                      onClick={() => selectStep(1)}
                    >
                      <ArrowRight size={20} />
                    </button>
                  </div>
                  <div
                    className="demo-topics"
                    aria-label="Argomento di esempio"
                  >
                    {(Object.keys(TOPICS) as Topic[]).map((item) => (
                      <button
                        key={item}
                        aria-pressed={topic === item}
                        onClick={() => {
                          setTopic(item);
                          setAnswer(null);
                        }}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  <div className="demo-preferences">
                    <span>
                      <Globe2 size={14} /> Italiano
                    </span>
                    <span>Principiante</span>
                    <span>3 ore / settimana</span>
                  </div>
                </>
              )}
              {active === 1 && (
                <>
                  <p className="demo-kicker">
                    <Search size={14} /> Risorse gratuite, un percorso su misura
                  </p>
                  <h3>Tre modi per iniziare.</h3>
                  <p className="demo-description">
                    Stesso obiettivo. Il ritmo lo scegli tu.
                  </p>
                  <div className="demo-paths">
                    {[
                      "Fondamenta solide",
                      "Impara facendo",
                      "Percorso intensivo",
                    ].map((name, i) => (
                      <button
                        key={name}
                        onClick={() => setPath(i)}
                        aria-pressed={path === i}
                      >
                        <span className="demo-path-radio">
                          {path === i && <span />}
                        </span>
                        <span>
                          <strong>{name}</strong>
                          <small>
                            {
                              [
                                "Un concetto alla volta",
                                "Dalla teoria al primo progetto",
                                "Più pratica, un ritmo sostenuto",
                              ][i]
                            }
                          </small>
                        </span>
                        {path === i && <Check size={17} />}
                      </button>
                    ))}
                  </div>
                  <button
                    className="landing-button demo-continue"
                    onClick={() => selectStep(2)}
                  >
                    Guarda il percorso <ArrowRight size={16} />
                  </button>
                </>
              )}
              {active === 2 && (
                <>
                  <div
                    className={"demo-course-cover cover-" + topic.toLowerCase()}
                  >
                    <span>Il tuo prossimo inizio</span>
                    <h3>{course.title}</h3>
                    <div className="demo-cover-symbol" aria-hidden="true">
                      {topic === "JavaScript"
                        ? "{ }"
                        : topic === "Pianoforte"
                          ? "Ⅱ"
                          : "◎"}
                    </div>
                  </div>
                  <div className="demo-course-progress">
                    <span>Il tuo percorso</span>
                    <span>1 di 3 lezioni</span>
                  </div>
                  <div className="demo-progress-track">
                    <span />
                  </div>
                  <div className="demo-lessons">
                    {course.lessons.map((lesson, i) => (
                      <div key={lesson}>
                        <span className={i === 0 ? "lesson-done" : ""}>
                          {i === 0 ? <Check size={14} /> : <Play size={13} />}
                        </span>
                        <strong>{lesson}</strong>
                        <small>
                          {i === 0
                            ? "Completata"
                            : i === 1
                              ? "Da qui"
                              : "A seguire"}
                        </small>
                      </div>
                    ))}
                  </div>
                  <div className="demo-resource">
                    <FileText size={15} />
                    <span>Materiali e documentazione</span>
                    <span>Nel tuo percorso</span>
                  </div>
                </>
              )}
              {active === 3 && (
                <>
                  <p className="demo-kicker">
                    Un piccolo passo, una nuova competenza
                  </p>
                  <h3>Vediamo cosa ricordi.</h3>
                  <p className="demo-question">{course.question}</p>
                  <div className="demo-answers">
                    {course.answers.map((option, i) => (
                      <button
                        key={option}
                        aria-pressed={answer === i}
                        onClick={() => setAnswer(i)}
                        className={
                          answer === i
                            ? i === course.correct
                              ? "answer-correct"
                              : "answer-retry"
                            : ""
                        }
                      >
                        <span>{String.fromCharCode(65 + i)}</span>
                        {option}
                        {answer === i && i === course.correct && (
                          <Check size={16} />
                        )}
                      </button>
                    ))}
                  </div>
                  <p className="demo-feedback" role="status">
                    {answer === null
                      ? "Prova il quiz: scegli una risposta."
                      : answer === course.correct
                        ? "Esatto. Un concetto in più, davvero tuo."
                        : "Quasi! Riprova: anche questo è imparare."}
                  </p>
                </>
              )}
            </div>
          </div>
          <div className="landing-demo-bottom">
            <span>Un esempio di quello che puoi creare.</span>
            <span className="demo-dots" aria-hidden="true">
              {STEPS.map((_, i) => (
                <i key={i} className={active === i ? "is-active" : ""} />
              ))}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
