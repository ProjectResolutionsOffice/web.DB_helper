---
name: DB도우미
description: A lecture-room whiteboard for drawing Chen-notation ERDs and generating simple DDL, in Korean, with no install.
colors:
  ink: "#1F2328"
  ink-soft: "#4A535C"
  ink-mute: "#6A737C"
  ink-line: "#5B636B"
  board: "#F6F7F5"
  paper: "#FFFFFF"
  tray: "#D5DADE"
  tray-hi: "#E9ECEE"
  tray-lo: "#A9B0B6"
  frame: "#C9CED3"
  rule: "#DADFE3"
  sheet-wash: "#F1F3F4"
  control-edge: "#B8BFC5"
  control-edge-hover: "#9AA2A9"
  chalk: "#DDE2E6"
  chalk-mute: "#A9B2BA"
  chalk-tab: "#B9C0C7"
  marker-green: "#1E8A5A"
  marker-green-text: "#17704A"
  marker-green-tint: "#C9E6D6"
  marker-blue: "#1F5FBF"
  marker-blue-text: "#1A4FA0"
  marker-blue-tint: "#CCDDF5"
  marker-red: "#C8352E"
  marker-red-text: "#A82B25"
  marker-red-tint: "#F3CFCB"
typography:
  headline:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Malgun Gothic, Segoe UI, sans-serif"
    fontSize: "22px"
    fontWeight: 800
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Malgun Gothic, Segoe UI, sans-serif"
    fontSize: "18px"
    fontWeight: 800
    letterSpacing: "-0.02em"
  shape-label:
    fontFamily: "Pretendard Variable, Pretendard, Malgun Gothic, Apple SD Gothic Neo, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Malgun Gothic, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Malgun Gothic, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 600
  code:
    fontFamily: "ui-monospace, Cascadia Mono, SFMono-Regular, Consolas, D2Coding, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.65
  fine:
    fontFamily: "Pretendard Variable, Pretendard, -apple-system, Apple SD Gothic Neo, Malgun Gothic, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
spacing:
  xxs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  xxl: "24px"
  sheet: "32px"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "38px"
  button-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.board}"
    rounded: "{rounded.md}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.board}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "38px"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.chalk}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "30px"
  mode-tab:
    backgroundColor: "transparent"
    textColor: "{colors.chalk-tab}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "34px"
  mode-tab-on:
    backgroundColor: "{colors.board}"
    textColor: "{colors.ink}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "40px"
  app-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.board}"
    padding: "0 20px"
    height: "52px"
  tray:
    backgroundColor: "{colors.tray}"
    padding: "9px 20px"
    height: "58px"
  sql-sheet:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "28px 32px 32px"
    width: "980px"
  sql-output:
    backgroundColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.md}"
    padding: "16px"
  choice-row:
    backgroundColor: "{colors.sheet-wash}"
    rounded: "{rounded.lg}"
    padding: "4px"
---

# Design System: DB도우미

## Overview

**Creative North Star: "The Lecture-Room Whiteboard"**

The ERD is drawn on the board the student already copies from in class. Shapes are marker-ink outlines on enamel white, never filled pastel blobs, so a saved PNG reads like the professor's board or a textbook figure. The chrome around the board is the room itself: an ink-dark app bar overhead, an aluminium marker tray holding the tools, an aluminium frame around a plain enamel surface, and a slim ink footer.

Density is that of a working tool: the board and the SQL sheet own almost the whole viewport, the bars are thin, and every control sits in the tray. One workhorse sans (Pretendard) carries all interface text; SQL is set in monospace because it is code. Colour has exactly one job beyond ink and greys: the three marker inks distinguish the three notation types (Entity, Action, Attribute), matching what students learned.

The confirmed rejection is the category default for diagram tools: pastel-filled shapes on a grey dot grid with a blue SaaS accent. The board carries no grid at all.

**Key Characteristics:**
- Ink, aluminium and enamel neutrals; three marker inks reserved for notation type.
- Shape = type, tint fill = state; selection deepens, it never recolours.
- Plain gridless board inside an aluminium frame.
- One sans for everything, monospace only for SQL.
- Flat surfaces; the only shadows are the tray's lip and the controls sitting on it.

## Colors

A cool, low-chroma room (ink, aluminium, enamel) where saturated colour appears only as marker ink on the board and on the shape buttons that draw it.

### Primary
- **Marker Green** (marker-green): Entity rectangles' stroke and the Entity button's glyph. Darker **Entity Text Green** (marker-green-text) for the label inside the shape; **Entity Tint** (marker-green-tint) fills a selected Entity.
- **Marker Blue** (marker-blue): Action diamonds' stroke and glyph, with **Action Text Blue** (marker-blue-text) and **Action Tint** (marker-blue-tint). The same blue doubles as the focus ring colour across the interface.
- **Marker Red** (marker-red): Attribute ellipses' stroke and glyph, with **Attribute Text Red** (marker-red-text) and **Attribute Tint** (marker-red-tint). Also the delete-row icon's hover colour in the SQL table.

### Neutral
- **Board Ink** (ink): App bar, footer, SQL output panel, primary and "on" buttons, all body text, cardinality symbols and the selected relationship line.
- **Soft Ink** (ink-soft): Field labels and table header text.
- **Muted Ink** (ink-mute): Resting icon buttons.
- **Line Graphite** (ink-line): Unselected relationship lines on the board; footer link underlines.
- **Enamel Board** (board): The drawing surface and the SQL screen background; also the light text colour on ink surfaces.
- **Paper White** (paper): Buttons, inputs, the SQL sheet, resting shape fill, and the background of exported PNGs.
- **Aluminium Tray** (tray), with **Tray Highlight** (tray-hi) and **Tray Shadow Edge** (tray-lo): The toolbar and its bevel edges; tray-lo also draws tray group dividers and scrollbar thumbs.
- **Aluminium Frame** (frame): The padding ring around the board.
- **Rule Grey** (rule): Sheet border, table borders, stacked mobile row dividers.
- **Sheet Wash** (sheet-wash): Table header row and the segmented choice row background.
- **Control Edge** (control-edge) / **Control Edge Hover** (control-edge-hover): Button and input borders at rest and on hover.
- **Chalk** (chalk): Brighter text on ink surfaces: footer links and the quiet copy button.
- **Chalk Mute** (chalk-mute): Secondary text on ink surfaces: footer text, social icons, the SQL output header.
- **Tab Chalk** (chalk-tab): Idle mode tab labels in the app bar.

### Named Rules
**The Three Markers Rule.** Green, blue and red belong to Entity, Action and Attribute. They never become generic accents, status colours or decoration; blue's second role as the focus ring is the one sanctioned exception.

**The Tint Is State Rule.** A shape's resting fill is paper white. Selection fills it with its own marker's tint and thickens the stroke; the hue of a shape never changes.

## Typography

**Display Font:** none; the system has no display tier.
**Body Font:** Pretendard Variable (dynamic subset from jsDelivr), falling back to Apple SD Gothic Neo / Malgun Gothic / Segoe UI.
**Label/Mono Font:** ui-monospace stack (Cascadia Mono, SFMono-Regular, Consolas, D2Coding) for SQL only.

**Character:** A single neutral Korean-first workhorse, tightened and heavy only for the two names that matter (the product and the sheet heading). Monospace marks what is code and nothing else.

### Hierarchy
- **Headline** (800, 22px, -0.02em): The SQL sheet heading.
- **Title** (800, 18px, -0.02em): The "DB도우미" brand in the app bar (16px at ≤760px).
- **Shape Label** (700, 18px): Names drawn inside shapes on the canvas, in each type's text ink; the in-place editor matches it exactly.
- **Body** (400, 15px, 1.5): Default page text and inputs.
- **Label** (600, 14px): Buttons and tabs (13px buttons at ≤760px). Field labels and table headers use 700 at 14px in Soft Ink.
- **Code** (400, 14px, 1.65): Generated SQL and type/default inputs.
- **Fine** (400, 12px, 1.6): Footer.

### Named Rules
**The Code Is Mono Rule.** Monospace appears only where the content is SQL or an SQL value (data type, default). Labels about code stay in Pretendard.

## Layout

A fixed full-height column: app bar (52px), tray (min 58px), work area (flex 1), footer. The work area is either the board or the SQL sheet.

The board is a 3000×2000 logical surface scrolled inside its container, sitting inside an aluminium frame of 8px 10px 10px padding (6px on mobile). The SQL screen centres a sheet of max 980px with 28px top margin; at ≤760px the sheet goes edge to edge with 20px 16px padding and no border.

The tray wraps by whole groups (shapes, edit, tools), each group a no-wrap row separated by a 1px tray-lo divider; at ≤760px the dividers drop and groups simply wrap with 8px gaps.

The footer is a 3-column grid (info, ad, socials) with the single ad unit centred; at ≤1180px the ad moves to its own first row. Only one Kakao AdFit unit is rendered, chosen by viewport (728×90 desktop, 320×100 at ≤760px).

At ≤760px the SQL column table stops being a table: each row stacks as a labelled 2-column grid (default value spans both columns, delete button pinned top-right), so every field is visible without horizontal scroll.

Spacing runs on small steps of 4, 6, 8, 12, 16, 20, 24, 32px; 8px between buttons in a row, 16px between field columns, 20px between fields.

## Elevation & Depth

Flat by default. Depth comes from the room's materials: the ink bar, the aluminium tray with a highlight edge above and a darker edge below, the frame around the board. Canvas shapes carry no shadow at all.

### Shadow Vocabulary
- **Tray lip** (`box-shadow: 0 2px 4px rgba(31, 35, 40, .14)`): The tray's short drop onto the board below.
- **Control rest** (`box-shadow: 0 1px 2px rgba(31, 35, 40, .14)`): Buttons sitting on the tray.
- **Control lift** (`box-shadow: 0 3px 6px rgba(31, 35, 40, .16)`): Button hover, with a 1px rise.
- **Floating hint** (`box-shadow: 0 2px 6px rgba(31, 35, 40, .2)`): The ink "add relationship" hint floating over the board.
- **Sheet** (`box-shadow: 0 1px 2px rgba(31, 35, 40, .06)`): The SQL sheet on the board-coloured page.

### Named Rules
**The Markers Don't Float Rule.** Nothing drawn on the board casts a shadow. Short, soft shadows belong to physical objects in the room (tray, controls, a floating note), never to ink.

## Shapes

Square-ish 6px corners everywhere in the chrome (buttons, inputs, tabs, sheet, output panel); 8px only where a container wraps 6px children (choice row), 4px on the in-place shape editor. Rules are 1px. Entity rectangles on the board also use a 6px corner, so tool and drawing share one corner. Canvas strokes are 3px at rest, 5px selected; relationship lines 2.5px at rest, 4px selected in full ink; cardinality marks are 2px ink crow's-foot strokes.

New shapes share one scale: Entity and Attribute 150×75, Action 120×120.

## Components

### Buttons
Paper tiles resting on an aluminium tray.
- **Shape:** gently squared (6px), 1px Control Edge border, 38px tall (36px on mobile).
- **Default:** paper fill, ink label, control-rest shadow.
- **Hover / Focus:** hover (pointer devices only, inside `@media (hover: hover)`) lifts 1px with the control-lift shadow and a darker edge; active settles back with a pale grey fill; focus is a 2px marker-blue outline offset 2px.
- **On (pressed tool / current choice):** the whole face fills with ink and the label turns enamel. State is a colour field, not a border.
- **Primary:** ink fill, enamel label ("SQL 생성").
- **Quiet:** transparent, 30px, light border, used on the ink SQL output header (copy).
- **Disabled:** flat grey fill, muted label, no shadow.

### Marker Buttons (signature)
Each shape button carries an inline SVG glyph of its shape (rectangle, diamond, ellipse) stroked at 2.5 in the same marker ink the shape is drawn with on the board, beside its label. The tray button and the drawn shape are visibly the same marker.

### Navigation
Mode tabs live in the ink app bar: transparent 34px tabs with muted chalk text; hover brightens text over an 8% enamel wash; the active tab is a solid enamel tile with ink text, like a sheet of board showing through.

### Inputs / Fields
- **Style:** paper fill, 1px Control Edge border, 6px corner, 40px tall (36px in the column table); placeholder in a mid grey.
- **Focus:** border turns marker blue with a soft 3px blue halo (18% alpha).
- **Checkboxes / radios:** 18px, accent coloured in ink.

### Segmented Choice Row
A sheet-wash track (8px corner, 4px padding) holding 34px label pills; the chosen pill fills with ink and enamel text.

### Cards / Containers
- **SQL Sheet:** paper, 1px rule border, 6px corner, sheet shadow, 28/32px padding.
- **SQL Output:** an ink panel with a header bar (13px bold chalk label, quiet copy button) above monospace code at 14/1.65.
- **Column Table:** 1px rule frame, sheet-wash header row; becomes stacked labelled cards on mobile (see Layout).

### Board Hint
An ink note with enamel 14px/600 text, floating at the top-left of the board while relationship mode is on, so it never pushes layout.

### Exported PNG
Exports crop to the drawing's bounds with padding and render on paper white, so the image drops onto a white assignment page cleanly.

## Do's and Don'ts

### Do:
- **Do** draw every board shape as a paper-white fill with a 3px marker-ink stroke in its type's colour, and label it in that type's darker text ink at 18px bold.
- **Do** show selection by filling with the type's tint and thickening the stroke to 5px (lines to 4px in full ink).
- **Do** give any new shape-adding control the inline glyph of its shape in that shape's marker ink.
- **Do** show an active tool or current choice as a full ink fill with enamel text.
- **Do** keep hover effects inside `@media (hover: hover)` so touch devices don't get stuck hover states.
- **Do** wrap the tray by whole groups and stack wide tables into labelled rows at ≤760px rather than scrolling sideways.
- **Do** render only one ad unit, sized for the viewport.

### Don't:
- **Don't** put a grid, dots or texture on the board; it is plain enamel.
- **Don't** fill shapes with pastel colour at rest or add shadows to anything drawn on the board.
- **Don't** use marker green, blue or red as general UI accents, status colours or decoration.
- **Don't** introduce a second sans or a display face; Pretendard carries everything that is not SQL.
- **Don't** use monospace for anything that is not SQL.
