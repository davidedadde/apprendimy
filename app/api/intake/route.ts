import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { generateWithFallback, INTAKE_SYSTEM } from "@/lib/ai/prompts";
import { db } from "@/lib/db";
import { studySessions } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import type { IntakeMessage } from "@/lib/types";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`intake:${user.id}`, 40);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Troppe richieste. Riprova tra un minuto." },
      { status: 429 }
    );
  }

  const body = (await req.json()) as {
    messages: IntakeMessage[];
    sessionId?: string | null;
  };

  const messages = body.messages || [];
  const firstUser = messages.find((m) => m.role === "user")?.content || "";

  let sessionId = body.sessionId || null;

  if (!sessionId) {
    const [row] = await db
      .insert(studySessions)
      .values({
        userId: user.id,
        prompt: firstUser,
        intake: messages,
        status: "intake",
      })
      .returning({ id: studySessions.id });
    sessionId = row.id;
  } else {
    await db
      .update(studySessions)
      .set({ intake: messages, updatedAt: new Date() })
      .where(eq(studySessions.id, sessionId));
  }

  try {
    const { text } = await generateWithFallback(user.id, {
      system: INTAKE_SYSTEM,
      messages: messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
    });

    const ready = text.includes("READY_FOR_PLANS");
    const reply = text.replace("READY_FOR_PLANS", "").trim();

    const updatedIntake: IntakeMessage[] = [
      ...messages,
      { role: "assistant", content: reply || text },
    ];

    await db
      .update(studySessions)
      .set({
        intake: updatedIntake,
        status: ready ? "researching" : "intake",
        updatedAt: new Date(),
      })
      .where(eq(studySessions.id, sessionId));

    return NextResponse.json({
      sessionId,
      reply: reply || text,
      ready,
    });
  } catch (error) {
    const userTurns = messages.filter((m) => m.role === "user").length;
    const scripted = scriptedIntake(messages, userTurns);
    const updatedIntake: IntakeMessage[] = [
      ...messages,
      { role: "assistant", content: scripted.reply },
    ];
    await db
      .update(studySessions)
      .set({
        intake: updatedIntake,
        status: scripted.ready ? "researching" : "intake",
        updatedAt: new Date(),
      })
      .where(eq(studySessions.id, sessionId));

    return NextResponse.json({
      sessionId,
      reply: scripted.reply,
      ready: scripted.ready,
      fallback: true,
      detail: error instanceof Error ? error.message : undefined,
    });
  }
}

function scriptedIntake(messages: IntakeMessage[], userTurns: number) {
  if (userTurns <= 1) {
    return {
      ready: false,
      reply:
        "Ottimo. Qual è il tuo livello attuale? (principiante, intermedio, avanzato)",
    };
  }
  if (userTurns === 2) {
    return {
      ready: false,
      reply:
        "In che lingua vuoi i contenuti del corso? Italiano, inglese, o un mix di entrambi?",
    };
  }
  if (userTurns === 3) {
    return {
      ready: false,
      reply:
        "Quanto tempo puoi dedicare a settimana? Preferisci soprattutto video, testo, o un mix?",
    };
  }
  const topic =
    messages.find((m) => m.role === "user")?.content || "l’argomento";
  const langAnswer =
    [...messages].reverse().find((m) => m.role === "user")?.content || "";
  return {
    ready: true,
    reply: `READY_FOR_PLANS
argomento: ${topic}
livello: indicato
lingua: ${langAnswer}
obiettivo: studio autonomo
ore/settimana: indicate
preferenza media: indicata
Preparo tre piani gratuiti nella lingua scelta.`,
  };
}
