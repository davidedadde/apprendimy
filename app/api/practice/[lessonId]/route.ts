import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { generateWithFallback } from "@/lib/ai/prompts";
import { db } from "@/lib/db";
import { cards, lessonArtifacts, lessons, quizzes } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import type { QuizQuestion } from "@/lib/types";
import { transcriptToPlain } from "@/lib/youtube/transcript";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [lesson] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      description: lessons.description,
      enrollmentId: lessons.enrollmentId,
    })
    .from(lessons)
    .where(and(eq(lessons.id, lessonId), eq(lessons.userId, user.id)))
    .limit(1);

  const cardRows = await db
    .select()
    .from(cards)
    .where(and(eq(cards.lessonId, lessonId), eq(cards.userId, user.id)));

  const [quiz] = await db
    .select()
    .from(quizzes)
    .where(and(eq(quizzes.lessonId, lessonId), eq(quizzes.userId, user.id)))
    .limit(1);

  return NextResponse.json({
    lesson: lesson
      ? {
          id: lesson.id,
          title: lesson.title,
          description: lesson.description,
          enrollment_id: lesson.enrollmentId,
        }
      : null,
    cards: cardRows,
    quiz,
  });
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`practice:${user.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const [lesson] = await db
    .select()
    .from(lessons)
    .where(and(eq(lessons.id, lessonId), eq(lessons.userId, user.id)))
    .limit(1);

  if (!lesson) {
    return NextResponse.json({ error: "Lezione non trovata" }, { status: 404 });
  }

  const [artifact] = await db
    .select()
    .from(lessonArtifacts)
    .where(eq(lessonArtifacts.lessonId, lessonId))
    .limit(1);

  const context =
    artifact?.summaryMd ||
    (artifact?.transcript
      ? transcriptToPlain(artifact.transcript)
      : `${lesson.title}. ${lesson.description || ""}`);

  let cardData: { front: string; back: string }[] = [];
  let questions: QuizQuestion[] = [];

  try {
    const { text } = await generateWithFallback(user.id, {
      system: `Genera materiale di pratica in italiano. Rispondi SOLO JSON:
{
  "cards": [{"front": string, "back": string}],
  "questions": [{
    "id": string,
    "type": "mcq" | "tf",
    "prompt": string,
    "options": string[] | null,
    "answer": string | boolean,
    "explanation": string
  }]
}
6-10 flashcard, 5-8 domande (mix mcq e vero/falso).`,
      prompt: `Lezione: ${lesson.title}\n\nContenuto:\n${context.slice(0, 10000)}`,
    });
    const parsed = JSON.parse(extractJson(text)) as {
      cards: { front: string; back: string }[];
      questions: QuizQuestion[];
    };
    cardData = parsed.cards || [];
    questions = parsed.questions || [];
  } catch {
    cardData = [
      {
        front: `Cos'è il focus di «${lesson.title}»?`,
        back: lesson.description || "Rivedi la lezione e annota i punti chiave.",
      },
      {
        front: "Quale concetto ripeteresti a voce alta?",
        back: "Scegli 1 idea e spiegala in 30 secondi.",
      },
    ];
    questions = [
      {
        id: "q1",
        type: "tf",
        prompt: `Hai completato la comprensione base di «${lesson.title}».`,
        answer: true,
        explanation: "Segna vero quando ti senti pronto a spiegare i punti chiave.",
      },
      {
        id: "q2",
        type: "mcq",
        prompt: "Il modo migliore per fissare un concetto è…",
        options: [
          "Rileggerlo una volta",
          "Spiegarlo e fare un esercizio",
          "Saltarlo",
          "Memorizzare senza capire",
        ],
        answer: "Spiegarlo e fare un esercizio",
        explanation: "Active recall + pratica battono la rilettura passiva.",
      },
    ];
  }

  await db.delete(cards).where(eq(cards.lessonId, lessonId));
  if (cardData.length) {
    await db.insert(cards).values(
      cardData.map((c) => ({
        lessonId,
        userId: user.id,
        front: c.front,
        back: c.back,
      }))
    );
  }

  await db.delete(quizzes).where(eq(quizzes.lessonId, lessonId));
  const [quiz] = await db
    .insert(quizzes)
    .values({
      lessonId,
      userId: user.id,
      questions,
    })
    .returning();

  const savedCards = await db
    .select()
    .from(cards)
    .where(eq(cards.lessonId, lessonId));

  return NextResponse.json({ cards: savedCards, quiz });
}

function extractJson(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text;
}
