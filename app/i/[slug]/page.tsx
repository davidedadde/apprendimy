import { and, eq } from "drizzle-orm";
import { redirect, notFound } from "next/navigation";
import { auth, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseShares, enrollments } from "@/lib/db/schema";

export default async function InviteRedeemPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const { slug } = await params;
  const { k } = await searchParams;
  const session = await auth();

  if (!session?.user?.id) {
    redirect(`/login?next=${encodeURIComponent(`/i/${slug}${k ? `?k=${k}` : ""}`)}`);
  }

  const user = await requireUser();
  if (!user) redirect("/login");

  const [course] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.shareSlug, slug))
    .limit(1);

  if (!course) notFound();

  // Public → just open
  if (course.visibility === "public") {
    redirect(`/study/${course.id}`);
  }

  // Owner
  if (course.userId === user.id) {
    redirect(`/study/${course.id}`);
  }

  // Private invite with code
  if (!k || !course.shareCode || k.toUpperCase() !== course.shareCode.toUpperCase()) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#0A0A0A] px-4">
        <div className="max-w-md rounded-[1.5rem] border border-white/10 bg-[#111] p-8 text-center">
          <h1 className="text-xl font-bold">Link non valido</h1>
          <p className="mt-2 text-sm text-zinc-500">
            Serve il codice di invito corretto per accedere a questo corso privato.
          </p>
        </div>
      </div>
    );
  }

  try {
    await db.insert(courseShares).values({
      enrollmentId: course.id,
      sharedWithUserId: user.id,
      createdByUserId: course.userId,
    });
  } catch {
    // already shared — ok
  }

  redirect(`/study/${course.id}`);
}
