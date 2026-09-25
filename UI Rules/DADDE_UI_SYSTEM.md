# DADDE UI SYSTEM — Prompt Spec (v1)

> **Come usarlo:** in ogni chat/progetto allega questo file (`@DADDE_UI_SYSTEM.md`) prima di chiedere UI.
> L’agente deve trattarlo come **contratto obbligatorio**, non come ispirazione.

---

## 0. Intentione (una frase)

Interfacce **pro / studio**: scure, silenziose, precise. Sensazione di tool da producer/engineer, non di SaaS generico, non di dashboard AI, non di template shadcn “viola”.

Parole chiave: **nero assoluto, bianco, vetro sottile, pill, radius enormi, tipografia pesante, aria, zero clutter**.

---

## 1. Verità di prodotto (prima di disegnare)

1. **Una composizione per viewport** — la prima schermata è un pezzo solo, non un cruscotto.
2. **Brand first** — nome prodotto / mark è segnale hero, non testo in nav. Se togli la nav e la pagina potrebbe essere di un altro brand → branding troppo debole.
3. **Un lavoro per sezione** — una headline, una frase di supporto, un’azione primaria.
4. **Cards = eccezione** — default: niente card. Card solo se sono contenitori di interazione. Se togliere bordo/ombra/radius non fa male → toglili.
5. **Niente hero overlay** — no badge fluttuanti, sticker, chip promo sopra le media.
6. **Hero budget (landing)** — solo: brand, 1 headline, 1 frase, 1 gruppo CTA, 1 visual dominante full-bleed. Niente stats, schedule, indirizzi, “this week”, metadata rows nel primo viewport.
7. **Full-bleed hero** — l’immagine dominante è edge-to-edge / background. Vietati: hero inset, side-panel hero, rounded media card come hero, collage, floating image blocks (salvo design system esistente che lo impone).
8. **Mobile e desktop** — ogni layout deve funzionare su entrambi; touch target ≥ 44px dove ha senso.

---

## 2. Palette (dark-first)

Usa **quasi sempre dark**. Light solo se esplicitamente richiesto.

### Core (dark)

| Ruolo | Valore | Note |
|---|---|---|
| Canvas / sheet | `#0A0A0A` | Superfici elevate (dialog, player, modal) |
| Background page | `oklch(0.1 0 0)` ≈ quasi nero | `--background` |
| Foreground | bianco / `oklch(0.98 0 0)` | |
| Primary CTA | **bianco** su **nero** (o invertito) | Primary = high contrast, non colorato |
| Bordi | `border-white/5` … `border-white/10` | Mai bordi spessi o colorati |
| Superficie soft | `bg-white/[0.02]` o `bg-white/[0.03]` | Vetro / inset |
| Hover surface | `bg-white/5` / `hover:bg-secondary` | |
| Testo secondario | `text-zinc-400` / `text-zinc-500` / `text-muted-foreground` | |
| Testo terziario | `text-zinc-600` | Label uppercase piccole |
| Overlay | `bg-black/55` … `bg-black/80` + `backdrop-blur-[2px]` o `backdrop-blur-md` | |
| Accent brand (raro) | `#c8f06a` (lime) | Solo highlight/PWA/link speciali — **non** tema viola |
| Destructive | rosso soft `border-red-500/20 bg-red-500/10 text-red-500` | |

### Vietato (anti-pattern AI)

- Viola / indigo / purple-on-white / gradient purple→indigo
- Cream `#F4F1EA` + serif display + terracotta
- Layout “broadsheet” (hairline newspaper, zero radius, colonne dense)
- Glow neon multipli, glassmorphism esagerato, ombre a 4 layer
- Pill cluster / stat strip / icon row decorative
- Emoji come UI
- Gradient astratti come **unica** idea visuale (ok come atmosfera secondaria tipo SoftRadial opacità 3%)

---

## 3. Tipografia

- **Sans espressiva:** Manrope (o equivalente geometrico moderno). **Mai** Inter / Roboto / Arial / system come scelta di brand.
- Mono solo per clock / dati tecnici: Geist Mono o `font-mono` + `tabular-nums`.
- Gerarchia tipica:
  - **Hero / page title:** `text-3xl` → `text-7xl`, `font-black`, `tracking-tight` o `tracking-tighter`
  - **Section title:** `text-xl`–`text-3xl`, `font-bold` / `font-black`
  - **Eyebrow / label:** `text-[10px] font-black uppercase tracking-[0.15em]`–`tracking-[0.2em] text-zinc-500`
  - **Body:** `text-sm` / `text-[13px]`, `text-muted-foreground`, line-height rilassato
  - **CTA button text:** `font-semibold`–`font-black`
- Titoli aggressivi ok in admin (UPPERCASE + black). Su consumer/landing: tracking tight ma meno “grido”.
- **Non** far vincere la headline sul brand nel primo viewport.

---

## 4. Forma, radius, spazi

| Elemento | Radius |
|---|---|
| Bottoni | `rounded-full` (sempre pill) |
| Input | `rounded-2xl` (≈ 1–1.25rem+) |
| Dialog / sheet | `rounded-[2.5rem]` (mobile: `rounded-3xl` ok) |
| Cover / media grandi | `rounded-[1.5rem]`–`rounded-[2rem]` |
| Chip / dock | `rounded-full` |
| Token globale | `--radius: 1.25rem` e multipli |

Spazi:
- Padding dialog: `p-5` mobile → `p-8` desktop
- Gap generosi; evita densità da spreadsheet
- Safe area: `env(safe-area-inset-bottom)` su barre fisse

---

## 5. Componenti — ricette obbligatorie

### Bottoni
- Sempre **pill** (`rounded-full`).
- Primary: `bg-white text-black` (dark UI) oppure `bg-primary text-primary-foreground`.
- Secondary: `bg-white/5` / `border border-white/5` / testo zinc.
- Altezze: `h-10` default, `h-12`–`h-14` per CTA forti.
- `active:scale-95` o `active:scale-[0.98]` leggero.
- Icone: Lucide, stroke 2, size 4–5; niente icone decorative a caso.

### Input
- `h-12 rounded-2xl border border-border/60` (o `border-white/5` in dark custom).
- Icona a sinistra `absolute left-4`, padding `pl-11`.
- Focus: `focus:border-primary/40 focus:ring-4 focus:ring-primary/5` — anello soft, non outline blu browser.

### Dialog / Modal
- Backdrop: `bg-black/55`–`/80` + blur leggero.
- Panel: `bg-[#0A0A0A] border border-white/10 rounded-[2.5rem] shadow-2xl`.
- Enter/exit: scale `0.98` + opacity (Base UI / framer).
- Header sticky con titolo + close rotondo ghost.

### Bottom sheet (mobile)
- Sale dal basso (`y: 100% → 0`), `rounded-t-[2rem]`, handle centrale `h-1 w-10 rounded-full bg-white/20`.
- Ambient wash: cover blurata dietro a opacità bassa + gradient verso `#0A0A0A`.

### Liste / tabelle
- Header sticky: `text-[10px] font-black uppercase tracking-widest text-muted-foreground`.
- Righe: hover `bg-white/5`, niente zebra pesante.
- Scrollbar nativa **nascosta** (scroll resta).

### Nav / dock
- Floating dock o top nav minimal.
- Brand mark: cerchio `bg-primary` con monogramma + nome prodotto.
- SoftRadial: `radial-gradient` primary al 3% opacità dietro hero — atmosfera, non decorazione principale.

### Player / progress (se serve)
- Waveform a barre sottili, playhead linea bianca (non pallino infantile).
- Controlli grandi, play centrale cerchio bianco.

---

## 6. Motion

- **2–3 motion intenzionali** per superficie importante (landing, player, dialog). Non confetti.
- Preferiti: fade + slight scale, sheet spring (`damping` alto), hover scale cover `1.02`.
- Durate corte; niente bounce da toy.
- Framer Motion ok; non animare tutto.

---

## 7. Copy & microcopy (tono)

- Italiano o inglese coerente col prodotto; tono **diretto, studio, zero marketing fluff**.
- Label UI: corte. Preferisci “Installa”, “Salva”, “Conferma” a frasi lunghe.
- Errori: messaggio umano + actionable (“Usa JPEG/PNG sotto 5 MB”), non stack trace.
- Uppercase label = metadata/chrome, non paragrafi.

---

## 8. Stack UI atteso (quando il repo lo permette)

- Next.js App Router + React
- Tailwind v4 + CSS variables (`--background`, `--primary`, …)
- Componenti stile shadcn / Base UI
- `cn()` / `clsx` + `tailwind-merge`
- Lucide icons
- Dialog: `@base-ui/react/dialog` pattern già usato

**Non** introdurre un secondo design system (MUI, Chakra, Ant) senza ordine esplicito.

---

## 9. Checklist pre-ship (l’agente deve auto-verificare)

Prima di considerare fatta una UI:

- [ ] Sembra lo stesso “mondo” di 24cloud (nero, pill, radius grandi, label 10px tracking)?
- [ ] Zero viola / cream-terracotta / newspaper layout?
- [ ] Brand visibile a livello hero dove richiesto?
- [ ] Niente card inutili / badge overlay / clutter nel primo viewport?
- [ ] CTA primaria chiara (una)?
- [ ] Mobile: tap target, safe-area, niente overflow orizzontale?
- [ ] Focus states soft, non outline browser grezzo?
- [ ] Scrollbar nascosta se coerente col sistema?
- [ ] Se rimuovo colori di accent, resta leggibile (contrasto bianco/nero)?

Se anche una fallisce → rifare, non “quasi ok”.

---

## 10. Prompt snippet (incolla sotto il file)

```
Segui DADDE_UI_SYSTEM.md alla lettera.
Non inventare un look alternativo.
Se qualcosa non è specificato, scegli l’opzione più vicina a 24cloud (dark, pill, #0A0A0A, white CTA).
Prima di finire, esegui la checklist §9.
```

---

## 11. Varianti prodotto (multi-startup)

Quando lavori su un’altra startup Dadde:

Cambia **solo**:
- nome + monogramma mark
- accent opzionale (default lime `#c8f06a` o neutro bianco)
- copy / dominio

**Non cambiare**: radius language, pill buttons, dark canvas, label uppercase 10px, dialog `#0A0A0A`, anti-pattern list.

---

*Fine spec. Qualsiasi UI che “sembra AI default” viola questo documento.*
