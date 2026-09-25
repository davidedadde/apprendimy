import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { enrollments, lessons, users } from "@/lib/db/schema";
import { makeShareCode, makeShareSlug } from "@/lib/media";
import {
  EXPLORE_CATALOG,
  EXPLORE_CATALOG_VERSION,
} from "@/lib/explore/catalog";

const CATALOG_EMAIL = "catalogo@apprendimy.internal";
const META_KEY = "exploreCatalogVersion";

let seeding: Promise<void> | null = null;
let readyVersion: number | null = null;

/** Idempotent: seeds curated public courses once per catalog version. */
export async function ensureExploreCatalogSeeded() {
  if (readyVersion === EXPLORE_CATALOG_VERSION) return;
  if (!seeding) {
    seeding = seedExploreCatalog()
      .then(() => {
        readyVersion = EXPLORE_CATALOG_VERSION;
      })
      .finally(() => {
        seeding = null;
      });
  }
  await seeding;
}

async function seedExploreCatalog() {
  const catalogUser = await ensureCatalogUser();
  const prefs = (catalogUser.preferences || {}) as Record<string, unknown>;
  if (prefs[META_KEY] === EXPLORE_CATALOG_VERSION) {
    return;
  }

  for (const course of EXPLORE_CATALOG) {
    const stableSlug = `apprendimy-${course.key}`.slice(0, 80);

    const [existing] = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(eq(enrollments.shareSlug, stableSlug))
      .limit(1);

    if (existing) continue;

    const [row] = await db
      .insert(enrollments)
      .values({
        userId: catalogUser.id,
        title: course.title,
        summary: course.summary,
        accentColor: course.accentColor,
        kind: "custom",
        visibility: "public",
        shareSlug: stableSlug || makeShareSlug(course.title),
        shareCode: makeShareCode(),
        voteScore: 3,
        coverUrl: course.lessons[0]
          ? `https://i.ytimg.com/vi/${course.lessons[0].youtubeId}/hqdefault.jpg`
          : null,
      })
      .returning({ id: enrollments.id });

    if (!row) continue;

    await db.insert(lessons).values(
      course.lessons.map((l, i) => ({
        enrollmentId: row.id,
        userId: catalogUser.id,
        sortOrder: i,
        title: l.title,
        author: l.author,
        type: "youtube",
        youtubeId: l.youtubeId,
        sourceUrl: `https://www.youtube.com/watch?v=${l.youtubeId}`,
        description:
          l.description ||
          `Lezione gratuita da ${l.author}. Fonte YouTube pubblica.`,
      }))
    );
  }

  await db
    .update(users)
    .set({
      preferences: { ...prefs, [META_KEY]: EXPLORE_CATALOG_VERSION },
      name: "Apprendimy Catalogo",
      updatedAt: new Date(),
    })
    .where(eq(users.id, catalogUser.id));
}

async function ensureCatalogUser() {
  const [existing] = await db
    .select({
      id: users.id,
      preferences: users.preferences,
    })
    .from(users)
    .where(eq(users.email, CATALOG_EMAIL))
    .limit(1);

  if (existing) return existing;

  const passwordHash = await bcrypt.hash(
    `apprendimy-catalog-${Date.now()}-${Math.random()}`,
    10
  );

  const [created] = await db
    .insert(users)
    .values({
      email: CATALOG_EMAIL,
      passwordHash,
      name: "Apprendimy Catalogo",
      preferences: {},
    })
    .returning({
      id: users.id,
      preferences: users.preferences,
    });

  return created;
}
