import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments } from "@/lib/db/schema";

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) {
      return NextResponse.json({ plans: [] }, { status: 200 });
    }

    const plans = await db
      .select({
        id: enrollments.id,
        title: enrollments.title,
        summary: enrollments.summary,
      })
      .from(enrollments)
      .where(eq(enrollments.userId, user.id))
      .orderBy(desc(enrollments.createdAt))
      .limit(30);

    return NextResponse.json({ plans });
  } catch (error) {
    console.error("[api/search/plans] error:", error);
    return NextResponse.json({ plans: [] }, { status: 200 });
  }
}
