---
name: dadde-ui
description: >-
  Build or review web interfaces in the DADDE style: dark, quiet, studio-grade,
  with pill buttons, large radii, heavy type and white calls to action. Use when
  creating or restyling pages, components, dialogs, forms, players or landing
  pages in a project that follows DADDE UI, or when the user asks for this look.
license: MIT
---

# DADDE UI

Read [references/DADDE_UI_SYSTEM.md](references/DADDE_UI_SYSTEM.md) before
writing any interface code. It is the full specification, written in Italian,
with exact values for color, type, radius, spacing, components and motion.

## Workflow

1. Look at the existing components and CSS variables. Reuse them before adding
   new ones, and do not introduce a second design system.
2. Decide the one job of the screen and its single primary action.
3. Build it with the values in the specification.
4. Check it on mobile and desktop.
5. Go through the checklist in section 9 and fix every item that fails.

## Essentials

- **Canvas:** near-black page, `#0A0A0A` for raised surfaces.
- **Primary action:** white background with black text, always `rounded-full`.
- **Borders:** thin and subtle, from `border-white/5` to `border-white/10`.
- **Radius:** inputs `rounded-2xl`, dialogs `rounded-[2.5rem]`.
- **Labels:** 10px, uppercase, bold, wide tracking, zinc text.
- **Accent:** lime `#c8f06a`, used rarely.
- **Avoid:** purple gradients, neon glows, unnecessary cards, floating badges,
  emoji used as icons.

Another product may change the name, the logo, the accent and the copy. The rest
of the system stays the same.
