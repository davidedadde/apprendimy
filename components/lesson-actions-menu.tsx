"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  CircleDashed,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CourseLinesIcon,
} from "@/components/course-actions-menu";
import { CoverImagePicker, CoverStudio } from "@/components/cover-studio";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, DialogSurface } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type MenuState =
  | { open: false }
  | { open: true; x: number; y: number };

export type LessonActionsLesson = {
  id: string;
  title: string;
  author: string | null;
  coverUrl: string | null;
  chapterId?: string | null;
  enrollmentId: string;
};

export type LessonChapterOption = {
  id: string;
  title: string;
};

export function LessonActionsMenu({
  lesson,
  chapters = [],
  completed,
  onUpdated,
  onCompletedChange,
  onDeleted,
  className,
}: {
  lesson: LessonActionsLesson;
  chapters?: LessonChapterOption[];
  completed: boolean;
  onUpdated: (next: {
    title: string;
    author: string | null;
    coverUrl: string | null;
    chapterId?: string | null;
  }) => void;
  onCompletedChange: (completed: boolean) => void;
  onDeleted?: () => void;
  className?: string;
}) {
  const router = useRouter();
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState<MenuState>({ open: false });
  const [mounted, setMounted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [title, setTitle] = useState(lesson.title);
  const [author, setAuthor] = useState(lesson.author || "");
  const [cover, setCover] = useState(lesson.coverUrl);
  const [chapterId, setChapterId] = useState(lesson.chapterId || "");
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!editOpen) return;
    setTitle(lesson.title);
    setAuthor(lesson.author || "");
    setCover(lesson.coverUrl);
    setChapterId(lesson.chapterId || "");
    setEditError(null);
  }, [editOpen, lesson.title, lesson.author, lesson.coverUrl, lesson.chapterId]);

  const close = useCallback(() => setMenu({ open: false }), []);

  useEffect(() => {
    if (!menu.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        triggerRef.current?.focus();
      }
      const buttons = [
        ...(menuRef.current?.querySelectorAll<HTMLButtonElement>(
          "[role=menuitem]"
        ) || []),
      ];
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        const index = buttons.indexOf(
          document.activeElement as HTMLButtonElement
        );
        const next =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? buttons.length - 1
              : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) %
                buttons.length;
        buttons[next]?.focus();
      }
      if (e.key === "Tab") close();
    };
    const onPointer = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t))
        return;
      close();
    };
    const onScroll = () => close();
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [menu.open, close]);

  useLayoutEffect(() => {
    if (!menu.open || !menuRef.current) return;
    const el = menuRef.current;
    const r = el.getBoundingClientRect();
    const pad = 10;
    let x = menu.x - r.width;
    let y = menu.y;
    if (x + r.width > window.innerWidth - pad) {
      x = window.innerWidth - r.width - pad;
    }
    if (x < pad) x = pad;
    if (y + r.height > window.innerHeight - pad) {
      y = Math.max(pad, menu.y - r.height - 8);
    }
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus({
      preventScroll: true,
    });
  }, [menu]);

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    const nextTitle = title.trim();
    if (!nextTitle) {
      setEditError("Il nome della lezione è obbligatorio.");
      return;
    }
    setBusy(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: nextTitle,
          author: author.trim() || null,
          coverUrl: cover,
          chapterId: chapterId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Salvataggio fallito");
      onUpdated({
        title: data.title,
        author: data.author,
        coverUrl: data.coverUrl,
        chapterId: data.chapterId ?? null,
      });
      setEditOpen(false);
      router.refresh();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Salvataggio fallito");
    } finally {
      setBusy(false);
    }
  }

  async function setCoverUrl(next: string) {
    setBusy(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverUrl: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Copertina non salvata");
      setCover(data.coverUrl);
      onUpdated({
        title: data.title,
        author: data.author,
        coverUrl: data.coverUrl,
      });
      router.refresh();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Copertina non salvata");
      throw err;
    } finally {
      setBusy(false);
    }
  }

  async function removeLesson() {
    if (busy) return;
    setDeleteError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/lessons/${lesson.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Eliminazione fallita");
      setConfirmOpen(false);
      onDeleted?.();
      router.push(`/study/${data.enrollmentId || lesson.enrollmentId}`);
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Eliminazione fallita"
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleCompleted() {
    close();
    const next = !completed;
    setBusy(true);
    try {
      const res = await fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: lesson.id,
          completed: next,
          video_percent: next ? 100 : undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Aggiornamento fallito");
      }
      onCompletedChange(next);
      router.refresh();
    } catch {
      /* keep UI state */
    } finally {
      setBusy(false);
    }
  }

  const items = [
    {
      id: "edit",
      label: "Modifica",
      icon: Pencil,
      danger: false,
      onClick: () => {
        close();
        setEditOpen(true);
      },
    },
    {
      id: "delete",
      label: "Elimina",
      icon: Trash2,
      danger: true,
      onClick: () => {
        close();
        setDeleteError(null);
        setConfirmOpen(true);
      },
    },
    {
      id: "complete",
      label: completed ? "Segna come non completata" : "Segna come completata",
      icon: completed ? CircleDashed : CheckCircle2,
      danger: false,
      onClick: () => void toggleCompleted(),
    },
  ] as const;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={busy}
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-controls={menu.open ? menuId : undefined}
        aria-label="Azioni lezione"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          const btn = e.currentTarget.getBoundingClientRect();
          if (menu.open) close();
          else setMenu({ open: true, x: btn.right, y: btn.bottom + 6 });
        }}
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full text-white/90 transition",
          "bg-black/45 backdrop-blur-md ring-1 ring-white/12",
          "hover:bg-black/65 hover:text-white",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30",
          menu.open && "bg-black/70 text-white",
          className
        )}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <CourseLinesIcon />
      </button>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {menu.open && (
              <motion.div
                ref={menuRef}
                id={menuId}
                role="menu"
                aria-label="Azioni lezione"
                initial={{ opacity: 0, scale: 0.94, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -2 }}
                transition={{ type: "spring", stiffness: 520, damping: 34 }}
                style={{
                  position: "fixed",
                  left: menu.x,
                  top: menu.y,
                  zIndex: 80,
                }}
                className="min-w-[13.5rem] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#141414]/95 p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl"
                onClick={(e) => e.stopPropagation()}
              >
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      disabled={busy}
                      onClick={item.onClick}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition",
                        item.danger
                          ? "text-red-300 hover:bg-red-500/10"
                          : "text-zinc-200 hover:bg-white/[0.06] hover:text-white"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                      {item.label}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      <DialogSurface
        open={editOpen}
        onClose={() => !busy && setEditOpen(false)}
        title="Modifica lezione"
        description="Copertina, nome e autore di questa lezione."
        busy={busy}
        className="course-management-dialog"
      >
        <form onSubmit={(e) => void saveDetails(e)} className="space-y-5">
          <div>
            <p className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Copertina
            </p>
            <div className="cover-edit-row">
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cover} alt="" className="cover-edit-preview" />
              ) : (
                <div className="cover-edit-preview cover-edit-preview--empty">
                  Nessuna copertina
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEditOpen(false);
                  setPickerOpen(true);
                }}
                className="cover-edit-add"
                aria-label="Cerca o carica un’immagine"
                title="Cerca o carica un’immagine"
              >
                <Plus className="h-6 w-6" />
              </button>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Nome
            </span>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              required
              autoFocus
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              Autore
            </span>
            <Input
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              maxLength={80}
              placeholder="Opzionale"
            />
          </label>

          {chapters.length > 0 && (
            <label className="block space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                Capitolo
              </span>
              <select
                className="flex h-10 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 text-sm text-zinc-200"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
              >
                <option value="">Senza capitolo</option>
                {chapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
          )}

          {editError && (
            <p className="text-[12px] text-red-300" role="alert">
              {editError}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => setEditOpen(false)}
            >
              Chiudi
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setEditOpen(false);
                setStudioOpen(true);
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Crea copertina
            </Button>
            <Button type="submit" disabled={busy || !title.trim()}>
              Salva
            </Button>
          </div>
        </form>
      </DialogSurface>

      <CoverStudio
        open={studioOpen}
        onClose={() => {
          setStudioOpen(false);
          setEditOpen(true);
        }}
        initialTitle={title || lesson.title}
        onSave={async (dataUrl) => {
          await setCoverUrl(dataUrl);
          setStudioOpen(false);
          setEditOpen(true);
        }}
      />

      <CoverImagePicker
        open={pickerOpen}
        onClose={() => {
          setPickerOpen(false);
          setEditOpen(true);
        }}
        onPick={async (imageUrl) => {
          await setCoverUrl(imageUrl);
          setPickerOpen(false);
          setEditOpen(true);
        }}
      />

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void removeLesson()}
        title="Eliminare questa lezione?"
        description={`La lezione “${lesson.title}” verrà rimossa dal percorso. Non potrai annullare questa operazione.`}
        busy={busy}
        error={deleteError}
      />
    </>
  );
}
