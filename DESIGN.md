# DESIGN.md: The Party Porch

Written in the [Awesome DESIGN.md](https://github.com/voltagent/awesome-design-md) format
(9 sections) so any coding agent can build pages that look like ours. It applies the shared
design rules (owner's master rules file, kept with the project files as `design-rules/DESIGN-RULES.md`)
to The Party Porch's own brand. Tokens live in the `<style>` block of `index.html` and in
`assets/subpage.css` (loaded by every page in `experiences/` and `areas/`).

## 1. Visual Theme & Atmosphere

It has to feel like a party (owner, 2026-12-11: "it needs to feel like a party still").
Backyard party energy, kept tidy: a full-width real party photo, a round playful heading font,
and the logo's coral, gold and navy used generously as color blocks. Parents should feel two
things in the first second: "this looks fun" and "these people will show up on time".
Fun comes from real photos, bold color, round type and colorful emoji. Organized, but never plain.

- **Real party photos sell.** Every major section leads with a real Party Porch photo or a
  simple drawn icon. We never show stock photos or placeholder graphics as if they were ours.
- **Playful hero (owner, 2026-12-30: "could be more fun"):** the real blaster, cut out of our own
  photo, breaks out of a gold shape above our real bunkers, with foam darts floating around it.
  One headline and one button ("Book a party"). Tapping the blaster fires a dart. No badges, no
  paragraph, no second button, no carousel arrows. Details in section 10.
- Secondary info (Oak Forest home base, overnight vs refereed, delivered and picked up) sits
  directly below the hero.

## 2. Color Palette & Roles

| Token | Hex | Role |
| --- | --- | --- |
| `--navy` | `#12263A` | Headings, dark sections (booking, service areas, footer), secondary button |
| `--navy2` | `#1B3652` | Secondary button hover |
| `--coral` | `#FF5A5F` | Brand coral from the logo. Decorative only (never under white text: 3.0:1 fails) |
| `--coral-d` | `#D6363C` | Primary button fill (white text 4.7:1), icons, list markers, emphasis words |
| `--coral-dd` | `#BD2C32` | Primary button hover |
| `--coral-text` | `#C9363B` | Links and coral text on cream or white (4.9:1) |
| `--coral-soft` | `#FFE9E6` | Checked add-on rows, input focus ring |
| `--gold` | `#FFB703` | Small accents: square list markers, focus ring on navy, area list headings on navy |
| `--cream` | `#FFF8F0` | Page background (brand color; see waivers in section 9) |
| `#FFFFFF` | white | Alternate sections and cards |
| `--ink` | `#1D2733` | Body text |
| `--muted` | `#5C6B7A` | Secondary text (5.2:1 on cream) |
| `--line` | `#E7DED3` | Borders and dividers |

Party color blocks (tints of the logo colors) are allowed and wanted: experience cards rotate
coral tint `#FFE9E6`, gold tint `#FFF1CC` and sky tint `#E4EEF8`; the "More than just birthdays"
section sits on gold tint; the featured Nerf card and the booking section are navy; the hero
emphasis words and step numbers are gold. Gold text only on navy or photos (never on white).
Coral is still the only button color. Experience tiles are bright two-color gradients, each its own color (snack coral-to-gold, water
aqua-to-blue, photo booth purple, flower pink, yard games green-to-gold, soft play gold-to-pink,
bounce slate blue, movie night deep purple, custom packages navy), white text. Why-us cards use
coral, sky, gold and mint tints; the 3 steps are solid coral, blue and purple. No gradient text,
no colored glow shadows, no radial "party lights".

Confetti (owner's references: bonjourfete.com, jahwow.com): a light confetti pattern (coral,
gold, aqua, purple, green, pink bits) on the pink and gold sections, via the `.confetti` class.
No scalloped edges (owner tried them 2026-12-11 and said they look odd).

## 3. Typography Rules

- **Headings: Fredoka** (Google Fonts, weights 500-700). Round and playful, it matches the
  rounded "Porch" lettering in the logo. Loaded on every page with `display=swap`.
- **Body: system font stack** (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, ...`),
  so text and the booking form render instantly on phones. The script lettering lives in the logo only.
- h1 `clamp(2.5rem, 5.4vw, 4.3rem)`, weight 700. On phones `clamp(2.2rem, 10.5vw, 2.7rem)`.
  The emphasis phrase in the hero is gold (`<em>`).
- h2 `clamp(1.85rem, 3.2vw, 2.6rem)`, weight 600.
- h3 1.25rem, weight 600.
- Body 1.0625rem (1rem on phones), line-height 1.6, 62-68 characters per line.
- `text-wrap: balance` on headings, `text-wrap: pretty` on paragraphs and list items.
- Prices use `font-variant-numeric: tabular-nums`.
- No kicker or eyebrow labels above headings.

## 4. Component Stylings

- **Primary button:** coral-d fill, white bold text, 12px radius, min height 48px, soft shadow
  on light backgrounds and a plain dark shadow on navy. Presses to 0.97 on click.
  Labels are plain: "Book a party", "Check your date", "Send my booking request".
  No emoji, no arrows (they render as emoji on iPhone).
- **Secondary action:** a text link with a 2px underline ("See Nerf party pricing", "or text us").
  The only second filled button is "Text us" in the phone quick-action bar.
- **Experience cards:** 18px radius, no border, filled with a rotating coral, gold or sky tint.
  Its emoji sits beside the title, then one sentence, then
  "Learn more". Nerf Battles is the featured card: real photo plus a navy panel.
  Each card's icon is its emoji beside the title (no tile behind it). Plain coral text ("Add-on", "Bundle & save") replaces badges.
- **Lists:** CSS-drawn markers. Coral dots for what's included, gold squares for facts and
  "perfect for". Never ✓, 🎯 or other glyphs.
- **Prices:** the Nerf table in a bordered scroll box, add-ons as a two-column ruled list.
  Prices change only when the owner changes them on the live site.
- **Service areas:** plain link columns on navy, split into "Near our Oak Forest home base" and
  "Across Greater Houston". No chips.
- **Booking form:** a white card on navy. Inputs 46px tall, 10px radius. The estimate is a cream
  band with top and bottom rules (not a card inside the card).
- **FAQ:** bordered `details` rows with a drawn chevron.
- **Emoji (owner's choice, 2026-12-11, overrides the shared no-emoji rule for this brand):**
  colorful emoji are part of the Party Porch look, everywhere they were before: buttons
  ("🎉 Book a party", "📅 Book a party", "💬 Text us"), the cart, experience tiles, why-us cards,
  "perfect for", add-on prices, the booking form options and add-ons, the footer, and the big
  emoji above each experience and city page title. Decorative emoji next to text are `aria-hidden`.

## 5. Layout Principles

- Content width 1120px on the home page, 1040px on the experience and city pages, 24px side padding.
- Home page order: hero, "We bring the party to you" intro, what's included with photos,
  experiences, why families choose us, 3 steps, perfect for, pricing, booking form, service
  areas, FAQ, follow us, footer.
- One idea per section: a heading, a short paragraph, a visual.
- Numbers (1, 2, 3 in gold circles) only for the booking steps, a real sequence.
- Never show the same photo twice on one page.

## 6. Depth & Elevation

Mostly flat; borders separate things.
- Cards: border only; linked cards get a soft shadow and lift 2px on hover.
- Primary button: `0 1px 2px rgba(18,38,58,.12), 0 6px 16px rgba(214,54,60,.22)` on light
  backgrounds, `0 1px 2px rgba(0,0,0,.25)` on navy.
- The booking card is the only raised surface (it floats on navy).

## 7. Do's and Don'ts

Do:
- Use real Party Porch photos. We have four real Nerf photos (`assets/gallery/nerf-battles-1..4`).
- Keep the booking engine, waivers and prices working exactly as they are.
- Keep local place names (Oak Forest, Katy, Sugar Land) for search.
- Lead with delivery and drop-off.

Don't:
- Don't strip the emoji or the color to make it "cleaner"; the owner rejected the plain version (2026-12-11).
- No pills, badges or chips. No kickers. No glows, gradient text or gradient section backgrounds.
- No placeholder images shown as photos, and no "photos coming soon" notes on public pages.
- No em dashes in copy. No AI buzzwords or exaggerated claims.
- Never mention Better Monday or AI on the site.
- Never promise a referee or hosted battle beyond what the booking form already offers.
- No new prices or price changes unless the owner changes the live site.
- No hero carousels with arrows and dots; the hero enters once.

### Photo shot list (to replace the drawn icons with real photos)

Film or photograph every party. Wanted, landscape 4:3 and at least 1200px wide:
snack machines in use, water battle, photo booth with guests, flower wall at a party, yard games
in a backyard, soft play set, white bounce house set up, movie night screen after dark, and one
wide shot of a full custom package. When a real photo exists, give that experience card and page
a photo the same way Nerf Battles has one.

## 8. Responsive Behavior

- Breakpoints: 980px (two columns stack, hero photo moves under the headline), 680px (phones),
  700px (phone quick-action bar appears at the bottom; the header button hides so there is one
  "Book a party" per view).
- Hero on phones: headline, full-width button, then the photo.
- Tap targets at least 44px. Check every change at 390px and 1280px (and 320px for overflow).

## 9. Agent Prompt Guide

When building or changing a page:

1. Read this file and the shared rules file first. Change copy only where asked.
2. Use the tokens above; don't add colors or fonts.
3. Motion: the hero and the scroll story (section 10) are the two big moments. Everywhere else keep
   to small `transform` and `opacity` touches, about 300ms. Respect `prefers-reduced-motion`.
   No fade-in on every section.
4. Impeccable (github.com/pbakaus/impeccable): `npx impeccable detect --no-advisory <url>` on
   each changed page (`CHROME_PATH=/opt/pw-browsers/chromium` in a cloud container).
   Known waiver: `cream-palette`, because cream `#FFF8F0` is The Party Porch's brand background.
5. Taste skill (github.com/Leonxlnx/taste-skill, `skills/taste-skill/`): follow SKILL.md and run
   `scripts/copy-lint.mjs index.html --kind service` and
   `scripts/consistency.mjs <url> --page service --widths 1440,390 --profile <tmpdir>`.
6. Playwright: screenshot at 390px and 1280px, first screen and full page, and look at them.
7. Run the tests: `for t in tests/*.cjs; do node --test $t; done`.
8. Show the owner the screenshots and get an OK before merging. Merging to main publishes the
   site (GitHub Pages).

Example prompt: "Add a Movie Night photo to the experiences grid. Follow DESIGN.md: real photo
only, same card style as Nerf Battles, no badge, no emoji. Run Impeccable and screenshot at 390
and 1280."

## 10. Hero and scroll story (home page only)

Files: `assets/fun/fun.css`, `assets/fun/fun.js`, and the cutouts in `assets/fun/`. No libraries.

- **Cutouts** come from our own site photos (`nerf-battles-2` and `-3`): blasters, crate, sandbags,
  barrel. Gear only, never people, so the photo privacy rule is not in play.
- **Scroll story:** three full-screen scenes pinned while the visitor scrolls. DROP (sky blue, gear
  falls and bounces), BLAST (coral, darts knock the letters over), PARTY! (gold, confetti and
  add-on cards that link to their pages, then "Book a party"). One giant word and one short line each.
- **Still version first:** without JavaScript or with reduced motion the same scenes are plain
  stacked pictures. `fun.js` adds `.anim` only when motion is allowed.
- Animate only `transform`, `opacity` and `clip-path`. Never animate anything with a filter; the
  out-of-focus darts are already blurred inside `dart-blur.svg`.
- Keep words clear of the "Chat with Porchy" button (bottom left) and the phone button bar.
