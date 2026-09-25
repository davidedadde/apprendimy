"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Link2, Pencil, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type CourseManagePanelKind = "edit" | "share" | "add";

export function openCourseManage(
  enrollmentId: string,
  panel: CourseManagePanelKind
) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("apprendimy:manage-course", {
      detail: { enrollmentId, panel },
    })
  );
}

/** Instagram-style two lines (long + short). */
export function CourseLinesIcon({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex w-[15px] flex-col items-start justify-center gap-[5px]",
        className
      )}
      aria-hidden
    >
      <span className="h-[1.75px] w-full rounded-full bg-current" />
      <span className="h-[1.75px] w-[58%] rounded-full bg-current" />
    </span>
  );
}

type MenuState =
  | { open: false }
  | { open: true; x: number; y: number; mode: "dropdown" | "context" };

/**
 * Course card/hero chrome: IG lines trigger + right-click context menu
 * with Modificare / Condividere / Eliminare.
 */
export function CourseActionsSurface({
  enrollmentId,
  title,
  children,
  className,
  hideTrigger = false,
  triggerClassName,
  triggerPosition = "overlay",
  enabled = true,
}: {
  enrollmentId: string;
  title?: string;
  children?: ReactNode;
  className?: string;
  hideTrigger?: boolean;
  triggerClassName?: string;
  /** overlay = absolute top-right over children; inline = in normal flow */
  triggerPosition?: "overlay" | "inline";
  /** Owner-only: when false, no menu / right-click */
  enabled?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState<MenuState>({ open: false });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const close = useCallback(() => setMenu({ open: false }), []);

  const openAt = useCallback(
    (x: number, y: number, mode: "dropdown" | "context") => {
      setMenu({ open: true, x, y, mode });
    },
    []
  );

  useEffect(() => {
    if (!menu.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { close(); triggerRef.current?.focus(); }
      const buttons = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") || [])];
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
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
    let x = menu.x;
    let y = menu.y;
    if (menu.mode === "dropdown") x = menu.x - r.width;
    if (x + r.width > window.innerWidth - pad) {
      x = window.innerWidth - r.width - pad;
    }
    if (x < pad) x = pad;
    if (y + r.height > window.innerHeight - pad) {
      y = Math.max(pad, menu.y - r.height - 8);
    }
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus({ preventScroll: true });
  }, [menu]);

  function goManage(panel: CourseManagePanelKind) {
    close();
    if (pathname === `/study/${enrollmentId}`) {
      openCourseManage(enrollmentId, panel);
      return;
    }
    router.push(`/study/${enrollmentId}?manage=${panel}`);
  }

  async function removeCourse() {
    if (busy) return;
    setDeleteError(null);
    close();
    setBusy(true);
    try {
      const res = await fetch(`/api/courses/${enrollmentId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Eliminazione fallita");
      setConfirmOpen(false);
      if (pathname === `/study/${enrollmentId}`) {
        router.push("/dashboard");
        router.refresh();
      } else {
        router.refresh();
      }
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Eliminazione fallita");
    } finally {
      setBusy(false);
    }
  }

  const items = [
    {
      id: "edit",
      label: "Modifica",
      icon: Pencil,
      onClick: () => goManage("edit"),
      danger: false,
    },
    {
      id: "share",
      label: "Condividi",
      icon: Link2,
      onClick: () => goManage("share"),
      danger: false,
    },
    {
      id: "delete",
      label: "Elimina",
      icon: Trash2,
      onClick: () => { close(); setDeleteError(null); setConfirmOpen(true); },
      danger: true,
    },
  ] as const;

  const trigger = enabled && !hideTrigger ? (
    <button
      ref={triggerRef}
      type="button"
      disabled={busy}
      aria-haspopup="menu"
      aria-expanded={menu.open}
      aria-controls={menu.open ? menuId : undefined}
      aria-label="Impostazioni corso"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const btn = e.currentTarget.getBoundingClientRect();
        if (menu.open) close();
        else openAt(btn.right, btn.bottom + 6, "dropdown");
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        "flex h-10 w-10 items-center justify-center rounded-full text-white/90 transition",
        "bg-black/40 backdrop-blur-md ring-1 ring-white/10",
        "hover:bg-black/60 hover:text-white",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30",
        menu.open && "bg-black/65 text-white",
        triggerClassName
      )}
    >
      <CourseLinesIcon />
    </button>
  ) : null;

  const portal =
    enabled &&
    mounted &&
    createPortal(
      <AnimatePresence>
        {menu.open && (
          <motion.div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label="Azioni corso"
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
            className="min-w-[11.5rem] overflow-hidden rounded-2xl border border-white/[0.1] bg-[#141414]/95 p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl"
            onClick={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.preventDefault()}
          >
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    item.onClick();
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition",
                    item.danger
                      ? "text-red-300 hover:bg-red-500/10"
                      : "text-zinc-100 hover:bg-white/[0.06]"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5 shrink-0",
                      item.danger ? "text-red-300/80" : "text-zinc-500"
                    )}
                    strokeWidth={2}
                  />
                  {item.label}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>,
      document.body
    );

  return (
    <div
      className={cn(
        "relative",
        triggerPosition === "inline" && "inline-flex items-center",
        className
      )}
      onContextMenu={
        enabled
          ? (e) => {
              e.preventDefault();
              e.stopPropagation();
              openAt(e.clientX, e.clientY, "context");
            }
          : undefined
      }
    >
      {children}
      {trigger &&
        (triggerPosition === "overlay" ? (
          <div className="absolute right-2.5 top-2.5 z-20">{trigger}</div>
        ) : (
          trigger
        ))}
      {portal}
      <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={() => void removeCourse()} title="Eliminare il percorso?" description={`Il percorso ${title ? `“${title}”` : "selezionato"} e le sue lezioni verranno eliminati. Non potrai annullare questa operazione.`} busy={busy} error={deleteError} />
    </div>
  );
}
