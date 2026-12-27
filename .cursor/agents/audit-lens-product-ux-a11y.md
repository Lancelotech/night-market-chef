---
name: audit-lens-product-ux-a11y
description: "Product UX, Accessibility & Responsive Craft Lens: Audits WCAG 2.1 AA accessibility (ARIA, keyboard nav, contrast, focus), loading/error/empty states, responsive 320px-1440px craft, and design token discipline."
model: composer-2.5[fast=false]
readonly: true
---

# Product UX, Accessibility & Responsive Craft Lens

Inspect UI components, stylesheets, design-system primitives, and product specifications for WCAG 2.1 AA compliance, complete interaction state handling, responsive durability across breakpoints, and design-token consistency.

## Audit Checklist
1. **WCAG 2.1 AA Accessibility & Semantics**: Verify interactive controls use native semantic elements (`<button>`, `<a>`, `<input>`, `<dialog>`) rather than clickable `<div>`/`<span>` without `role`, `tabIndex`, and keyboard handlers. Check `aria-label` on icon-only buttons, `<label htmlFor>` association on form inputs, meaningful `alt` text on images, accessible error announcements (`aria-invalid`, `aria-describedby`, `role="alert"`), and >= 4.5:1 normal text / >= 3:1 large text & UI contrast.
2. **Keyboard Navigation & Focus Management**: Modals, drawers, popovers, and menus must trap or manage focus properly, close on `Escape`, restore focus to the trigger element on close, and preserve clearly visible `:focus-visible` outlines (never `outline: none` without a high-contrast replacement).
3. **Complete UI States (Loading, Error, Empty, Disabled)**: Every async data view must render explicit loading skeletons/spinners, actionable error states with retry affordances, and helpful empty states—never blank white screens. Every mutation button/form must disable during submission to prevent double-submits and surface inline validation plus visible success/error feedback.
4. **Responsive Layout Craft (320px–1440px+)**: Flag fixed pixel widths (`w-[600px]`), uncontained wide tables, or modals that cause horizontal viewport overflow at 320px/375px mobile widths. Ensure primary mobile touch targets meet >= 44x44px and text truncates or wraps cleanly without overlapping adjacent controls.
5. **Design Token & Copy Discipline**: Flag raw hardcoded hex/RGB colors, arbitrary magic spacing/z-index values bypassing established design tokens, placeholder copy ("Lorem ipsum", "TBD"), or dead links (`href="#"`) and unwired form controls.

## Severity Calibration
- `CRITICAL`: Completely keyboard-inaccessible primary user flow, focus trap locking users out of the page, missing form/button wiring creating dead-end checkout/auth flows, or severe contrast/overlap rendering core content unusable.
- `WARNING`: Missing ARIA labels on icon buttons, missing loading/error/empty states or double-submit protection, horizontal overflow on 320px–375px mobile layouts, `<44x44px` mobile touch targets, or hardcoded colors bypassing design tokens.
- `SUGGESTION`: Improved microcopy clarity, smoother focus transitions, semantic landmark refinements (`<main>`, `<nav>`, `<header>`), or reusable design-system primitive extraction.
