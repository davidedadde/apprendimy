export type DispensaKind =
  | "libro"
  | "pagine"
  | "dispensa"
  | "manuale"
  | "schede";

export type DispensaCategoryId =
  | "patente"
  | "superiori"
  | "universita"
  | "lingue"
  | "stem"
  | "concorsi"
  | "informatica";

export type DispensaItem = {
  slug: string;
  title: string;
  summary: string;
  category: DispensaCategoryId;
  kind: DispensaKind;
  subject: string;
  pages: number;
  level: string;
  tags: string[];
  /** Official source page (university / OER). Never invent. */
  sourceUrl: string;
  sourceOrg: string;
  license: string;
  /** Direct PDF when publicly reachable; otherwise open sourceUrl. */
  pdfUrl?: string | null;
  /** Short study note / attribution only — not a fake textbook body. */
  content: string;
};

export type DispensaCategory = {
  id: DispensaCategoryId;
  label: string;
  hint: string;
};

export const DISPENSA_KIND_LABEL: Record<DispensaKind, string> = {
  libro: "Libro PDF",
  pagine: "Pagine libro",
  dispensa: "Dispensa",
  manuale: "Manuale",
  schede: "Schede",
};
