"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Search,
  Archive,
  Check,
  Code2,
  FileAudio,
  FileImage,
  FileSpreadsheet,
  FileText,
  GripVertical,
  HelpCircle,
  Link2,
  Pencil,
  Plus,
  Presentation,
  Play,
  Trash2,
} from "lucide-react";
import { LessonActionsMenu } from "@/components/lesson-actions-menu";
import {
  PaletteLessonThumb,
  SmartLessonThumb,
} from "@/components/lesson-smart-thumb";
import {
  detectFileKind,
  fileExtLabel,
  type FileKind,
} from "@/lib/lesson-thumb";
import {
  contrastInk,
  DEFAULT_COURSE_COLOR,
  normalizeCourseColor,
} from "@/lib/course-colors";
import { guessAuthor } from "@/lib/titles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const DND_MIME = "application/x-apprendimy-lesson";

export type SyllabusChapter = {
  id: string;
  title: string;
  sortOrder: number;
};

type LessonItem = {
  id: string;
  title: string;
  author: string | null;
  type: string;
  youtubeId: string | null;
  sourceUrl: string | null;
  coverUrl?: string | null;
  chapterId?: string | null;
  durationSeconds: number | null;
};

function FileGlyph({ kind }: { kind: FileKind }) {
  const cls = "h-6 w-6 text-white/85";
  switch (kind) {
    case "pdf":
    case "doc":
      return <FileText className={cls} strokeWidth={1.5} />;
    case "sheet":
      return <FileSpreadsheet className={cls} strokeWidth={1.5} />;
    case "slide":
      return <Presentation className={cls} strokeWidth={1.5} />;
    case "audio":
      return <FileAudio className={cls} strokeWidth={1.5} />;
    case "image":
      return <FileImage className={cls} strokeWidth={1.5} />;
    case "archive":
      return <Archive className={cls} strokeWidth={1.5} />;
    case "code":
      return <Code2 className={cls} strokeWidth={1.5} />;
    case "quiz":
      return <HelpCircle className={cls} strokeWidth={1.5} />;
    case "link":
      return <Link2 className={cls} strokeWidth={1.5} />;
    default:
      return <FileText className={cls} strokeWidth={1.5} />;
  }
}

function ThumbFace({
  lesson,
  index,
  kind,
  accentColor,
}: {
  lesson: LessonItem;
  index: number;
  kind: FileKind;
  accentColor: string;
}) {
  if (
    kind === "video" &&
    (lesson.youtubeId || lesson.sourceUrl || lesson.coverUrl)
  ) {
    return (
      <SmartLessonThumb
        title={lesson.title}
        youtubeId={lesson.youtubeId}
        sourceUrl={lesson.sourceUrl}
        coverUrl={lesson.coverUrl}
        accentColor={accentColor}
        index={index}
      />
    );
  }

  if (kind !== "video" && kind !== "unknown") {
    return (
      <div className="absolute inset-0">
        <PaletteLessonThumb
          title={lesson.title}
          accentColor={accentColor}
          index={index}
          badge={fileExtLabel(kind, lesson.sourceUrl)}
        />
        <div className="absolute left-3 top-10 z-[2] flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15 backdrop-blur-sm">
          <FileGlyph kind={kind} />
        </div>
      </div>
    );
  }

  return (
    <PaletteLessonThumb
      title={lesson.title}
      accentColor={accentColor}
      index={index}
    />
  );
}

export function SyllabusGrid({
  lessons: initialLessons,
  chapters: initialChapters = [],
  progressMap: initialProgress,
  enrollmentId,
  isOwner,
  accentColor,
}: {
  lessons: LessonItem[];
  chapters?: SyllabusChapter[];
  progressMap: Record<string, { completed: boolean; videoPercent: number }>;
  enrollmentId: string;
  isOwner: boolean;
  isCustom: boolean;
  accentColor?: string | null;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [lessons, setLessons] = useState(initialLessons);
  const [chapters, setChapters] = useState(initialChapters);
  const [progressMap, setProgressMap] = useState(initialProgress);
  const [newChapterTitle, setNewChapterTitle] = useState("");
  const [addingChapter, setAddingChapter] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [chapterBusy, setChapterBusy] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null | undefined>(
    undefined
  );
  const [moveError, setMoveError] = useState<string | null>(null);
  const skipClickRef = useRef(false);
  const dragDepthRef = useRef<Record<string, number>>({});
  const draggingIdRef = useRef<string | null>(null);
  useEffect(() => {
    setLessons(initialLessons);
  }, [initialLessons]);

  useEffect(() => {
    setChapters(initialChapters);
  }, [initialChapters]);

  useEffect(() => {
    setProgressMap(initialProgress);
  }, [initialProgress]);

  const visible = lessons.filter(
    (l) =>
      l.title.toLocaleLowerCase("it").includes(query.toLocaleLowerCase("it")) &&
      (filter === "all" ||
        (filter === "done"
          ? progressMap[l.id]?.completed
          : !progressMap[l.id]?.completed))
  );
  const accent = normalizeCourseColor(accentColor || DEFAULT_COURSE_COLOR);
  const ink = contrastInk(accent);
  const nextId =
    lessons.find((l) => !progressMap[l.id]?.completed)?.id || lessons[0]?.id;

  const sections = useMemo(() => {
    const byChapter = new Map<string | null, LessonItem[]>();
    for (const ch of chapters) byChapter.set(ch.id, []);
    byChapter.set(null, []);
    for (const lesson of visible) {
      const key =
        lesson.chapterId && byChapter.has(lesson.chapterId)
          ? lesson.chapterId
          : null;
      byChapter.get(key)!.push(lesson);
    }
    const ordered: { chapter: SyllabusChapter | null; lessons: LessonItem[] }[] =
      chapters.map((ch) => ({
        chapter: ch,
        lessons: byChapter.get(ch.id) || [],
      }));
    const uncategorized = byChapter.get(null) || [];
    // Owners always see "Altre lezioni" when chapters exist (drop target to remove).
    if (uncategorized.length || !chapters.length || isOwner) {
      ordered.push({ chapter: null, lessons: uncategorized });
    }
    return ordered.filter(
      (s) =>
        s.lessons.length > 0 ||
        (isOwner && chapters.length > 0)
    );
  }, [visible, chapters, isOwner]);

  const moveLessonToChapter = useCallback(
    async (lessonId: string, nextChapterId: string | null) => {
      const current = lessons.find((l) => l.id === lessonId);
      if (!current) return;
      const from = current.chapterId || null;
      const to = nextChapterId || null;
      if (from === to) return;

      setMoveError(null);
      setLessons((prev) =>
        prev.map((l) =>
          l.id === lessonId ? { ...l, chapterId: to } : l
        )
      );

      try {
        const res = await fetch(`/api/lessons/${lessonId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chapterId: to }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Spostamento fallito");
        setLessons((prev) =>
          prev.map((l) =>
            l.id === lessonId
              ? { ...l, chapterId: data.chapterId ?? null }
              : l
          )
        );
      } catch (err) {
        setLessons((prev) =>
          prev.map((l) =>
            l.id === lessonId ? { ...l, chapterId: from } : l
          )
        );
        setMoveError(
          err instanceof Error ? err.message : "Spostamento fallito"
        );
      }
    },
    [lessons]
  );

  function dropKey(chapterId: string | null) {
    return chapterId || "__none__";
  }

  function onSectionDragEnter(chapterId: string | null) {
    if (!draggingIdRef.current) return;
    const key = dropKey(chapterId);
    dragDepthRef.current[key] = (dragDepthRef.current[key] || 0) + 1;
    setDropTarget(chapterId);
  }

  function onSectionDragLeave(chapterId: string | null) {
    const key = dropKey(chapterId);
    dragDepthRef.current[key] = Math.max(
      0,
      (dragDepthRef.current[key] || 0) - 1
    );
    if (dragDepthRef.current[key] <= 0) {
      setDropTarget((prev) => (prev === chapterId ? undefined : prev));
    }
  }

  async function createChapter(e: React.FormEvent) {
    e.preventDefault();
    const title = newChapterTitle.trim();
    if (!title || chapterBusy) return;
    setChapterBusy(true);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}/chapters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setChapters((prev) => [...prev, data.chapter]);
      setNewChapterTitle("");
      setAddingChapter(false);
    } catch {
      /* ignore */
    } finally {
      setChapterBusy(false);
    }
  }

  async function saveRename(chapterId: string) {
    const title = renameValue.trim();
    if (!title) {
      setRenamingId(null);
      return;
    }
    setChapterBusy(true);
    try {
      const res = await fetch(
        `/api/courses/${enrollmentId}/chapters/${chapterId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setChapters((prev) =>
        prev.map((c) => (c.id === chapterId ? { ...c, title: data.chapter.title } : c))
      );
      setRenamingId(null);
    } catch {
      /* ignore */
    } finally {
      setChapterBusy(false);
    }
  }

  async function deleteChapter(chapterId: string) {
    if (
      !window.confirm(
        "Eliminare questo capitolo? Le lezioni restano nel corso, senza capitolo."
      )
    ) {
      return;
    }
    setChapterBusy(true);
    try {
      const res = await fetch(
        `/api/courses/${enrollmentId}/chapters/${chapterId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("delete failed");
      setChapters((prev) => prev.filter((c) => c.id !== chapterId));
      setLessons((prev) =>
        prev.map((l) =>
          l.chapterId === chapterId ? { ...l, chapterId: null } : l
        )
      );
    } catch {
      /* ignore */
    } finally {
      setChapterBusy(false);
    }
  }

  function renderLessonCard(lesson: LessonItem, index: number) {
    const prog = progressMap[lesson.id];
    const pct = prog ? Math.round(prog.videoPercent || 0) : 0;
    const done = Boolean(prog?.completed);
    const author = guessAuthor({
      title: lesson.title,
      type: lesson.type,
      author: lesson.author,
      youtube_id: lesson.youtubeId,
      source_url: lesson.sourceUrl,
    });
    const kind = detectFileKind(lesson);
    const href =
      lesson.type === "quiz"
        ? `/practice/${lesson.id}`
        : lesson.type === "doc" &&
            !/\.(mp4|webm|m3u8)$/i.test(lesson.sourceUrl || "") &&
            !lesson.youtubeId
          ? lesson.sourceUrl || "#"
          : `/watch/${lesson.id}`;
    const external =
      lesson.type === "doc" &&
      !!lesson.sourceUrl &&
      kind !== "video" &&
      !lesson.youtubeId;
    const isNext = lesson.id === nextId && !done;
    const canDrag = isOwner && chapters.length > 0;
    const isDragging = draggingId === lesson.id;

    const card = (
      <div
        className={cn(
          "lesson-card group",
          isDragging && "opacity-40 ring-2 ring-accent/40"
        )}
      >
        <div className="relative aspect-[16/10] overflow-hidden">
          <ThumbFace
            lesson={lesson}
            index={index}
            kind={kind}
            accentColor={accent}
          />
          {(pct > 0 || done) && (
            <div className="absolute inset-x-0 bottom-0 z-[2] h-1 bg-black/40">
              <div
                className="h-full transition-all"
                style={{
                  width: `${done ? 100 : Math.min(pct, 100)}%`,
                  background: done ? accent : "#fff",
                }}
              />
            </div>
          )}
          <div className="absolute left-3 top-3 z-[2] flex items-center gap-1.5">
            {done ? (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                style={{ background: accent, color: ink }}
              >
                <Check className="h-3 w-3" strokeWidth={2.5} />
                Fatto
              </span>
            ) : isNext ? (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-black">
                Da qui
              </span>
            ) : pct > 0 ? (
              <span className="rounded-full bg-black/55 px-2 py-0.5 font-mono text-[10px] text-white backdrop-blur-sm">
                {pct}%
              </span>
            ) : null}
          </div>
          {kind === "video" && !done && (
            <div className="absolute bottom-3 right-3 z-[2] flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-black shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-sm transition group-hover:scale-105">
              <Play className="h-3.5 w-3.5 fill-current pl-0.5" />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col px-3.5 pb-3 pt-2.5">
          <p className="truncate text-[12px] text-zinc-500">
            {author}
            <span className="text-zinc-700"> · </span>
            {fileExtLabel(kind, lesson.sourceUrl)}
          </p>
        </div>
      </div>
    );

    const openLesson = (e: React.MouseEvent) => {
      if (skipClickRef.current) {
        e.preventDefault();
        e.stopPropagation();
        skipClickRef.current = false;
      }
    };

    return (
      <li
        key={lesson.id}
        className={cn(
          "group/card relative",
          canDrag && "cursor-grab active:cursor-grabbing"
        )}
        draggable={canDrag}
        onDragStart={(e) => {
          if (!canDrag) return;
          e.dataTransfer.setData(DND_MIME, lesson.id);
          e.dataTransfer.setData("text/plain", lesson.id);
          e.dataTransfer.effectAllowed = "move";
          draggingIdRef.current = lesson.id;
          setDraggingId(lesson.id);
          setMoveError(null);
          dragDepthRef.current = {};
          skipClickRef.current = true;
        }}
        onDragEnd={() => {
          draggingIdRef.current = null;
          setDraggingId(null);
          setDropTarget(undefined);
          dragDepthRef.current = {};
          window.setTimeout(() => {
            skipClickRef.current = false;
          }, 50);
        }}
      >
        {canDrag && (
          <span
            className="pointer-events-none absolute left-2.5 top-2.5 z-[4] flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white/80 opacity-0 backdrop-blur-sm transition group-hover/card:opacity-100"
            aria-hidden
          >
            <GripVertical className="h-3.5 w-3.5" />
          </span>
        )}
        {external ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="block h-full"
            aria-label={lesson.title}
            onClick={openLesson}
            draggable={false}
          >
            {card}
          </a>
        ) : (
          <Link
            href={href}
            className="block h-full"
            aria-label={lesson.title}
            onClick={openLesson}
            draggable={false}
          >
            {card}
          </Link>
        )}
        {isOwner && (
          <div
            className="absolute right-2.5 top-2.5 z-[4]"
            onMouseDown={(e) => e.stopPropagation()}
            onDragStart={(e) => e.preventDefault()}
          >
            <LessonActionsMenu
              lesson={{
                id: lesson.id,
                title: lesson.title,
                author: lesson.author,
                coverUrl: lesson.coverUrl || null,
                chapterId: lesson.chapterId || null,
                enrollmentId,
              }}
              chapters={chapters}
              completed={done}
              onUpdated={(next) => {
                setLessons((prev) =>
                  prev.map((l) =>
                    l.id === lesson.id
                      ? {
                          ...l,
                          title: next.title,
                          author: next.author,
                          coverUrl: next.coverUrl,
                          chapterId:
                            next.chapterId !== undefined
                              ? next.chapterId
                              : l.chapterId,
                        }
                      : l
                  )
                );
              }}
              onCompletedChange={(completed) => {
                setProgressMap((prev) => ({
                  ...prev,
                  [lesson.id]: {
                    completed,
                    videoPercent: completed
                      ? 100
                      : prev[lesson.id]?.videoPercent || 0,
                  },
                }));
              }}
              onDeleted={() => {
                setLessons((prev) => prev.filter((l) => l.id !== lesson.id));
              }}
            />
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="lesson-library">
      <div className="lesson-toolbar">
        {lessons.length > 0 ? (
          <div className="app-segmented" aria-label="Filtra lezioni">
            {(
              [
                ["all", "Tutte"],
                ["todo", "Da seguire"],
                ["done", "Completate"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div />
        )}
        <div className="flex flex-wrap items-center gap-2">
          {lessons.length > 0 && (
            <label className="studio-search">
              <Search size={15} />
              <input
                aria-label="Cerca una lezione"
                placeholder="Cerca una lezione"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          )}
          {isOwner && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={chapterBusy}
              onClick={() => setAddingChapter((v) => !v)}
            >
              <Plus className="h-3.5 w-3.5" />
              Capitolo
            </Button>
          )}
        </div>
      </div>

      {addingChapter && isOwner && (
        <form
          onSubmit={(e) => void createChapter(e)}
          className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3"
        >
          <Input
            value={newChapterTitle}
            onChange={(e) => setNewChapterTitle(e.target.value)}
            placeholder="Nome del capitolo (es. Fondamenti)"
            className="h-10 min-w-[14rem] flex-1"
            autoFocus
            maxLength={120}
          />
          <Button type="submit" size="sm" disabled={chapterBusy || !newChapterTitle.trim()}>
            Crea
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setAddingChapter(false);
              setNewChapterTitle("");
            }}
          >
            Annulla
          </Button>
        </form>
      )}

      {!visible.length && !chapters.length && (
        <div className="app-empty">
          <p>
            {lessons.length
              ? "Nessuna lezione con questi filtri."
              : "Aggiungi un video o un materiale dalle opzioni del corso per iniziare."}
          </p>
          {lessons.length > 0 && (
            <button
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Mostra tutte le lezioni
            </button>
          )}
        </div>
      )}

      {moveError && (
        <p className="mb-4 text-sm text-red-300" role="alert">
          {moveError}
        </p>
      )}

      {isOwner && chapters.length > 0 && lessons.length > 0 && (
        <p className="mb-5 text-[12px] text-zinc-600">
          Trascina una lezione su un capitolo per inserirla, oppure su «Altre
          lezioni» per rimuoverla.
        </p>
      )}

      <div className="space-y-10">
        {sections.map((section) => {
          const chapter = section.chapter;
          const chapterId = chapter?.id ?? null;
          const isDropActive =
            draggingId != null && dropTarget === chapterId;
          const allowDrop = isOwner && chapters.length > 0;

          return (
            <section
              key={chapter?.id || "uncategorized"}
              className={cn(
                "rounded-2xl transition",
                allowDrop && draggingId && "ring-1 ring-transparent",
                isDropActive &&
                  "bg-accent/[0.06] ring-2 ring-accent/50 ring-offset-2 ring-offset-[#0b0d0a]"
              )}
              onDragEnter={(e) => {
                if (!allowDrop || !draggingIdRef.current) return;
                e.preventDefault();
                onSectionDragEnter(chapterId);
              }}
              onDragOver={(e) => {
                if (!allowDrop || !draggingIdRef.current) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dropTarget !== chapterId) setDropTarget(chapterId);
              }}
              onDragLeave={() => {
                if (!draggingIdRef.current) return;
                onSectionDragLeave(chapterId);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (!allowDrop) return;
                const lessonId =
                  e.dataTransfer.getData(DND_MIME) ||
                  e.dataTransfer.getData("text/plain") ||
                  draggingIdRef.current ||
                  "";
                draggingIdRef.current = null;
                setDraggingId(null);
                setDropTarget(undefined);
                dragDepthRef.current = {};
                if (!lessonId) return;
                void moveLessonToChapter(lessonId, chapterId);
              }}
            >
              {chapter ? (
                <header className="mb-4 flex flex-wrap items-center gap-2 px-1 pt-1">
                  {renamingId === chapter.id ? (
                    <form
                      className="flex flex-1 flex-wrap gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        void saveRename(chapter.id);
                      }}
                    >
                      <Input
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        className="h-9 max-w-md"
                        autoFocus
                        maxLength={120}
                      />
                      <Button type="submit" size="sm" disabled={chapterBusy}>
                        Salva
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setRenamingId(null)}
                      >
                        Annulla
                      </Button>
                    </form>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-600">
                          Capitolo
                        </p>
                        <h3 className="truncate text-[17px] font-semibold tracking-tight text-white">
                          {chapter.title}
                        </h3>
                      </div>
                      <span className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] tabular-nums text-zinc-500">
                        {section.lessons.length}
                      </span>
                      {isOwner && (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            className="app-icon-button"
                            aria-label="Rinomina capitolo"
                            disabled={chapterBusy}
                            onClick={() => {
                              setRenamingId(chapter.id);
                              setRenameValue(chapter.title);
                            }}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="app-icon-button"
                            aria-label="Elimina capitolo"
                            disabled={chapterBusy}
                            onClick={() => void deleteChapter(chapter.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </header>
              ) : chapters.length > 0 ? (
                <header className="mb-4 px-1 pt-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-600">
                    Senza capitolo
                  </p>
                  <h3 className="text-[17px] font-semibold tracking-tight text-zinc-300">
                    Altre lezioni
                  </h3>
                </header>
              ) : null}

              {section.lessons.length ? (
                <ul className="lesson-grid p-1">
                  {section.lessons.map((lesson) =>
                    renderLessonCard(
                      lesson,
                      lessons.findIndex((l) => l.id === lesson.id)
                    )
                  )}
                </ul>
              ) : (
                <p
                  className={cn(
                    "rounded-2xl border border-dashed px-4 py-8 text-center text-[13px] transition",
                    isDropActive
                      ? "border-accent/50 bg-accent/10 text-accent"
                      : "border-white/[0.08] text-zinc-600"
                  )}
                >
                  {draggingId
                    ? chapter
                      ? "Rilascia qui per aggiungere al capitolo"
                      : "Rilascia qui per togliere dal capitolo"
                    : chapter
                      ? "Trascina qui una lezione per aggiungerla"
                      : "Trascina qui una lezione per toglierla dal capitolo"}
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
