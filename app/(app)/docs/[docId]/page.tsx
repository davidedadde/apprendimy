import { notFound, redirect } from "next/navigation";
import { DocsEditor } from "@/components/docs/docs-editor";
import { requireUser } from "@/lib/auth";
import { canEditDoc, getDocAccess } from "@/lib/docs";
import { db } from "@/lib/db";
import { studyDocShares, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export default async function DocEditorPage({
  params,
}: {
  params: Promise<{ docId: string }>;
}) {
  const { docId } = await params;
  const user = await requireUser();
  if (!user) redirect("/login");

  const access = await getDocAccess(user.id, docId);
  if (!access.ok) notFound();

  const shares = await db
    .select({
      id: studyDocShares.id,
      role: studyDocShares.role,
      userId: users.id,
      email: users.email,
      name: users.name,
    })
    .from(studyDocShares)
    .innerJoin(users, eq(users.id, studyDocShares.sharedWithUserId))
    .where(eq(studyDocShares.docId, docId));

  const [owner] = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, access.doc.ownerId))
    .limit(1);

  return (
    <DocsEditor
      docId={access.doc.id}
      initialTitle={access.doc.title}
      initialContent={access.doc.content}
      canEdit={canEditDoc(access.role)}
      role={access.role}
      shareSlug={access.doc.shareSlug}
      sourceLessonId={access.doc.sourceLessonId}
      shares={shares.map((s) => ({
        id: s.id,
        role: s.role,
        userId: s.userId,
        email: s.email,
        name: s.name,
      }))}
      ownerName={
        user.name?.trim() ||
        user.email.split("@")[0] ||
        owner?.name ||
        "Tu"
      }
    />
  );
}
