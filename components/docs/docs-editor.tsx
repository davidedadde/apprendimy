"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useEditor, useEditorState, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import LinkExt from "@tiptap/extension-link";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Collaboration from "@tiptap/extension-collaboration";
import { common, createLowlight } from "lowlight";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import {
  ArrowLeft,
  Check, Copy, Maximize2, Minimize2, PanelLeft, Undo2, Redo2,
  Bold,
  Code2,
  Download,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Quote,
  Share2,
  Strikethrough,
  Underline as UnderlineIcon,
  Users,
} from "lucide-react";
import { DialogSurface } from "@/components/ui/dialog";
import type { StudyDocContent } from "@/lib/db/schema";
import { StudyCallout, type StudyCalloutKind } from "./extensions/study-callout";
import { LessonEmbed } from "./extensions/lesson-embed";
import { useDocSave } from "./use-doc-save";
import "./docs.css";

const lowlight = createLowlight(common);

type ShareRow = {
  id: string;
  role: string;
  userId: string;
  email: string;
  name: string | null;
};

type PresenceUser = { name: string; color: string };

const COLORS = ["#7dd3c0", "#93c5fd", "#fbbf24", "#d8b4fe", "#fb7185"];

function readDocumentState(ed: Editor | null) {
  const headings: { text: string; pos: number; level: number }[] = [];
  if (!ed) return { ready: false, words: 0, headings };
  ed.state.doc.descendants((node, pos) => { if (node.type.name === "heading") headings.push({ text: node.textContent, pos, level: node.attrs.level }); });
  return { ready: true, words: ed.getText().trim().split(/\s+/).filter(Boolean).length, headings, selection: ed.state.selection.from, active: ["bold", "italic", "underline", "strike", "bulletList", "orderedList", "heading", "blockquote", "codeBlock"].map(mark => ed.isActive(mark)) };
}

export function DocsEditor({
  docId,
  initialTitle,
  initialContent,
  canEdit,
  role,
  shareSlug,
  sourceLessonId,
  shares: initialShares,
  ownerName,
}: {
  docId: string;
  initialTitle: string;
  initialContent: StudyDocContent;
  canEdit: boolean;
  role: "owner" | "edit" | "view";
  shareSlug: string | null;
  sourceLessonId: string | null;
  shares: ShareRow[];
  ownerName: string;
}) {
  const [title, setTitle] = useState(initialTitle);
  const { state: saveState, schedule: scheduleSave, flush } = useDocSave(docId);
  const titleRef = useRef(title);
  titleRef.current = title;
  const [focusMode, setFocusMode] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(true);
  useEffect(() => { if (window.matchMedia("(max-width: 767px)").matches) setOutlineOpen(false); }, []);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [currentSlug, setCurrentSlug] = useState(shareSlug);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [lessonOpen, setLessonOpen] = useState(false);
  const [lessonInput, setLessonInput] = useState(sourceLessonId || "");
  const [timestamp, setTimestamp] = useState("");
  const [shares, setShares] = useState(initialShares);
  const [shareOpen, setShareOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"edit" | "view">("view");
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [presence, setPresence] = useState<PresenceUser[]>([]);
  const [collabActive, setCollabActive] = useState(false);
  const latestContentRef = useRef(initialContent);
  const providerRef = useRef<WebsocketProvider | null>(null);

  const ydoc = useMemo(() => new Y.Doc(), []);

  const extensions = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const base: any[] = [
      StarterKit.configure({
        codeBlock: false,
        link: false,
        underline: false,
        ...(collabActive ? { undoRedo: false } : {}),
      }),
      Underline,
      LinkExt.configure({ openOnClick: !canEdit }),
      Placeholder.configure({
        placeholder: "Scrivi la prima idea. Il resto prende forma una riga alla volta…",
      }),
      CodeBlockLowlight.configure({ lowlight }),
      StudyCallout,
      LessonEmbed,
    ];
    if (collabActive) {
      base.push(Collaboration.configure({ document: ydoc }));
    }
    return base;
  }, [collabActive, ydoc, canEdit]);

  const editor = useEditor(
    {
      extensions,
      content: collabActive ? undefined : (initialContent as object),
      editable: canEdit,
      immediatelyRender: false,
      editorProps: { attributes: { "aria-label": "Contenuto del documento", role: "textbox", "aria-multiline": "true" } },
      onCreate: ({ editor: ed }) => {
        if (collabActive && ydoc.getXmlFragment("default").length === 0) ed.commands.setContent(latestContentRef.current, { emitUpdate: false });
      },
      onUpdate: ({ editor: ed }) => {
        latestContentRef.current = ed.getJSON() as StudyDocContent;
        if (!canEdit) return;
        scheduleSave(ed.getJSON() as StudyDocContent, titleRef.current);
      },
    },
    [extensions, canEdit]
  );

  useEffect(() => {
    return () => {
      providerRef.current?.destroy();

    };
  }, [ydoc]);

  // Attempt collab when shared or NEXT_PUBLIC_DOCS_COLLAB_URL is set
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/docs/${docId}/collab-token`, {
          method: "POST",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          token: string;
          collabUrl: string | null;
          room: string;
        };
        if (!json.collabUrl || cancelled) return;

        const provider = new WebsocketProvider(
          json.collabUrl,
          json.room,
          ydoc,
          { params: { token: json.token } }
        );
        providerRef.current = provider;
        provider.awareness.setLocalStateField("user", {
          name: ownerName,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
        });
        const syncPresence = () => {
          const users: PresenceUser[] = [];
          provider.awareness.getStates().forEach((state) => {
            const u = state.user as PresenceUser | undefined;
            if (u?.name) users.push(u);
          });
          setPresence(users);
        };
        provider.awareness.on("change", syncPresence);
        provider.on("sync", (synced: boolean) => {
          if (synced && !cancelled) setCollabActive(true);
        });
      } catch {
        /* REST autosave only */
      }
    })();
    return () => {
      cancelled = true;
      providerRef.current?.destroy();
      providerRef.current = null;
    };
  }, [docId, ownerName, ydoc]);

  function onTitleChange(value: string) {
    setTitle(value);
    if (!editor || !canEdit) return;
    scheduleSave(editor.getJSON() as StudyDocContent, value);
  }

  async function invite(email = inviteEmail, nextRole = inviteRole) {
    setShareBusy(true);
    setShareError(null);
    try {
      const res = await fetch(`/api/docs/${docId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role: nextRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Condivisione fallita");
      setShares((prev) => {
        const filtered = prev.filter((s) => s.email !== json.share.email);
        return [
          ...filtered,
          {
            id: json.share.userId,
            userId: json.share.userId,
            email: json.share.email,
            name: json.share.name,
            role: json.share.role,
          },
        ];
      });
      setInviteEmail("");
      setCurrentSlug(json.shareSlug || currentSlug);
    } catch (e) {
      setShareError(e instanceof Error ? e.message : "Errore");
    } finally {
      setShareBusy(false);
    }
  }

  async function toggleShareLink() {
    setShareBusy(true); setShareError(null); setCopied(false);
    try {
      const res = await fetch(`/api/docs/${docId}/share`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: !currentSlug }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Impossibile aggiornare il link");
      setCurrentSlug(json.shareSlug);
    } catch (e) { setShareError(e instanceof Error ? e.message : "Errore"); }
    finally { setShareBusy(false); }
  }

  async function revoke(userId: string) {
    setShareBusy(true);
    setShareError(null);
    try {
      const res = await fetch(`/api/docs/${docId}/share?userId=${userId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Non è stato possibile revocare l’accesso. Riprova.");
      setShares(s => s.filter(x => x.userId !== userId));
    } catch (e) { setShareError(e instanceof Error ? e.message : "Errore"); }
    finally { setShareBusy(false); }
  }

  async function exportDoc(format: "pdf" | "docx" | "html" | "txt") {
    setExportBusy(true); setActionError(null);
    try {
      if (canEdit && !(await flush())) throw new Error("Salva il documento prima di esportarlo. Le ultime modifiche non sono ancora sincronizzate.");
      const res = await fetch(`/api/docs/${docId}/export`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ format }),
      });
      if (!res.ok) throw new Error("Esportazione non riuscita. Riprova tra poco.");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a"); a.href = url;
      a.download = `${title || "documento"}.${format}`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportOpen(false);
    } catch (e) { setActionError(e instanceof Error ? e.message : "Esportazione fallita"); }
    finally { setExportBusy(false); }
  }

  function insertCallout(kind: StudyCalloutKind) {
    editor?.chain().focus().setStudyCallout(kind).run();
  }

  function insertLessonLink() {
    const match = lessonInput.trim().match(/(?:\/watch\/)?([a-f0-9]{8}-[a-f0-9-]{27,})/i);
    const parts = timestamp.trim().split(":").map(Number);
    const seconds = timestamp.trim() ? parts.reduce((sum, part) => sum * 60 + part, 0) : null;
    if (!match || (seconds !== null && (!Number.isFinite(seconds) || seconds < 0))) {
      setActionError("Inserisci il link di una lezione e un tempo valido, ad esempio 02:30."); return;
    }
    editor?.chain().focus().setLessonEmbed({ lessonId: match[1], title: "Apri la lezione", seconds }).run();
    setLessonOpen(false); setActionError(null);
  }

  const editorSnapshot = useEditorState({ editor, selector: ({ editor: ed }) => readDocumentState(ed) });
  const documentState = editorSnapshot?.ready ? editorSnapshot : readDocumentState(editor);
  const shareUrl = currentSlug ? `/docs/s/${currentSlug}` : null;

  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusMode(false);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); if (canEdit) void flush(); }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [canEdit, flush]);

  return (
    <div className={`docs-editor-shell${focusMode ? " docs-focus-mode" : ""}`}>
      <div className="docs-editor-topbar">
        <Link href="/docs" className="docs-btn" aria-label="Torna a Docs" onClick={async e => { if (canEdit) { e.preventDefault(); if (await flush()) window.location.assign("/docs"); else setActionError("Salvataggio non riuscito. Riprova prima di uscire."); } }}>
          <ArrowLeft size={16} />
        </Link>
        <input
          className="docs-title-input"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          readOnly={!canEdit}
          aria-label="Titolo documento"
        />
        <span className="docs-save-pill" role="status">
          {saveState === "saving"
            ? "Salvataggio…"
            : saveState === "error"
              ? "Errore di salvataggio"
              : collabActive
                ? "In tempo reale"
                : canEdit ? "Tutte le modifiche salvate" : "Sola lettura"}
        </span>
        {saveState === "error" && <button className="docs-btn" onClick={() => void flush()}>Riprova</button>}
        <button className="docs-btn docs-icon" aria-label={outlineOpen ? "Nascondi indice" : "Mostra indice"} aria-pressed={outlineOpen} onClick={() => setOutlineOpen(v => !v)}><PanelLeft size={16} /></button>
        <button className="docs-btn docs-icon" aria-label={focusMode ? "Esci dalla concentrazione" : "Modalità concentrazione"} aria-pressed={focusMode} onClick={() => setFocusMode(v => !v)}>{focusMode ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
        {presence.length > 0 ? (
          <div className="docs-presence" aria-label="Collaboratori online">
            {presence.slice(0, 5).map((u, i) => (
              <span key={`${u.name}-${i}`} style={{ borderColor: u.color }}>
                {u.name.slice(0, 1).toUpperCase()}
              </span>
            ))}
          </div>
        ) : null}
        <button type="button" className="docs-btn" onClick={() => setShareOpen(true)}>
          <Share2 size={15} />
          Condividi
        </button>
        <button
          type="button"
          className="docs-btn"
          onClick={() => { setActionError(null); setExportOpen(true); }}
          aria-label="Esporta documento"
        >
          <Download size={15} />
        </button>
      </div>

      {canEdit ? (
        <div className="docs-editor-toolbar" role="group" aria-label="Formattazione">
          <button aria-label="Annulla" title="Annulla · ⌘Z" disabled={!editor?.can().undo()} onClick={() => editor?.chain().focus().undo().run()}><Undo2 size={16}/></button>
          <button aria-label="Ripeti" title="Ripeti · ⇧⌘Z" disabled={!editor?.can().redo()} onClick={() => editor?.chain().focus().redo().run()}><Redo2 size={16}/></button>
          <span className="docs-toolbar-divider" />
          <select aria-label="Stile paragrafo" value={editor?.isActive("heading", { level: 1 }) ? "1" : editor?.isActive("heading", { level: 2 }) ? "2" : editor?.isActive("heading", { level: 3 }) ? "3" : "0"} onChange={e => { const level = Number(e.target.value); if (!level) editor?.chain().focus().setParagraph().run(); else editor?.chain().focus().setHeading({ level: level as 1 | 2 | 3 }).run(); }}><option value="0">Testo normale</option><option value="1">Titolo 1</option><option value="2">Titolo 2</option><option value="3">Titolo 3</option></select>
          <button
            type="button"
            aria-label="Grassetto" title="Grassetto" aria-pressed={editor?.isActive("bold")}
            className={editor?.isActive("bold") ? "is-active" : ""}
            onClick={() => editor?.chain().focus().toggleBold().run()}
          >
            <Bold size={15} />
          </button>
          <button
            type="button"
            aria-label="Corsivo" title="Corsivo" aria-pressed={editor?.isActive("italic")}
            className={editor?.isActive("italic") ? "is-active" : ""}
            onClick={() => editor?.chain().focus().toggleItalic().run()}
          >
            <Italic size={15} />
          </button>
          <button
            type="button"
            aria-label="Sottolineato" title="Sottolineato" aria-pressed={editor?.isActive("underline")}
            className={editor?.isActive("underline") ? "is-active" : ""}
            onClick={() => editor?.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon size={15} />
          </button>
          <button
            type="button"
            aria-label="Barrato" title="Barrato" aria-pressed={editor?.isActive("strike")}
            className={editor?.isActive("strike") ? "is-active" : ""}
            onClick={() => editor?.chain().focus().toggleStrike().run()}
          >
            <Strikethrough size={15} />
          </button>
          <button
            type="button"
            aria-label="Elenco puntato" title="Elenco puntato" aria-pressed={editor?.isActive("bulletList")}
            className={editor?.isActive("bulletList") ? "is-active" : ""}
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
          >
            <List size={15} />
          </button>
          <button
            type="button"
            aria-label="Elenco numerato" title="Elenco numerato" aria-pressed={editor?.isActive("orderedList")}
            className={editor?.isActive("orderedList") ? "is-active" : ""}
            onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered size={15} />
          </button>
          <button
            type="button"
            aria-label="Citazione" title="Citazione" aria-pressed={editor?.isActive("blockquote")}
            className={editor?.isActive("blockquote") ? "is-active" : ""}
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          >
            <Quote size={15} />
          </button>
          <button
            type="button"
            aria-label="Blocco di codice" title="Blocco di codice" aria-pressed={editor?.isActive("codeBlock")}
            className={editor?.isActive("codeBlock") ? "is-active" : ""}
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
          >
            <Code2 size={15} />
          </button>
          <select
            aria-label="Inserisci callout"
            defaultValue=""
            onChange={(e) => {
              const v = e.target.value as StudyCalloutKind | "";
              if (v) insertCallout(v);
              e.target.value = "";
            }}
          >
            <option value="" disabled>
              Blocchi di studio
            </option>
            <option value="definition">Definizione</option>
            <option value="warning">Attenzione</option>
            <option value="example">Esempio</option>
            <option value="question">Domanda</option>
          </select>
          <button type="button" aria-label="Inserisci link" title="Inserisci link" onClick={() => { setActionError(null); setLinkValue(editor?.getAttributes("link").href || ""); setLinkOpen(true); }}><Link2 size={15}/></button>
          <button type="button" onClick={() => { setActionError(null); setLessonOpen(true); }} aria-label="Collega lezione" title="Collega lezione">
            <Link2 size={15} />
          </button>
          {editor?.isActive("codeBlock") && <select
            aria-label="Linguaggio codice"
            defaultValue=""
            onChange={(e) => {
              const lang = e.target.value;
              if (!lang) return;
              editor
                ?.chain()
                .focus()
                .toggleCodeBlock({ language: lang })
                .run();
              e.target.value = "";
            }}
          >
            <option value="" disabled>
              Linguaggio
            </option>
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="python">Python</option>
            <option value="java">Java</option>
            <option value="sql">SQL</option>
            <option value="css">CSS</option>
            <option value="html">HTML</option>
            <option value="bash">Bash</option>
          </select>}
        </div>
      ) : (
        <div className="docs-editor-toolbar">
          <Users size={14} />
          <span className="docs-save-pill">Documento in sola lettura</span>
        </div>
      )}

      {actionError && !exportOpen && !lessonOpen && !linkOpen && <p className="docs-error" role="alert">{actionError}</p>}
      <div className={`docs-writing-layout${outlineOpen ? "" : " no-outline"}`}>
      {outlineOpen && <aside className="docs-outline"><p>IN QUESTO DOCUMENTO</p>{documentState?.headings.length ? documentState.headings.map(h => <button key={h.pos} style={{ paddingLeft: 12 + (h.level - 1) * 12 }} onClick={() => { const node = editor?.view.nodeDOM(h.pos); if (node instanceof HTMLElement) node.scrollIntoView({ behavior: "smooth", block: "center" }); }}>{h.text || "Senza titolo"}</button>) : <span>Aggiungi un titolo al testo per costruire l’indice.</span>}{sourceLessonId && <Link href={`/watch/${sourceLessonId}`} className="docs-source-link"><Link2 size={14} /> Lezione di origine</Link>}</aside>}
      <div className="docs-paper">
        <div className="docs-paper-heading"><span>{sourceLessonId ? "APPUNTI DI LEZIONE" : "IL TUO SPAZIO DI SCRITTURA"}</span><h1>{title || "Documento senza titolo"}</h1></div>
        {editor ? (
          <EditorContent editor={editor} />
        ) : (
          <div className="app-empty">
            <Loader2 className="animate-spin" size={24} />
          </div>
        )}
      </div>

      </div>
      <footer className="docs-editor-footer"><span>{documentState?.words || 0} parole · {Math.max(1, Math.ceil((documentState?.words || 0) / 200))} min di lettura</span><span>{canEdit ? "Salvataggio automatico" : "Sola lettura"}</span></footer>
      <DialogSurface open={exportOpen} onClose={() => setExportOpen(false)} title="Porta con te il documento" description="Le ultime modifiche vengono salvate prima del download." busy={exportBusy}>
        <div className="docs-export-options">{([["pdf", "PDF", "Per leggere e stampare"], ["docx", "Word", "Per continuare a modificare"], ["html", "Pagina HTML", "Con formattazione"], ["txt", "Testo", "Semplice e universale"]] as const).map(([format, label, hint]) => <button key={format} disabled={exportBusy} onClick={() => void exportDoc(format)}><Download size={20}/><span><strong>{label}</strong><small>{hint}</small></span></button>)}</div>{exportBusy && <p role="status">Preparazione del file…</p>}{actionError && <p className="docs-error" role="alert">{actionError}</p>}
      </DialogSurface>
      <DialogSurface open={linkOpen} onClose={() => setLinkOpen(false)} title="Inserisci un link" description="Seleziona il testo da collegare, poi aggiungi l’indirizzo."><form className="docs-share-panel" onSubmit={e => { e.preventDefault(); try { const url = new URL(linkValue); if (!["https:", "http:", "mailto:"].includes(url.protocol)) throw new Error(); editor?.chain().focus().extendMarkRange("link").setLink({ href: url.href }).run(); setLinkOpen(false); setActionError(null); } catch { setActionError("Inserisci un indirizzo valido, ad esempio https://example.com."); } }}><label>Indirizzo<input required value={linkValue} onChange={e => setLinkValue(e.target.value)} placeholder="https://"/></label>{actionError && <p className="docs-error" role="alert">{actionError}</p>}<div className="docs-dialog-actions"><button type="button" className="docs-btn" onClick={() => { editor?.chain().focus().extendMarkRange("link").unsetLink().run(); setLinkOpen(false); }}>Rimuovi link</button><button className="docs-btn docs-btn-primary">Applica</button></div></form></DialogSurface>
      <DialogSurface open={lessonOpen} onClose={() => setLessonOpen(false)} title="Collega una lezione" description="Incolla il link della lezione su Apprendimy. Puoi aggiungere il momento da ripassare.">
        <form className="docs-share-panel" onSubmit={e => { e.preventDefault(); insertLessonLink(); }}><label>Link della lezione<input required value={lessonInput} onChange={e => setLessonInput(e.target.value)} placeholder="https://…/watch/…" /></label><label>Minuto del video (facoltativo)<input value={timestamp} onChange={e => setTimestamp(e.target.value)} placeholder="02:30" /></label>{actionError && <p className="docs-error" role="alert">{actionError}</p>}<button className="docs-btn docs-btn-primary">Inserisci collegamento</button></form>
      </DialogSurface>
      <DialogSurface
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Condividi documento"
        description="Scegli chi può leggere o modificare questo documento."
        busy={shareBusy}
      >
        <div className="docs-share-panel">
          {role === "owner" ? (
            <form className="docs-share-panel" onSubmit={e => { e.preventDefault(); void invite(); }}>
              <label>
                Email utente Apprendimy
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="amico@email.com"
                  autoComplete="email"
                />
              </label>
              <label>
                Permesso
                <select
                  value={inviteRole}
                  onChange={(e) =>
                    setInviteRole(e.target.value === "view" ? "view" : "edit")
                  }
                >
                  <option value="edit">Può modificare</option>
                  <option value="view">Sola lettura</option>
                </select>
              </label>
              {shareError ? (
                <p className="docs-error" role="alert">
                  {shareError}
                </p>
              ) : null}
              <button
                type="submit"
                className="docs-btn docs-btn-primary"
                disabled={shareBusy || !inviteEmail.trim()}
              >
                {shareBusy ? <Loader2 size={16} className="animate-spin" /> : null}
                Invita
              </button>
            </form>
          ) : (
            <p className="docs-save-pill">
              Solo il proprietario può gestire gli inviti.
            </p>
          )}

          <div className="docs-link-access"><span><strong>{currentSlug ? "Link di lettura attivo" : "Accesso limitato"}</strong><small>{currentSlug ? "Chi ha il link può unirsi come lettore." : "Solo tu e le persone invitate potete accedere."}</small></span>{role === "owner" && <button className="docs-btn" disabled={shareBusy} onClick={() => void toggleShareLink()}>{currentSlug ? "Disattiva link" : "Attiva link"}</button>}</div>
          {shareUrl ? (
            <label>
              Link di lettura · chi ha il link può accedere dopo il login
              <input readOnly value={shareUrl} onFocus={(e) => e.target.select()} />
              <button type="button" className="docs-btn" onClick={async () => { try { await navigator.clipboard.writeText(new URL(shareUrl, window.location.origin).href); setCopied(true); } catch { setShareError("Copia il link dal campo qui sopra."); } }}>{copied ? <Check size={15}/> : <Copy size={15}/>} {copied ? "Link copiato" : "Copia link"}</button>
              <small>Per revocare del tutto un accesso, disattiva il link e rimuovi la persona dalla lista. Disattivare il link non rimuove chi si è già unito.</small>
            </label>
          ) : null}

          <ul className="docs-share-list">
            {!shares.length && <li>Nessun invito diretto. Condividi con una persona usando la sua email.</li>}
            {shares.map((s) => (
              <li key={s.userId}>
                <span>
                  {s.name || s.email}
                  <small style={{ display: "block", color: "#a1a1aa" }}>
                    {s.role === "view" ? "Lettura" : "Modifica"}
                  </small>
                </span>
                {role === "owner" && <select aria-label={`Permesso di ${s.name || s.email}`} value={s.role} disabled={shareBusy} onChange={e => void invite(s.email, e.target.value === "view" ? "view" : "edit")}><option value="view">Può leggere</option><option value="edit">Può modificare</option></select>}
                {role === "owner" ? (
                  <button
                    type="button"
                    className="docs-btn"
                    disabled={shareBusy}
                    aria-label={`Rimuovi accesso a ${s.name || s.email}`}
                    onClick={() => void revoke(s.userId)}
                  >
                    Rimuovi
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </DialogSurface>
    </div>
  );
}
