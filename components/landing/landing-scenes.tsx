"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ChevronDown,
  Copy,
  FileText,
  Globe2,
  LockKeyhole,
  MessageCircle,
  Plus,
  Share2,
} from "lucide-react";
import { Aperture, Reveal, SectionLabel } from "./landing-shared";

const CHAPTERS = [
  {
    time: "00:24",
    title: "La luce, prima di tutto",
    text: "Fotografare significa scegliere quanta luce far entrare. Il diaframma è l’apertura dell’obiettivo che ci permette di controllarla.",
    aperture: "f/1.8",
  },
  {
    time: "02:10",
    title: "Un’apertura, tante possibilità",
    text: "Un numero f più piccolo indica un’apertura più ampia: entra più luce e la profondità di campo si riduce.",
    aperture: "f/4",
  },
  {
    time: "04:35",
    title: "Trova il tuo equilibrio",
    text: "Diaframma, tempo di scatto e sensibilità ISO lavorano insieme. Cambiando uno dei tre, puoi compensare con gli altri.",
    aperture: "f/8",
  },
];

export function LandingLessons() {
  const [panel, setPanel] = useState("Trascrizione");
  const [chapter, setChapter] = useState(0);
  const [answer, setAnswer] = useState<boolean | null>(null);
  const current = CHAPTERS[chapter];
  return (
    <section id="lo-studio" className="landing-lessons landing-section">
      <div className="landing-container">
        <Reveal className="landing-section-head">
          <div>
            <SectionLabel number="02">
              Il tuo studio, in un posto solo
            </SectionLabel>
            <h2 className="landing-heading">
              Non fermarti
              <br />a premere play.
            </h2>
          </div>
          <p className="landing-body">
            Guarda una lezione. Ritrova un passaggio nella trascrizione.
            Trasformalo in un riassunto e verifica cosa hai imparato. Senza
            perdere il filo.
          </p>
        </Reveal>
        <Reveal className="landing-lesson-demo">
          <div className="landing-demo-chrome">
            <span>
              <i />
              Corso di fotografia
            </span>
            <span>Lezione dimostrativa</span>
          </div>
          <div className="landing-player-layout">
            <div className="landing-player-visual" data-chapter={chapter}>
              <div className="player-visual-heading">
                <span>01 / L’esposizione</span>
                <span>{current.aperture}</span>
              </div>
              <Aperture size={260} />
              <div className="player-visual-title">
                <span>Conoscere la luce</span>
                <h3>{current.title}</h3>
              </div>
              <div
                className="player-chapters"
                aria-label="Passaggi della lezione dimostrativa"
              >
                {CHAPTERS.map((item, i) => (
                  <button
                    key={item.time}
                    aria-label={item.time + " — " + item.title}
                    aria-pressed={chapter === i}
                    onClick={() => setChapter(i)}
                  >
                    <span />
                    <small>{item.time}</small>
                  </button>
                ))}
              </div>
            </div>
            <div className="landing-lesson-notes">
              <div
                className="landing-demo-tabs"
                aria-label="Strumenti della lezione"
              >
                {["Trascrizione", "Riassunto", "Quiz"].map((name) => (
                  <button
                    key={name}
                    aria-pressed={panel === name}
                    onClick={() => setPanel(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {panel === "Trascrizione" && (
                <div className="lesson-transcript">
                  {CHAPTERS.map((item, i) => (
                    <button
                      key={item.time}
                      onClick={() => setChapter(i)}
                      aria-pressed={chapter === i}
                    >
                      <time>{item.time}</time>
                      <span>{item.text}</span>
                    </button>
                  ))}
                </div>
              )}
              {panel === "Riassunto" && (
                <div className="lesson-summary">
                  <p className="demo-kicker">
                    <FileText size={14} /> I concetti da portare con te
                  </p>
                  <h4>Il triangolo dell’esposizione</h4>
                  <p>
                    La luce è il punto di partenza. Per controllarla, combina
                    tre strumenti:
                  </p>
                  <ul>
                    <li>
                      <strong>Diaframma</strong> — quanta luce entra.
                    </li>
                    <li>
                      <strong>Tempo</strong> — per quanto tempo entra.
                    </li>
                    <li>
                      <strong>ISO</strong> — la sensibilità impostata.
                    </li>
                  </ul>
                  <div className="lesson-export">
                    <ArrowDownToLine size={16} />
                    <span>
                      Nelle tue lezioni, esporta in
                      <br />
                      <strong>PDF · Word · PowerPoint</strong>
                    </span>
                  </div>
                </div>
              )}
              {panel === "Quiz" && (
                <div className="lesson-quiz">
                  <p className="demo-kicker">Metti a fuoco le idee</p>
                  <h4>Un’apertura f/1.8 lascia entrare più luce di f/8.</h4>
                  <div className="lesson-quiz-options">
                    {[true, false].map((value) => (
                      <button
                        key={String(value)}
                        aria-pressed={answer === value}
                        onClick={() => setAnswer(value)}
                      >
                        {value ? "Vero" : "Falso"}
                      </button>
                    ))}
                  </div>
                  <p role="status">
                    {answer === null
                      ? "Tocca una risposta per provare."
                      : answer
                        ? "Esatto! A parità di condizioni, un numero f più basso corrisponde a un’apertura più ampia."
                        : "È il contrario: più piccolo è il numero f, più grande è l’apertura. Riprova."}
                  </p>
                </div>
              )}
            </div>
          </div>
          <div className="landing-demo-bottom">
            <span>Prova i passaggi e gli strumenti della lezione.</span>
            <span>YouTube e media esterni</span>
          </div>
        </Reveal>
        <div className="landing-lesson-caption">
          <span>
            <FileText size={15} /> Anche PDF, pagine web e documentazione.
          </span>
          <p>
            Trascrizioni e strumenti disponibili in base alla fonte e al
            contenuto.
          </p>
        </div>
      </div>
    </section>
  );
}

const TUTOR_EXAMPLES = [
  {
    label: "Spiegamelo meglio",
    question: "Non ho capito bene la profondità di campo.",
    intro: "Pensa alla foto come a una scena su un palco.",
    answer:
      "Con un’apertura ampia, il riflettore illumina solo il protagonista: il soggetto è nitido e lo sfondo è sfocato. Chiudendo il diaframma, metti a fuoco una parte più grande della scena.",
    note: "Prova: fotografa lo stesso soggetto a f/1.8 e a f/8.",
  },
  {
    label: "Fammi un esempio",
    question: "Che impostazioni proveresti per un ritratto?",
    intro: "Partiamo da un volto vicino a una finestra.",
    answer:
      "Prova un’apertura ampia, come f/2.8, per separare il soggetto dallo sfondo. Poi regola il tempo per evitare il mosso e gli ISO in base alla luce disponibile.",
    note: "Non esiste un’impostazione perfetta: osserva la luce e sperimenta.",
  },
  {
    label: "Aiutami a ripassare",
    question: "Come posso ricordare i tre parametri?",
    intro: "Immagina di riempire un bicchiere d’acqua.",
    answer:
      "Il diaframma è quanto apri il rubinetto. Il tempo di scatto è quanto lo lasci aperto. Gli ISO influenzano quanto chiara appare la foto: alzarli può aiutare con poca luce, ma può aumentare il rumore.",
    note: "Ora prova a spiegare il concetto con parole tue.",
  },
];

export function LandingTutor() {
  const [selected, setSelected] = useState(0);
  const example = TUTOR_EXAMPLES[selected];
  return (
    <section className="landing-tutor landing-section">
      <div className="landing-container landing-tutor-grid">
        <Reveal className="landing-tutor-copy">
          <SectionLabel number="03">C’è spazio per ogni domanda</SectionLabel>
          <h2 className="landing-heading">
            Quel momento
            <br />
            in cui dici:
            <br />
            <em>«Adesso è chiaro.»</em>
          </h2>
          <p className="landing-body">
            Un tutor AI accanto alla lezione. Chiedi un esempio, torna su un
            concetto, trova un altro modo di capirlo. Con parole e spiegazioni
            al tuo livello.
          </p>
          <p className="landing-small-note">
            Una conversazione che puoi riprendere, anche a tutto schermo.
          </p>
        </Reveal>
        <Reveal className="landing-tutor-demo">
          <div className="tutor-demo-top">
            <span className="tutor-avatar">
              <MessageCircle size={20} />
            </span>
            <span>
              <strong>Il tuo tutor</strong>
              <small>Accanto alla tua lezione</small>
            </span>
            <span className="tutor-example-label">Esempio</span>
          </div>
          <div className="tutor-example-content" key={selected}>
            <p className="tutor-demo-question">{example.question}</p>
            <div className="tutor-demo-answer">
              <span className="tutor-answer-mark">
                a<span>·</span>
              </span>
              <div>
                <strong>{example.intro}</strong>
                <p>{example.answer}</p>
                <p className="tutor-demo-note">{example.note}</p>
              </div>
            </div>
          </div>
          <div
            className="tutor-demo-prompts"
            aria-label="Esempi di conversazione"
          >
            {TUTOR_EXAMPLES.map((item, i) => (
              <button
                key={item.label}
                aria-pressed={selected === i}
                onClick={() => setSelected(i)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <Link href="/tutor" className="tutor-demo-input">
            <span>Fai una domanda al tuo tutor</span>
            <span>
              <ArrowUp size={17} />
            </span>
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

const COLLECTIONS = {
  Creatività: [
    {
      title: "La luce in fotografia",
      subtitle: "Impara a vedere, prima di scattare.",
      art: "photo",
      tag: "Fotografia",
    },
    {
      title: "Le tue prime note",
      subtitle: "Un accordo alla volta.",
      art: "piano",
      tag: "Musica",
    },
    {
      title: "Progettare con le parole",
      subtitle: "Dai una voce alle tue idee.",
      art: "type",
      tag: "Design",
    },
  ],
  Tecnologia: [
    {
      title: "Il tuo primo JavaScript",
      subtitle: "Da una riga di codice a un’idea.",
      art: "code",
      tag: "Programmazione",
    },
    {
      title: "Pensare in Python",
      subtitle: "Una nuova lingua per risolvere problemi.",
      art: "python",
      tag: "Programmazione",
    },
    {
      title: "Interfacce che funzionano",
      subtitle: "Progetta partendo dalle persone.",
      art: "design",
      tag: "UX e UI",
    },
  ],
  "Nuovi orizzonti": [
    {
      title: "L’inglese di ogni giorno",
      subtitle: "Trova le parole, apri una conversazione.",
      art: "english",
      tag: "Lingue",
    },
    {
      title: "Capire il cielo",
      subtitle: "Dalle prime stelle alle grandi domande.",
      art: "space",
      tag: "Scienza",
    },
    {
      title: "Coltiva qualcosa di tuo",
      subtitle: "La natura, anche in un piccolo spazio.",
      art: "nature",
      tag: "Vita pratica",
    },
  ],
};
type Collection = keyof typeof COLLECTIONS;

function CourseArtwork({ kind }: { kind: string }) {
  return (
    <div className={"community-art art-" + kind} aria-hidden="true">
      {kind === "photo" ? (
        <Aperture size={155} />
      ) : kind === "piano" ? (
        <div className="art-keys">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
      ) : kind === "space" ? (
        <div className="art-planet" />
      ) : kind === "nature" ? (
        <div className="art-leaves">
          <i />
          <i />
          <i />
        </div>
      ) : (
        <span className="art-letter">
          {
            (
              {
                type: "Aa",
                code: "{ }",
                python: "py",
                design: "↗",
                english: "Hello.",
              } as Record<string, string>
            )[kind]
          }
        </span>
      )}
    </div>
  );
}

export function LandingExplore() {
  const [collection, setCollection] = useState<Collection>("Creatività");
  const [isPublic, setIsPublic] = useState(true);
  return (
    <section id="community" className="landing-community landing-section">
      <div className="landing-container">
        <Reveal className="landing-section-head">
          <div>
            <SectionLabel number="04">La conoscenza circola</SectionLabel>
            <h2 className="landing-heading">
              La tua prossima passione.
              <br />
              <em>La scoperta di qualcuno.</em>
            </h2>
          </div>
          <p className="landing-body">
            Esplora i percorsi pubblici della community. Lascia un voto, fai tuo
            un percorso e condividi quello che sai. Si impara meglio quando le
            idee viaggiano.
          </p>
        </Reveal>
        <div className="community-toolbar">
          <div
            className="community-filters"
            aria-label="Esplora gli argomenti di esempio"
          >
            {(Object.keys(COLLECTIONS) as Collection[]).map((name) => (
              <button
                key={name}
                onClick={() => setCollection(name)}
                aria-pressed={name === collection}
              >
                {name}
              </button>
            ))}
          </div>
          <span>Percorsi illustrativi</span>
        </div>
        <div className="community-courses" key={collection}>
          {COLLECTIONS[collection].map((course, i) => (
            <Link
              href="/explore"
              className="community-course"
              key={course.title}
              style={{ "--course-index": i } as CSSProperties}
              aria-label={"Apri Esplora: " + course.title}
            >
              <CourseArtwork kind={course.art} />
              <div className="community-course-meta">
                <span>{course.tag}</span>
                <ArrowUpRight size={17} />
              </div>
              <h3>{course.title}</h3>
              <p>{course.subtitle}</p>
            </Link>
          ))}
        </div>
        <div className="community-explore-link">
          <span>
            Programmazione, musica, università. E tutto quello che viene dopo.
          </span>
          <Link href="/explore" className="landing-text-link">
            Entra in Esplora <ArrowUpRight size={17} />
          </Link>
        </div>
        <Reveal className="community-share">
          <div className="community-share-copy">
            <Share2 size={23} />
            <h3>
              Creato da te.
              <br />
              Utile a qualcun altro.
            </h3>
            <p>
              Hai già le tue risorse? Crea un percorso personalizzato, aggiungi
              video e materiali e scegli con chi condividerlo.
            </p>
          </div>
          <div className="community-sharing-demo">
            <div className="sharing-course">
              <span className="sharing-course-icon">
                <Copy size={22} />
              </span>
              <span>
                <strong>Il mio percorso</strong>
                <small>Le tue risorse, nel tuo ordine.</small>
              </span>
            </div>
            <div
              className="sharing-options"
              aria-label="Anteprima della visibilità del corso"
            >
              <button aria-pressed={isPublic} onClick={() => setIsPublic(true)}>
                <Globe2 size={16} /> Pubblico
              </button>
              <button
                aria-pressed={!isPublic}
                onClick={() => setIsPublic(false)}
              >
                <LockKeyhole size={16} /> Privato
              </button>
            </div>
            <p role="status">
              {isPublic
                ? "Condividi il tuo percorso in Esplora: la community può scoprirlo e farlo proprio."
                : "Scegli chi invitare tramite email, nome utente o link con codice di accesso."}
            </p>
            <Link href="/signup" className="landing-text-link">
              Crea il tuo percorso <Plus size={16} />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const FAQS = [
  {
    question: "È davvero tutto gratuito?",
    answer:
      "Sì. Attualmente Apprendimy è gratuito: puoi creare percorsi, studiare, usare il tutor e partecipare alla community senza abbonamento e senza inserire una carta. Se scegli di collegare una tua chiave API, valgono le eventuali tariffe del provider che utilizzi.",
  },
  {
    question: "Da dove arrivano i corsi e i materiali?",
    answer:
      "Apprendimy cerca e organizza risorse disponibili gratuitamente sul web: video YouTube, documentazione, pagine e materiali didattici. Puoi anche creare percorsi personalizzati con i tuoi link. I contenuti restano dei rispettivi autori e le fonti vengono mantenute.",
  },
  {
    question: "Posso scegliere la lingua e il livello?",
    answer:
      "Sì. Quando crei un percorso indichi cosa vuoi studiare, il tuo livello, la lingua dei contenuti e il tempo a disposizione. Queste informazioni guidano la ricerca e la proposta dei tre percorsi.",
  },
  {
    question: "Funziona anche con video esterni a YouTube?",
    answer:
      "Puoi aggiungere link a video e media esterni compatibili. La trascrizione dipende dall’accessibilità del contenuto, dal formato e dai servizi disponibili: non tutte le fonti consentono l’elaborazione automatica.",
  },
];

export function LandingFree() {
  return (
    <section id="gratis" className="landing-free landing-section">
      <div className="landing-container">
        <Reveal className="landing-free-intro">
          <div>
            <SectionLabel number="05">Aperto alla curiosità</SectionLabel>
            <h2>
              Gratis.
              <br />
              <span>Punto.</span>
            </h2>
          </div>
          <div className="landing-free-copy">
            <p className="landing-free-statement">
              Imparare è già
              <br />
              un bell’investimento.
              <br />
              <span>Il tuo tempo basta.</span>
            </p>
            <p className="landing-body">
              Oggi Apprendimy è 100% gratuito. Tutti gli strumenti, un unico
              spazio. Nessun abbonamento da scegliere, nessuna carta da
              inserire.
            </p>
            <Link href="/signup" className="landing-button">
              Trova il tuo prossimo inizio <ArrowUpRight size={18} />
            </Link>
          </div>
        </Reveal>
        <div className="landing-faq">
          <h3>Prima di iniziare.</h3>
          <div>
            {FAQS.map((item) => (
              <details key={item.question}>
                <summary>
                  {item.question}
                  <ChevronDown size={18} />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function LandingClose() {
  return (
    <section className="landing-close">
      <Reveal className="landing-container">
        <p className="landing-eyebrow">La prossima cosa che saprai</p>
        <h2>
          Comincia da
          <br />
          <span>«Mi piacerebbe…»</span>
        </h2>
        <Link href="/signup" className="landing-button">
          Inizia a imparare, gratis <ArrowRight size={18} />
        </Link>
        <p>Una curiosità è tutto quello che serve.</p>
      </Reveal>
    </section>
  );
}
