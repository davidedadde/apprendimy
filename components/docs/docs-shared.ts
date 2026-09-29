import "./docs.css";

export type DocsListItem = {
  id: string;
  title: string;
  plainPreview: string | null;
  folderId: string | null;
  sourceLessonId: string | null;
  updatedAt: string | Date;
  createdAt: string | Date;
  ownerId: string;
  role: "owner" | "edit" | "view";
};

export type DocsFolder = {
  id: string;
  name: string;
  parentId: string | null;
};

export function formatDocsDate(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("it-IT", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
