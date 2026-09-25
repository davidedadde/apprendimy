import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalArticle, LegalShell } from "@/components/legal/legal-shell";
import {
  getLegalPage,
  LEGAL_SLUGS,
  type LegalSlug,
} from "@/lib/legal/pages";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return LEGAL_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = getLegalPage(slug);
  if (!page) return { title: "Pagina non trovata" };
  return {
    title: page.title,
    description: page.description,
    openGraph: {
      title: `${page.title} · Apprendimy`,
      description: page.description,
    },
  };
}

export default async function LegalPageRoute({ params }: Props) {
  const { slug } = await params;
  const page = getLegalPage(slug);
  if (!page) notFound();

  return (
    <LegalShell page={page}>
      <LegalArticle page={page} />
    </LegalShell>
  );
}

export type { LegalSlug };
