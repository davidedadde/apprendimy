import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { studyDocShares, studyDocs } from "@/lib/db/schema";

/** Accept a share-slug invite: grant view access if needed, return doc id. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [doc] = await db
    .select({
      id: studyDocs.id,
      ownerId: studyDocs.ownerId,
    })
    .from(studyDocs)
    .where(eq(studyDocs.shareSlug, slug))
    .limit(1);

  if (!doc) {
    return NextResponse.json({ error: "Link non valido" }, { status: 404 });
  }

  if (doc.ownerId === user.id) {
    return NextResponse.json({ docId: doc.id, role: "owner" });
  }

  const [share] = await db
    .select({ id: studyDocShares.id, role: studyDocShares.role })
    .from(studyDocShares)
    .where(
      and(
        eq(studyDocShares.docId, doc.id),
        eq(studyDocShares.sharedWithUserId, user.id)
      )
    )
    .limit(1);

  if (share) {
    return NextResponse.json({
      docId: doc.id,
      role: share.role === "view" ? "view" : "edit",
    });
  }

  await db.insert(studyDocShares).values({
    docId: doc.id,
    sharedWithUserId: user.id,
    role: "view",
  });

  return NextResponse.json({ docId: doc.id, role: "view" }, { status: 201 });
}
