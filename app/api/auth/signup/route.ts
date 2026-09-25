import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const limited = rateLimit(`signup:${req.headers.get("x-forwarded-for") || "ip"}`, 10);
  if (!limited.ok) {
    return NextResponse.json({ error: "Troppe richieste" }, { status: 429 });
  }

  const body = (await req.json()) as {
    email?: string;
    password?: string;
    name?: string;
  };

  const email = String(body.email || "")
    .toLowerCase()
    .trim();
  const password = String(body.password || "");
  const name = String(body.name || "").trim() || null;

  if (!email || !password || password.length < 6) {
    return NextResponse.json(
      { error: "Email e password (min. 6) obbligatorie" },
      { status: 400 }
    );
  }

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing.length) {
    return NextResponse.json({ error: "Email già registrata" }, { status: 409 });
  }

  const passwordHash = await hash(password, 12);
  const [user] = await db
    .insert(users)
    .values({
      email,
      passwordHash,
      name,
    })
    .returning({ id: users.id, email: users.email });

  return NextResponse.json({ ok: true, userId: user.id });
}
