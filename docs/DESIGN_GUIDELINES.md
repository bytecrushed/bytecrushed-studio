# ByteCrushed Studio — Design Guidelines

This document establishes the design, content, image-slot, and layout standards for all modules in **ByteCrushed Studio**. Every module and layout—current and future—must adhere to these principles.

---

## 1. Layout & Composition Principles

- **Deliberate Visual Hierarchy**: Every section must guide the eye clearly from eyebrow/label → primary display heading → supporting lead copy → primary action or content grid.
- **Purposeful Composition**: Avoid generic stacked "heading + paragraph + form" blocks. Use split-screen compositions, asymmetric 12-column grids, editorial reading measures (`max-width: 68ch`), layered surfaces, and card-based groupings where appropriate.
- **Consistent Container & Rhythm**: Align page sections to a shared container (`max-width: 1180px`, `padding: 0 1.5rem`) with generous vertical section rhythm (`4rem–6rem` on desktop, `2.5rem–3.5rem` on mobile).
- **Separated Layouts**: Modules separate core functionality/data (`shared/service.js`) from visual presentation (`layouts/*.js`).

## 2. Typography

- **Scale & Contrast**:
  - Display / Hero headings: `clamp(2.25rem, 4.5vw, 3.75rem)`, `line-height: 1.1`, `letter-spacing: -0.025em`, `font-weight: 700`.
  - Section headings: `clamp(1.5rem, 2.5vw, 2.25rem)`, `line-height: 1.2`, `letter-spacing: -0.02em`.
  - Lead / Subheadings: `1.125rem–1.25rem`, muted foreground, `line-height: 1.6`.
  - Body text: `1rem`, `line-height: 1.7`, comfortable measure (`60–72ch`).
  - Eyebrows / Metadata: `0.75rem`, uppercase, `letter-spacing: 0.08em`, `font-weight: 600`.
- **Font Inheritance**: Always use `--font-sans` and `--font-mono` from `theme.css`. Never hardcode unrelated font families.

## 3. Spacing & Whitespace

- Use consistent spacing steps (`0.5rem`, `0.75rem`, `1rem`, `1.5rem`, `2rem`, `3rem`, `4.5rem`).
- Allow content to breathe: cards should have `1.5rem–2rem` internal padding, grid gaps should be `1.5rem–2.5rem`, and form fields should have clear label-to-input (`0.4rem`) and field-to-field (`1.15rem`) separation.

## 4. Colour & Surface System

- **Theme Token Adherence**: Use semantic CSS variables exclusively (`--background`, `--foreground`, `--card`, `--muted`, `--accent`, `--primary`, `--primary-foreground`, `--border`, `--input`, `--destructive`).
- **Surface Layering**: Differentiate primary backgrounds from elevated cards (`--card` + subtle `1px solid hsl(var(--border))` + `--shadow-sm`) and muted alternating bands (`hsl(var(--muted) / 0.35)`).
- **Light & Dark Mode Parity**: Every layout and custom CSS rule must look intentional in both light and dark modes.

## 5. Image Slots (No Random Stock or Placeholder Images)

- **Named Image Slots**: Define explicit, named image slots in module manifests and data (e.g., `heroImage`, `locationImage`, `supportingImage`, `coverImage`, `featureImage`).
- **Slot Metadata**: Every slot specifies `label`, `aspectRatio` (e.g. `16/9`, `4/3`, `1/1`), `objectFit` (`cover` / `contain`), `objectPosition` (`center`), `recommendedSize`, and `required` (`true`/`false`).
- **Intentional Empty States**: Never populate default configs with random stock photography URLs. When an image slot is empty, render an intentional, subtle architectural frame (muted gradient/surface with a clean geometric mark or aspect-ratio container) — or gracefully omit optional slots if appropriate — so the site never looks broken or unfinished.
- **Preservation Across Layout Switches**: Switching layouts must **never** delete saved image slot assignments, even if the newly selected layout does not display a particular slot.

## 6. Content Presentation & Editable Fields

- **Business Content vs. UI Chrome**:
  - All business-specific copy (headings, subtitles, descriptions, about copy, contact details, button labels, footer text) must be stored as editable fields with **stable identifiers** (e.g., `heroHeading`, `heroSubtitle`, `bodyText`, `contactEmail`, `submitButtonLabel`).
  - Use clean Lorem Ipsum-style placeholder copy in default configurations (`config/defaults.json`) to demonstrate typography and layout without inventing business facts.
  - Functional UI labels (`Save changes`, `Submit`, `Search`, `Previous`, `Next`, `Enter your email`) remain consistent interface text and do not need to be editable.

## 7. Animation & Interaction

- **Subtle, Purposeful Motion**: Use smooth CSS transitions (`150ms–250ms cubic-bezier(0.22, 1, 0.36, 1)`) on buttons, links, cards, dropdowns, and modals.
- **Focus & Hover States**: Interactive elements must have clear hover feedback and accessible `:focus-visible` outlines using `--ring`.
- **Respect Reduced Motion**: Honour `@media (prefers-reduced-motion: reduce)`.

## 8. Responsive Design & Accessibility

- **Mobile-First Breakpoints**: Support mobile (`< 640px`), tablet (`640px–1024px`), and desktop (`> 1024px`) cleanly without horizontal overflow.
- **Semantic HTML**: Use `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<footer>`, proper heading hierarchy (`h1` once per page), `alt` attributes on all populated images, and `aria-label` on icon-only controls.

## 9. Design Quality Checklist

Before any module or layout is considered complete, verify:
- [ ] Strong visual hierarchy and deliberate composition (not a bare heading + form/paragraph).
- [ ] All business copy uses stable editable field IDs with Lorem Ipsum defaults.
- [ ] Image areas use named image slots with no random stock URLs and intentional empty states.
- [ ] Multiple distinct layouts share the same underlying data model.
- [ ] Switching layouts preserves all text, image slots, and settings.
- [ ] Owner management UI exposes content fields, image slot upload/replace/remove, and settings cleanly.
- [ ] Responsive across mobile, tablet, and desktop, and works in light and dark modes.
