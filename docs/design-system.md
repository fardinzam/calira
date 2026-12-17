# Calira landing page visual system

**Status:** Current design direction. This document describes the landing page in `src/app/page.tsx` and specifies its next accessibility and icon updates. It does not claim those updates are implemented.

## Visual character

Calira should feel clear, capable, and approachable. The page uses generous space, large direct headlines, warm paper surfaces, and a restrained moss-olive brand accent. Product illustrations show that a small catalog of apps can support many user-built workflows. Keep the presentation editorial and legible rather than filling every section with decorative UI.

## Color

| Role                     | Color     | Use                                                                                    |
| ------------------------ | --------- | -------------------------------------------------------------------------------------- |
| Brand / primary action   | `#626A2A` | Primary buttons, links, selected steps, labels, timeline markers, final call to action |
| Brand hover              | `#4C5420` | Hover state for moss-filled buttons                                                    |
| Main background          | `#FFFDF9` | Page, cards, and light button surfaces                                                 |
| Main text / dark surface | `#211B22` | Headings, primary text, secondary hero button, footer                                  |
| Body text                | `#625B65` | Explanatory copy                                                                       |
| Quiet text               | `#817781` | Captions, metadata, and low-priority labels                                            |
| Warm section             | `#F3F0EA` | Alternating section backgrounds and neutral cards                                      |
| Process background       | `#EBE8E2` | Slightly deeper neutral behind the white process cards                                 |
| Border                   | `#E8E2DA` | Rules and card boundaries                                                              |
| Olive panel              | `#E2E7CE` | Hero illustration frame and featured panels                                            |
| Light olive              | `#E9EDDA` | Selected rows and open FAQ surfaces                                                    |
| Olive detail             | `#AEB985` | Timeline line and small accents on dark surfaces                                       |
| Light text on olive      | `#EDF0DF` | Supporting copy in the final call to action                                            |
| Light focus ring         | `#FFFDF9` | Focus indication on olive or dark surfaces                                             |

The current CSS illustrations also use mint and peach washes. Keep those as illustration colors, not additional brand accents. App identifiers and run-status colors inside product views retain their meaning and need not be recolored moss olive. Check contrast whenever these colors are used for text; moss olive against the page background is about 5.7:1.

## Typography

- Keep the current system sans-serif stack; no custom font is loaded.
- Headlines are large, tightly tracked, and usually sentence case. The hero scales from about `3rem` to `5rem`; section headings scale from about `2.7rem` to `4.5rem`. Section headings use a lighter weight than before.
- Body copy stays around `1rem` to `1.125rem` with comfortable line height and constrained measure.
- Small uppercase labels use bold weight and wide tracking. Use them to orient readers, not as a substitute for a descriptive heading.

## Layout and spacing

- Use centered content with the existing `max-w-7xl` page grid. The hero copy is narrower, and the product preview is about `1120px` wide at most.
- Keep page gutters at `20px` on mobile and `32px` from the `sm` breakpoint.
- Keep generous section spacing: roughly `80–96px` on small screens and `96–128px` on larger screens. Use tighter spacing within cards and between related controls.
- Preserve the mix of centered opening/closing sections and left-aligned editorial sections. Two-column sections explain a point beside a product illustration; workflow examples use a timed selector and one card, while features use a grid.

## Components, surfaces, and illustration language

- Primary buttons are moss olive with white text. The dark secondary hero button remains ink with white text. Text links use moss color and a visible underline or bottom rule.
- Cards use warm paper or the warm-section background, modest corner radii, and borders where separation is needed. The capability section uses an open icon grid instead of cards. Reserve stronger shadows for the product-window illustration.
- The sticky header, moving app catalog strip, process timeline, rotating workflow example card, animated FAQ accordion, olive final call to action, and dark footer form the page structure.
- The catalog uses app names until a consistent set of SVG brand marks is chosen. Phosphor is for interface icons; integration marks should come from brand assets or a dedicated brand icon source.
- Product illustrations use recognizable app identifiers, connected workflow steps, mapping fields, and run results to show flexible composition. The current illustrations are code-rendered examples; final imagery and motion assets can be decided later. Do not present an illustrative workflow as a real captured run.
- Use [Phosphor](https://phosphoricons.com/) for interface icons. Default to its **regular** weight at about `20px`; use **bold** sparingly where an icon needs stronger emphasis. Keep icon color inherited from the surrounding text or control. Use app marks for integrations rather than substituting generic Phosphor icons for their identities. Give icon-only controls accessible names; hide decorative icons from assistive technology. The React package is [`@phosphor-icons/react`](https://github.com/phosphor-icons/react).

## Page rhythm

Keep the current progression: statement and primary action → large workflow-canvas preview → integration breadth → how composition works → workflow examples → capabilities → FAQ → olive call to action → dark footer. Alternate warm and light surfaces to separate topics. Let the product examples carry detail while the surrounding copy stays concise.

## Responsive behavior

- Stack hero buttons and content grids on narrow screens; expand to columns only when space supports them. Keep the example selectors below the title and the selected card below the selectors on narrow screens. The capability list uses a centered, narrow single column on small screens and three columns from the medium breakpoint.
- Use the existing mobile menu below `sm`; show the primary navigation from `md`. The product preview simplifies progressively: canvas sidebar appears at `sm`, and step settings appear at `lg`.
- Preserve readable line lengths and avoid clipping workflow labels or controls. A future interactive canvas will need touch and keyboard equivalents for drag-and-drop, beyond this landing-page design.

## Interaction and motion

- Keep hover feedback restrained: darken moss buttons to `#4C5420`, and retain clear text-link underlines. The mobile menu uses native disclosure behavior; FAQ buttons control one expanded answer at a time.
- **Keyboard focus specification:** Every interactive link, button, and menu summary gets a `2px` `#626A2A` focus-visible ring with a `2px` offset. Set the offset color to the surface directly behind the element. On olive (`#626A2A`) or dark (`#211B22`) surfaces, use a `2px` `#FFFDF9` ring with a `2px` offset in the local surface color. Do not rely on color alone to identify the focused control, and do not remove the browser outline until the replacement is present.
- The integration names move continuously to suggest a curated catalog. The workflow example selector fills a thin outline clockwise, then advances to the next card. Hovering over the active square pauses the outline and countdown; leaving resumes from the same point. Stop both animations and auto-advance for reduced-motion preferences. FAQ answers expand and collapse together when selection changes, while the plus makes a short 45° turn into an X. Keep hover transitions short and avoid automatic section-by-section reveal effects.
- In-page landing links scroll smoothly, except when reduced motion is preferred.

## What changed and what remains to implement

The color system uses moss olive and related light olive surfaces. The landing page uses a shorter hero, lighter headings, a moving integration strip, and a rotating example card. The app-connection section is warm, the process section is slightly deeper, and the examples section is white. The process cards remain white; capabilities sit in an open grid with small olive icons. Explicit keyboard focus styles and broader Phosphor icon use remain planned UI updates; the current page still uses text glyphs for its arrows, check marks, plus signs, and menu symbol.
