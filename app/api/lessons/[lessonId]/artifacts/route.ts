import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { generateLessonArtifacts } from "@/lib/youtube/artifacts";

export const maxDuration = 300;

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`artifacts:${user.id}`, 15);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  try {
    const result = await generateLessonArtifacts(lessonId, user.id);
    if (
      result &&
      "status" in result &&
      result.status === "processing" &&
      !result.summary_md
    ) {
      return NextResponse.json({
        status: "processing",
        progress: result.progress,
        transcript: result.transcript,
        summary_md: result.summary_md,
      });
    }
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Generazione artifact fallita",
      },
      { status: 500 }
    );
  }
}
