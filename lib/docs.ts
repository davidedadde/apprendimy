import { and, eq } from "drizzle-orm";
import type { JSONContent } from "@tiptap/core";
import { generateHTML, generateJSON } from "@tiptap/html";
import { StudyCallout } from "@/components/docs/extensions/study-callout";
import { LessonEmbed } from "@/components/docs/extensions/lesson-embed";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import { db } from "@/lib/db";
import {
  studyDocShares,
  studyDocs,
  type StudyDocContent,
} from "@/lib/db/schema";
import { htmlToPreview } from "@/lib/notes";
import { makeShareSlug } from "@/lib/media";

export const EMPTY_DOC: StudyDocContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

const convertExtensions = [
  StarterKit.configure({ link: false, underline: false }),
  StudyCallout,
  LessonEmbed,
  Underline,
  Link.configure({ openOnClick: false }),
];

export function tipTapToPlainPreview(
  content: StudyDocContent | JSONContent | null | undefined,
  max = 180
): string {
  try {
    const html = generateHTML(
      (content as JSONContent) || EMPTY_DOC,
      convertExtensions
    );
    return htmlToPreview(html, max);
  } catch {
    return "";
  }
}

export function htmlToTipTap(html: string): StudyDocContent {
  const trimmed = (html || "").trim();
  if (!trimmed) return { ...EMPTY_DOC };
  try {
    const json = generateJSON(trimmed, convertExtensions) as StudyDocContent;
    if (json?.type === "doc") return json;
  } catch {
    /* fall through */
  }
  return {
    type: "doc",
    content: [
      {
        type: "paragraph",
        content: [{ type: "text", text: htmlToPreview(trimmed, 50_000) }],
      },
    ],
  };
}

export function tipTapToHtml(
  content: StudyDocContent | JSONContent | null | undefined
): string {
  try {
    return generateHTML(
      (content as JSONContent) || EMPTY_DOC,
      convertExtensions
    );
  } catch {
    return "<p></p>";
  }
}

export function newDocShareSlug(title: string) {
  return makeShareSlug(title || "doc");
}

export type DocAccess =
  | {
      ok: true;
      role: "owner" | "edit" | "view";
      doc: typeof studyDocs.$inferSelect;
    }
  | { ok: false };

export async function getDocAccess(
  userId: string,
  docId: string
): Promise<DocAccess> {
  const [doc] = await db
    .select()
    .from(studyDocs)
    .where(eq(studyDocs.id, docId))
    .limit(1);
  if (!doc) return { ok: false };
  if (doc.ownerId === userId) return { ok: true, role: "owner", doc };

  const [share] = await db
    .select()
    .from(studyDocShares)
    .where(
      and(
        eq(studyDocShares.docId, docId),
        eq(studyDocShares.sharedWithUserId, userId)
      )
    )
    .limit(1);

  if (!share) return { ok: false };
  const role = share.role === "view" ? "view" : "edit";
  return { ok: true, role, doc };
}

export function canEditDoc(role: "owner" | "edit" | "view") {
  return role === "owner" || role === "edit";
}
