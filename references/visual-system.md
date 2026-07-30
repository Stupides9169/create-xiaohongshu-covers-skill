# Xiaohongshu Cover Visual System

Use this reference before writing a render spec and again during visual inspection.

## Canvas And Safe Area

- MUST render exactly 1080 x 1440 pixels at a 3:4 ratio.
- MUST keep the main title, subtitle, and essential metadata inside an 86-pixel safe area on every side.
- MUST keep decorative icons inside the canvas and outside the title's reading path.

## Shared Visual Language

- MUST use a warm-white paper background with a subtle gray 54-pixel grid and restrained grain.
- MUST use near-black, warm white, neutral gray, and saturated red `#ff4f55`.
- MUST use a bold Chinese sans-serif stack: PingFang SC, Hiragino Sans GB, STHeiti, Microsoft YaHei, then sans-serif.
- MUST keep letter spacing at 0.
- MUST make the title the first visual signal at 25% preview scale.
- MUST use two to four content-related app icons, brand marks, or generic subject icons. NEVER fill empty space with unrelated decoration.

## Fixed Header Branding

- MUST place exactly one decorative label at the upper left: `干货分享`, `Agent开发现场`, or `团队有话说`.
- Select the label from the complete source's primary angle: practical knowledge uses `干货分享`, Agent building and engineering uses `Agent开发现场`, and team viewpoints or collaboration uses `团队有话说`.
- MUST place the bundled TranFu brand logo at the upper right in its original red and preserve its aspect ratio.
- Keep the same label and logo in both variants.
- NEVER place a ratio, date, issue number, badge, alternate wordmark, or other content in the upper-right header area.
- Treat the header logo as fixed brand identity, not as one of the two to four content-related decorative icons.

## Fixed Footer Branding

- MUST place the exact text `关注望船夫，持续更新AI干货` at the lower left in both variants.
- Keep the footer text visually subordinate to the title and preserve the short rule above it.
- MUST leave the lower-right corner empty with no dimensions, safe-area note, date, page number, handle, badge, or other small text.
- Treat the footer as fixed brand copy; never derive or customize it from the source.

## Decorative Icons

- Prefer named apps and brands from the article. Use a compact official mark from an official brand site, press kit, or product page when available.
- Check official usage terms first. If they prohibit modification, texture, reduced opacity, or the required doodle treatment, use a related generic subject icon instead.
- If the source has no suitable app or brand, use a generic icon tied to a concrete article subject.
- MUST preserve the core silhouette of a brand mark while removing its formal presentation and brand color.
- MUST render every icon in deep gray `#454545` with 20% to 28% opacity, a slight rotation, and a one-to-two-pixel offset duplicate that gives the edge a doodled print quality.
- MUST keep each icon at or below 44 pixels in width and height, approximately four percent of the canvas width.
- MUST place icons directly on the warm-white background with no white backing, card, plate, caption, or torn-paper sticker.
- MUST keep every icon visibly subordinate to the title and optional supporting image.
- MUST use distinct marks rather than repeating one logo to fill the minimum count.
- NEVER restore generic circles, waves, ticks, or underline strokes as standalone decoration.

## Copy And Type

- Prefer 10-22 Chinese characters across one to three lines.
- Keep every explicit title line within approximately 10 full-width visual units.
- MUST use a main-title size between 72 and 120 pixels after fitting.
- Keep the subtitle materially smaller than the title.
- MUST highlight one continuous semantic phrase in red in both covers.
- Break lines by meaning. NEVER strand punctuation or split a product name.

## Supporting Image

- Treat the image as optional.
- MUST keep it at or below 25% of the canvas area.
- MUST crop with `object-fit: cover`; NEVER distort aspect ratio.
- MUST keep it away from the title's reading path.
- Use a small clipped-window or taped-photo treatment.
- Reject a design when the image becomes the first visual signal.

## Layout A: `center-torn-paper`

- MUST center one large irregular black paper panel.
- MUST set two or three compact title lines inside the panel.
- Place optional imagery near the upper-right panel edge.
- Put a short subtitle beneath the panel.
- Place decorative icons only in the open paper around the panel.
- Keep the composition dense in the center with deliberate open paper around it.

## Layout B: `offset-labels`

- MUST build the title from staggered black labels or one asymmetric black structure.
- MUST change title alignment or line breaks from Layout A.
- Place optional imagery toward a different edge, normally lower-right.
- Change decorative-icon order, position, or rotation from Layout A.
- Preserve the same grid, palette, font family, and doodled icon treatment.

## Pair Difference Rule

The two covers MUST differ in at least two of these dimensions:

1. Title line breaks or alignment.
2. Dominant black shape.
3. Supporting-image placement.
4. Decorative-icon order, position, or rotation.

The layouts already provide a different dominant shape. Ensure the title arrangements also differ. A color-only change fails.

## Visual Inspection

Inspect both PNGs at full size and at approximately 25% preview scale.

- Confirm the canvas is not blank and the intended supporting image renders when used.
- Confirm every Chinese and Latin glyph renders correctly.
- Confirm no title, subtitle, image, metadata, or decoration overlaps incoherently.
- Confirm core text stays inside the 86-pixel safe area.
- Confirm the title remains immediately readable at preview scale.
- Confirm the red phrase supports hierarchy rather than coloring arbitrary fragments.
- Confirm the upper-left label is exactly one of the three approved labels and suits the source's primary angle.
- Confirm the red TranFu logo appears cleanly at the upper right with no competing header content.
- Confirm the lower-left footer reads exactly `关注望船夫，持续更新AI干货` in both covers.
- Confirm the lower-right corner contains no small text or metadata.
- Confirm optional imagery stays subordinate and does not cover text.
- Confirm each cover contains two to four small content-related icons in deep gray at low opacity.
- Confirm decorative icons have a slightly imperfect doubled edge, no brand color, and no white backing plate.
- Confirm decorative icons do not overlap text, supporting imagery, or each other.
- Confirm both covers belong to the same system and pass the pair difference rule.
- Confirm no unintended browser UI, scrollbar, debug message, or temporary path appears.

All available checks MUST pass before returning `XHS_COVER_PAIR`. When the runtime has no local-image viewer, the parent Skill MUST disclose `visual inspection unavailable` and MUST NOT claim that these checks passed.
