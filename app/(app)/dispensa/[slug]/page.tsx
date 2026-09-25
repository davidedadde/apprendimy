import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  DISPENSA_CATEGORIES,
  getDispensaItem,
  DISPENSA_ITEMS,
} from "@/lib/dispensa";
import { DispensaDetailClient } from "./detail-client";

export function generateStaticParams() {
  return DISPENSA_ITEMS.map((i) => ({ slug: i.slug }));
}

export default async function DispensaDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = getDispensaItem(slug);
  if (!item) notFound();

  const category =
    DISPENSA_CATEGORIES.find((c) => c.id === item.category)?.label ||
    item.category;

  return (
    <div className="dispensa-detail app-enter">
      <Link href="/dispensa" className="course-back">
        <ArrowLeft size={16} />
        Torna alla dispensa
      </Link>
      <DispensaDetailClient item={item} categoryLabel={category} />
    </div>
  );
}
