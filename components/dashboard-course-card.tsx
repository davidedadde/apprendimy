"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { CourseActionsSurface } from "@/components/course-actions-menu";

export function DashboardCourseCard({
  id,
  title,
  coverUrl,
}: {
  id: string;
  title: string;
  summary: string | null;
  coverUrl: string | null;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const hue = [90, 35, 190, 15, 210][[...title].reduce((n, c) => n + c.charCodeAt(0), 0) % 5];
  return (
    <CourseActionsSurface
      enrollmentId={id}
      title={title}
      className="h-full"
      triggerClassName="opacity-90 group-hover:opacity-100"
    >
      <Link
        href={`/study/${id}`}
        className="studio-course-card"
      >
        <div className="studio-course-cover">
          {coverUrl && !imageFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="studio-generated-cover" style={{ background: `linear-gradient(135deg, hsl(${hue} 25% 28%), hsl(${hue} 30% 12%))` }}><span>APPRENDIMY / STUDIO</span><strong>{title}</strong><i /></div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60" />
        </div>
        <div className="studio-course-caption">
          <p className="line-clamp-2 text-[15px] font-bold leading-snug tracking-tight text-white">
            {title}
          </p>
          <span className="studio-course-open">Apri percorso <ArrowUpRight size={15} /></span>
        </div>
      </Link>
    </CourseActionsSurface>
  );
}
