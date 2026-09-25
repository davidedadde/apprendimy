import Link from "next/link";
import { asc, and, eq } from "drizzle-orm";
import { CirclePlay, Globe } from "lucide-react";
import { notFound } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { CloneCourseButton } from "@/components/clone-course-button";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessons, users } from "@/lib/db/schema";

export default async function PublicCoursePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await auth();

  const [course] = await db
    .select({
      id: enrollments.id,
      title: enrollments.title,
      summary: enrollments.summary,
      coverUrl: enrollments.coverUrl,
      userId: enrollments.userId,
      visibility: enrollments.visibility,
      kind: enrollments.kind,
    })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.shareSlug, slug),
        eq(enrollments.visibility, "public")
      )
    )
    .limit(1);

  if (!course) notFound();

  const [owner] = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, course.userId))
    .limit(1);

  const lessonRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      author: lessons.author,
      type: lessons.type,
      sortOrder: lessons.sortOrder,
    })
    .from(lessons)
    .where(eq(lessons.enrollmentId, course.id))
    .orderBy(asc(lessons.sortOrder));

  const isOwner = session?.user?.id === course.userId;
  const authorLabel =
    owner?.name || owner?.email?.split("@")[0] || "Autore Apprendimy";

  return (
    <div className="min-h-dvh bg-[#0A0A0A] soft-radial">
      <header className="border-b border-white/[0.06]">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <BrandMark size="sm" href="/" />
          {session?.user ? (
            <Link href="/dashboard">
              <Button size="sm" variant="secondary">
                Library
              </Button>
            </Link>
          ) : (
            <Link href="/login">
              <Button size="sm">Accedi</Button>
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="overflow-hidden rounded-[1.75rem] border border-white/10">
          {course.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={course.coverUrl}
              alt=""
              className="aspect-[21/9] w-full object-cover"
            />
          ) : (
            <div className="aspect-[21/9] bg-gradient-to-br from-zinc-800 to-black" />
          )}
        </div>

        <p className="mt-8 inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-accent">
          <Globe className="h-3 w-3" />
          Corso pubblico
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight md:text-4xl">
          {course.title}
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          di {authorLabel}
          {course.summary ? ` · ${course.summary}` : null}
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {isOwner ? (
            <Link href={`/study/${course.id}`}>
              <Button size="lg">Apri nel tuo studio</Button>
            </Link>
          ) : session?.user ? (
            <CloneCourseButton enrollmentId={course.id} />
          ) : (
            <Link href={`/login?next=/c/${slug}`}>
              <Button size="lg">Accedi per salvarlo</Button>
            </Link>
          )}
        </div>

        <ol className="mt-10 space-y-2">
          {lessonRows.map((lesson, i) => (
            <li
              key={lesson.id}
              className="flex items-center gap-4 rounded-[1.25rem] border border-white/10 bg-[#111] px-4 py-3.5"
            >
              <span className="font-mono text-xs text-zinc-600">
                {String(i + 1).padStart(2, "0")}
              </span>
              <CirclePlay className="h-5 w-5 shrink-0 text-zinc-500" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{lesson.title}</p>
                {lesson.author && (
                  <p className="text-xs text-zinc-500">{lesson.author}</p>
                )}
              </div>
            </li>
          ))}
          {!lessonRows.length && (
            <p className="text-sm text-zinc-500">Nessuna lezione ancora.</p>
          )}
        </ol>
      </main>
    </div>
  );
}
