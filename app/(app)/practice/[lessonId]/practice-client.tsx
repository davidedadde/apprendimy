"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { QuizQuestion } from "@/lib/types";

type Card = { id: string; front: string; back: string };

export function PracticeClient({ lessonId }: { lessonId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"flash" | "quiz">("flash");
  const [cards, setCards] = useState<Card[]>([]);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [quizId, setQuizId] = useState<string | null>(null);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string | boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [title, setTitle] = useState("Pratica");
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
      const res = await fetch(`/api/practice/${lessonId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Impossibile caricare gli esercizi.");
      setTitle(data.lesson?.title || "Pratica");
      setEnrollmentId(data.lesson?.enrollment_id || null);
      setCards(data.cards || []);
      setQuestions(data.quiz?.questions || []);
      setQuizId(data.quiz?.id || null);
      } catch (e) { setError(e instanceof Error ? e.message : "Errore di connessione."); }
      finally { setLoading(false); }
    })();
  }, [lessonId]);

  async function generate() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(`/api/practice/${lessonId}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setCards(data.cards || []);
      setQuestions(data.quiz?.questions || []);
      setQuizId(data.quiz?.id || null);
      setCardIdx(0);
      setFlipped(false);
      setAnswers({});
      setSubmitted(false);
      setScore(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Generazione non riuscita. Riprova.");
    } finally {
      setGenerating(false);
    }
  }

  function submitQuiz() {
    let correct = 0;
    for (const q of questions) {
      const a = answers[q.id];
      if (String(a) === String(q.answer)) correct += 1;
    }
    const s = questions.length ? correct / questions.length : 0;
    setScore(s);
    setSubmitted(true);
    if (quizId) {
      void fetch("/api/quiz/attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizId,
          answers: Object.entries(answers).map(([id, value]) => ({
            id,
            value,
          })),
          score: s,
        }),
      });
    }
  }

  if (loading) {
    return <p className="text-sm text-zinc-500">Caricamento…</p>;
  }

  const card = cards[cardIdx];

  return (
    <div className="practice-studio mx-auto max-w-3xl app-enter">
      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">
        Pratica
      </p>
      <h1 className="app-page-title mt-3">{title}</h1>

      <p className="app-page-description">Metti a fuoco quello che hai imparato. Una domanda alla volta.</p>
      {error && <p className="app-status app-status-error mt-5" role="alert">{error}</p>}
      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={mode === "flash" ? "primary" : "ghost"}
          aria-pressed={mode === "flash"}
          onClick={() => setMode("flash")}
        >
          Flashcard
        </Button>
        <Button
          size="sm"
          variant={mode === "quiz" ? "primary" : "ghost"}
          aria-pressed={mode === "quiz"}
          onClick={() => setMode("quiz")}
        >
          Quiz
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={generate}
          disabled={generating}
        >
          {generating ? "Generazione…" : "Genera con AI"}
        </Button>
        {enrollmentId && (
          <Link href={`/study/${enrollmentId}`} className={buttonVariants({ size: "sm", variant: "ghost" })}>Torna al corso</Link>
        )}
      </div>

      {mode === "flash" ? (
        <div className="mt-12">
          {!card ? (
            <p className="text-zinc-400">
              Nessuna flashcard. Genera il materiale con AI.
            </p>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="practice-flashcard"
                aria-label={flipped ? "Risposta, premi per vedere la domanda" : "Domanda, premi per scoprire la risposta"}
                data-flipped={flipped}
              >
                <span className="practice-flash-label">{flipped ? "LA RISPOSTA" : "METTITI ALLA PROVA"}</span>
                <span key={`${cardIdx}-${flipped}`} className="app-enter">{flipped ? card.back : card.front}</span>
                <span className="practice-flash-foot">{flipped ? "Torna alla domanda ↗" : "Scopri la risposta ↗"}</span>
              </button>
              <p className="mt-3 text-center text-xs text-zinc-600">
                Tocca per girare · {cardIdx + 1}/{cards.length}
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Button
                  variant="secondary"
                  disabled={cardIdx === 0}
                  onClick={() => {
                    setCardIdx((i) => i - 1);
                    setFlipped(false);
                  }}
                >
                  Indietro
                </Button>
                <Button
                  disabled={cardIdx >= cards.length - 1}
                  onClick={() => {
                    setCardIdx((i) => i + 1);
                    setFlipped(false);
                  }}
                >
                  Avanti
                </Button>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="mt-10 space-y-6">
          {!questions.length ? (
            <p className="text-zinc-400">
              Nessun quiz. Genera il materiale con AI.
            </p>
          ) : (
            questions.map((q) => (
              <div
                key={q.id}
                className="practice-question"
              >
                <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-500">
                  {q.type === "tf" ? "Vero / Falso" : "Scelta multipla"}
                </p>
                <p className="mt-2 font-semibold">{q.prompt}</p>
                <div className="mt-4 space-y-2">
                  {(q.type === "tf" ? ["true", "false"] : q.options || []).map(
                    (opt) => {
                      const value = q.type === "tf" ? opt === "true" : opt;
                      const selected = String(answers[q.id]) === String(value);
                      const isCorrect =
                        submitted && String(q.answer) === String(value);
                      const isWrong =
                        submitted &&
                        selected &&
                        String(q.answer) !== String(value);
                      return (
                        <button
                          key={String(opt)}
                          type="button"
                          disabled={submitted}
                          aria-pressed={selected}
                          onClick={() =>
                            setAnswers((a) => ({ ...a, [q.id]: value }))
                          }
                          className={cn(
                            "w-full rounded-2xl border px-4 py-3 text-left text-sm transition",
                            selected
                              ? "border-white bg-white text-black"
                              : "border-white/5 bg-white/[0.02] hover:bg-white/5",
                            isCorrect &&
                              "border-accent bg-accent/10 text-white",
                            isWrong &&
                              "border-red-500/40 bg-red-500/10 text-red-300"
                          )}
                        >
                          {q.type === "tf"
                            ? opt === "true"
                              ? "Vero"
                              : "Falso"
                            : opt}
                        </button>
                      );
                    }
                  )}
                </div>
                {submitted && q.explanation && (
                  <p className="mt-3 text-sm text-zinc-400">{q.explanation}</p>
                )}
              </div>
            ))
          )}

          {!!questions.length && !submitted && (
            <div><p className="mb-4 text-xs text-zinc-400">{Object.keys(answers).length} di {questions.length} risposte</p>
            <Button size="lg" disabled={Object.keys(answers).length < questions.length} onClick={submitQuiz}>
              Verifica risposte
            </Button></div>
          )}
          {score !== null && (
            <div className="practice-result" role="status"><strong>{Math.round(score * 100)}%</strong><div><p>{score === 1 ? "Hai fatto centro." : "Ogni risposta è un passo avanti."}</p><span>Rileggi le spiegazioni e riprova quando vuoi.</span></div><Button variant="secondary" onClick={() => { setAnswers({}); setSubmitted(false); setScore(null); }}>Riprova il quiz</Button></div>
          )}
        </div>
      )}
    </div>
  );
}
