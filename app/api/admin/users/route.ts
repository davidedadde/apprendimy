import {
  and,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessons, users } from "@/lib/db/schema";

const PAGE_SIZE = 30;

export async function GET(req: Request) {
  const admin = await requireSuperAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const url = new URL(req.url);
  const q = String(url.searchParams.get("q") || "").trim();
  const status = String(url.searchParams.get("status") || "all");
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const filters = [];
  if (q) {
    filters.push(
      or(ilike(users.email, `%${q}%`), ilike(users.name, `%${q}%`))
    );
  }
  if (status === "banned") {
    filters.push(isNotNull(users.bannedAt));
  } else if (status === "active") {
    filters.push(isNull(users.bannedAt));
  }

  const where = filters.length ? and(...filters) : undefined;

  const [totalRow] = await db
    .select({ n: count() })
    .from(users)
    .where(where);

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      bannedAt: users.bannedAt,
      banReason: users.banReason,
      createdAt: users.createdAt,
      courses: sql<number>`coalesce(count(distinct ${enrollments.id}), 0)`.mapWith(
        Number
      ),
      lessons: sql<number>`coalesce(count(distinct ${lessons.id}), 0)`.mapWith(
        Number
      ),
    })
    .from(users)
    .leftJoin(enrollments, eq(enrollments.userId, users.id))
    .leftJoin(lessons, eq(lessons.userId, users.id))
    .where(where)
    .groupBy(
      users.id,
      users.email,
      users.name,
      users.role,
      users.bannedAt,
      users.banReason,
      users.createdAt
    )
    .orderBy(desc(users.createdAt))
    .limit(PAGE_SIZE)
    .offset(offset);

  return NextResponse.json({
    users: rows,
    page,
    pageSize: PAGE_SIZE,
    total: Number(totalRow?.n) || 0,
  });
}
