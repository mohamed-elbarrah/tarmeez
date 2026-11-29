# Tarmeez Brand Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Tarmeez's teal brand accents with the royal blue and navy shown in the supplied brand board.

**Architecture:** Keep the shadcn CSS variable theme as the single source for raw brand colors. Map those values to color roles in the existing light and dark scopes; replace local color overrides with semantic utilities.

**Tech Stack:** Next.js 16 App Router, Tailwind CSS v4, shadcn/ui.

---

- [x] In `apps/web/src/app/globals.css`, use `--brand-blue: #0d4bd9` and `--brand-navy: #111b50` as reference approximations, then alias light `--primary` and `--foreground` to those values. Use a lighter blue for dark `--primary` with a deep foreground. Let sidebar states use mode-specific accent, primary, and ring tokens.
- [x] Expose `--color-brand-surface: var(--brand-surface)`, `--color-brand-surface-foreground: var(--brand-surface-foreground)`, and `--color-brand-surface-accent: var(--brand-surface-accent)` via `@theme inline`. In `apps/web/src/components/features/auth/AuthCard.tsx`, consume them as `bg-brand-surface`, `text-brand-surface-foreground`, and `bg-brand-surface-accent`. In `apps/web/src/app/page.tsx`, replace `to-teal-200/30` with `to-primary/20`.
- [x] Check the WCAG contrast of solid primary, foreground, muted text, and sidebar accent pairs in both modes. Run `pnpm --filter web lint`, `pnpm --filter web typecheck`, and `pnpm --filter web build`. Check `/` and `/login` in a browser.
