# Design

How Can Someone Bring looks, sounds and behaves. This is the one place for design rules.

- Exact color values live in `src/app/globals.css`, shared button and input styles in `src/components/ui.tsx`. This file says when to use them.
- If a rule here and the code disagree, say so and fix one of them. Don't copy rules into other docs.

## Vibe

**Check every change against this.** Exclusive, hot-girl New York. Queer and alt-leaning: a Ridgewood dinner with candles and natural wine, Hell's Kitchen gays with a martini kit. Confident, in-the-know, a little camp, never trying too hard.

- **Exclusive in tone, never in friction.** Guests still claim in two taps with no account.
- **Mood reference:** the party app Lettuce. Keep our own identity, don't copy it.
- **Ask for real things.** Use specifics a host would really ask for: the good cheese, dirty martini olives, natural wine, tinned fish, a bouquet. Not suburban-potluck items (folding chairs, chores, paper plates) or cringe filler ("the gossip", "a playlist with range").
- **Avoid** slang that dates fast ("ate", "slay", "brat"), rainbow/pride clichés, and stereotypes that punch down.
- **When a request pulls away from this,** say so and suggest the on-vibe version.

## Identity: "Bands", After dark

A near-black page with cool white text, chartreuse buttons, and bright full-width category bands with dark text. Refined but friendly. Dark only: there is no light mode.

Signature details, worth protecting:

1. **The header is a sentence.** "Jules's hosting Sunday dinner at 7pm. Can someone bring tinned fish, natural wine or dessert?" Connecting words are `text-faint`, the party title is `text-ink`.
2. **Marker underline.** Open items in that sentence get a neon underline in their category's color (`.marker` with `--hl`). No stickers in headlines.
3. **The big number.** "11 still needed", in the sans, next to guest initials.
4. **Category bands.** Edge to edge on phones, rounded cards on wider screens. Every band is open, in one continuous scroll.
5. **The wordmark.** "can someone bring?" in lowercase display type, with the `?` in the hot accent.

## Color

Use tokens, never hex values in components.

| Token | Use for |
|---|---|
| `bg-bg` | The page, bottom sheets |
| `bg-surface` | Inputs, cards, icon buttons, menus |
| `text-ink` / `text-muted` / `text-faint` | Main text / supporting text / placeholders and dimmed headline words |
| `border-hair` | Hairlines and borders on dark |
| `bg-pill` + `text-pill-ink` | The primary action on the dark page (chartreuse) |
| `bg-ink` + `text-pill-ink` | Floating bars and toasts. White, not chartreuse, so they don't disappear over the chartreuse band |
| `bg-accent` + `text-accent-ink` | The hot accent as a fill: the host's "Copy sign-up link" button, the plus on floating bars. Never white text on it |
| `text-accent` / `border-accent` | The wordmark `?`, errors, delete, small "add more" text links, and the left rule on notices |
| `bg-cat-*` | Category bands, through `CARD_BG` in `src/lib/colors.ts`. Also dashboard party cards, selected options, guest initials, the color picker and the login notice |
| `text-cat-ink` / `text-cat-muted` / `border-cat-hair` | Text and hairlines on a band |

- **Band order by position:** chartreuse, pink, periwinkle, mint, tangerine (`yellow`, `pink`, `blue`, `mint`, `tomato` in code). Hosts can override per category.
- **Buttons on a band** are near-black with white text (`bg-cat-ink text-white`), or outlined with `border-cat-hair`.
- **Contrast:** every text color is 4.5:1 or better against its background.

## Type: "Club flyer"

- **Display:** Special Gothic Condensed One (`font-display`) for headlines, page titles, category names and the wordmark.
- **Sans:** Hedvig Letters Sans for everything else, including big numbers.
- **No serif, no cream.**
- **One weight each.** `font-synthesis: none` is set, so never use `font-bold`, `font-semibold` or `font-extrabold`. Build hierarchy with size, display vs sans, and ink vs muted.
- **Display runs narrow.** Set it about 1.3x larger than a normal face, with no negative tracking.

Sizes in use. Pick from these before adding a new one:

| Size | Use for |
|---|---|
| 46 to 50px display | Page headlines (home, login, not found) |
| 38px display | The guest page's header sentence |
| 31 to 32px display | Category names, section and sheet titles |
| 22px display | Wordmark |
| 60px sans, `tabular-nums` | The big number |
| 16px sans | Inputs (never smaller, or iOS zooms in), large buttons |
| 14 to 15px sans | Body text, small buttons |
| 13px sans | Labels, counts |
| 11 to 12px sans | Initials and captions inside floating bars only |

## Shape and layout

- **Mobile web first.** Design every screen at 375px wide, then scale up. Nothing scrolls sideways.
- **Corners:**

| Radius | Use for |
|---|---|
| 12px (`rounded-xl`) | Inputs, icon buttons, toasts |
| 16px (`rounded-2xl`) | Floating bars, dropdown menus |
| 20px | Cards, and bands on wider screens |
| 24px | Bottom sheets (top corners only on phones) |
| Pill (`rounded-full`) | Actions. Also small round things: initials, color swatches, the sheet handle |

- **No boxes inside boxes.** Separate items with hairlines and tints.
- **Shadows** only on things that float: bars, toasts, menus, bottom sheets.
- **Safe areas:** respect `env(safe-area-inset-*)` with the `pb-safe` and `bottom-safe` classes.

## Components

Reuse these before making something new:

- **Buttons and inputs:** `ui` in `src/components/ui.tsx` (`pill`, `pillOutline`, `pillSmall`, `ghost`, `iconBtn`, `input`, `card`).
- **One primary action per screen.** Anything else is outlined, ghost or a text link.
- **Tap targets** are 44px or taller. This is a strong default, not absolute: the 36px "I'll bring it" pills are deliberate, so leave them. If 44px would visibly hurt a compact row, raise it as a tradeoff.
- **No hover-only UI.** Press feedback is a slight shrink (`active:scale-[0.98]`, or `active:scale-95` on small controls).
- **Destructive actions** ask for a second tap in place. Never `confirm()`, `alert()` or `prompt()`: iOS can silently block them.
- **Icons:** drawn line icons from `src/components/icons.tsx`. Never emoji or unicode glyphs.
- **Stickers:** `<Sticker name="pie" />`, Microsoft Fluent 3D emoji, the only illustration (photos have their own rule). They belong on categories, templates and sheets, always beside visible text. Add new keys in `src/lib/stickers.ts` and check the URL returns 200.
- **Photos:** one per page at most, on marketing pages only (the homepage for now). Direct flash, near-black background, hands and objects, no faces. No stock. Never in a box: edges fade into the page (`.photo-fade`), and text only overlaps the faded part. Files live in `src/images/`, shown with `next/image`.
- **Motion:** short and functional, using `animate-sheet-up`, `animate-fade-in` and `animate-pop-in`. Any new animation also needs turning off under `prefers-reduced-motion`.

## Copy

- **Keep it minimal.** One line per idea, one status line, one primary action. Cut explainers.
- **Plainest label wins.** Mark optional fields "(optional)" instead of explaining them.
- **Vocabulary:** it's a "party", or "the list" for the items. Never a "sheet" or "signup sheet" in anything a user reads. "Sheet" is fine in code.
- **Voice:** warm, plain and sure of itself. "The table is set. Just bring yourself."
- **No** em dashes, emoji, or filler ("Heads up", "Totally fine"). Separate details with "·".
- **Never promise what isn't built.**

## Before you ship a screen

- [ ] Does it fit the vibe, down to the example items?
- [ ] Does it work at 375px, with the keyboard open if there's a form?
- [ ] Is there one clear primary action?
- [ ] Are all colors tokens, and all icons from `icons.tsx`?
- [ ] Can any line of copy go?
