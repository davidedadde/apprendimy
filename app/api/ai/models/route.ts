import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getAiModelCatalog } from "@/lib/ai/prompts";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  return NextResponse.json(getAiModelCatalog());
}
