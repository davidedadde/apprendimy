import type { StudyLanguage } from "@apprendimy/study-planner";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { studySessions } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import type { IntakeMessage } from "@/lib/types";

export type StructuredIntakeBody = {
  topic: string;
  level: "principiante" | "intermedio" | "avanzato";
  language: StudyLanguage;
  hoursPerWeek: number;
  media: "video" | "testo" | "mix";
  goal?: string;
  /** Preferred teacher name / YouTube channel (optional). */
  teacherPreference?: string;
};

function langLabel(lang: StudyLanguage) {
  if (lang === "en") return "inglese";
  return "italiano";
}

/** Build an intake transcript the plans pipeline already understands. */
function buildStructuredIntake(body: StructuredIntakeBody): {
  prompt: string;
  intake: IntakeMessage[];
  language: StudyLanguage;
} {
  const topic = body.topic.trim().slice(0, 200);
  const goal = (body.goal || "studio autonomo").trim().slice(0, 160);
  const teacher = (body.teacherPreference || "").trim().slice(0, 120);
  const lang: StudyLanguage = body.language === "en" ? "en" : "it";
  const summary = `READY_FOR_PLANS
argomento: ${topic}
livello: ${body.level}
lingua: ${lang}
contenuti_in: ${langLabel(lang)}
obiettivo: ${goal}
ore/settimana: ${body.hoursPerWeek}
preferenza media: ${body.media}
${teacher ? `preferenza_insegnante: ${teacher}` : "preferenza_insegnante: nessuna (scegli i migliori per l'argomento)"}
VINCOLO: tutti i video e i materiali devono essere in ${langLabel(lang)}.
${teacher ? `VINCOLO INSEGNANTE: preferisci video/playlist di “${teacher}” (nome, cognome o canale YouTube) quando disponibili e pertinenti.` : ""}
Preparo tre piani gratuiti in ${langLabel(lang)}.`;

  const intake: IntakeMessage[] = [
    { role: "user", content: topic },
    {
      role: "assistant",
      content: "Qual è il tuo livello attuale?",
    },
    { role: "user", content: body.level },
    {
      role: "assistant",
      content: "In che lingua vuoi i contenuti del corso?",
    },
    { role: "user", content: langLabel(lang) },
    {
      role: "assistant",
      content: "Quante ore a settimana e che tipo di materiali preferisci?",
    },
    {
      role: "user",
      content: `${body.hoursPerWeek} ore/settimana, preferenza ${body.media}`,
    },
    {
      role: "assistant",
      content:
        "Hai preferenze sull’insegnante (nome e cognome o canale YouTube)? Opzionale.",
    },
    {
      role: "user",
      content: teacher
        ? `Preferisco: ${teacher}`
        : "Nessuna preferenza sull’insegnante",
    },
    { role: "assistant", content: summary },
  ];

  return { prompt: topic, intake, language: lang };
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`intake-struct:${user.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Troppe richieste. Riprova tra un minuto." },
      { status: 429 }
    );
  }

  const body = (await req.json()) as StructuredIntakeBody;
  if (!body?.topic?.trim()) {
    return NextResponse.json({ error: "Argomento mancante" }, { status: 400 });
  }
  if (!["principiante", "intermedio", "avanzato"].includes(body.level)) {
    return NextResponse.json({ error: "Livello non valido" }, { status: 400 });
  }
  if (!["it", "en"].includes(body.language)) {
    return NextResponse.json({ error: "Lingua non valida" }, { status: 400 });
  }
  if (!["video", "testo", "mix"].includes(body.media)) {
    return NextResponse.json({ error: "Preferenza media non valida" }, { status: 400 });
  }
  const hours = Number(body.hoursPerWeek);
  if (!Number.isFinite(hours) || hours < 1 || hours > 24) {
    return NextResponse.json({ error: "Ore non valide (1–24)" }, { status: 400 });
  }

  const built = buildStructuredIntake({
    ...body,
    topic: body.topic.trim(),
    hoursPerWeek: hours,
  });

  const [row] = await db
    .insert(studySessions)
    .values({
      userId: user.id,
      prompt: built.prompt,
      intake: built.intake,
      status: "researching",
    })
    .returning({ id: studySessions.id });

  return NextResponse.json({
    sessionId: row.id,
    language: built.language,
  });
}
