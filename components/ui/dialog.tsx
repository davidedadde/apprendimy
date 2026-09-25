"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Loader2, X } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** Shared modal behavior: portal, focus trap, Escape, scroll lock and focus return. */
export function DialogSurface({
  open, onClose, title, description, children, footer, className,
  busy = false, hideHeader = false, initialFocus,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  busy?: boolean;
  hideHeader?: boolean;
  initialFocus?: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next, details) => {
      if (!next && busy) { details.cancel(); return; }
      if (!next) onClose();
    }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="app-dialog-backdrop" />
        <Dialog.Viewport className="app-dialog-viewport">
          <Dialog.Popup initialFocus={initialFocus} className={cn("app-dialog", className)}>
            <div className={hideHeader ? "sr-only" : "app-dialog-heading"}>
              <div><Dialog.Title className="app-dialog-title">{title}</Dialog.Title>{description && <Dialog.Description className="app-dialog-description">{description}</Dialog.Description>}</div>
              {!hideHeader && <Dialog.Close disabled={busy} className="app-icon-button" aria-label="Chiudi finestra"><X size={18} /></Dialog.Close>}
            </div>
            {hideHeader && <Dialog.Close disabled={busy} className="app-icon-button app-dialog-floating-close" aria-label="Chiudi finestra"><X size={18} /></Dialog.Close>}
            <div className="app-dialog-body">{children}</div>
            {footer && <div className="app-dialog-footer">{footer}</div>}
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, busy, error, confirmLabel = "Elimina" }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string;
  description: string; busy?: boolean; error?: string | null; confirmLabel?: string;
}) {
  return <DialogSurface open={open} onClose={onClose} title={title} description={description} busy={busy}
    footer={<><Button variant="secondary" disabled={busy} onClick={onClose}>Annulla</Button><Button variant="destructive" disabled={busy} onClick={onConfirm}>{busy && <Loader2 size={16} className="animate-spin" />}{busy ? "Attendi…" : confirmLabel}</Button></>}>
    {error && <p className="app-status app-status-error" role="alert">{error}</p>}
  </DialogSurface>;
}
