---
version: 1
slug: "plus-page-tsx"
primary_target: "plus_page.tsx"
related_targets: ["style.css","index.html"]
---

Scope: DB도우미 single app screen (ERD editor + SQL generator). Mode: Operate. Audience: DB 수업 학생, laptop browser, classroom/dorm daylight.

## Direction contract

THESIS: The ERD is drawn on the lecture-room whiteboard the student already copies from: shapes are marker-ink outlines on white, so the exported PNG reads like the professor's board / a textbook figure. Refuses the category default of filled pastel blobs on a grey dot grid with a blue SaaS accent.

OWN-WORLD: Enamel board white #F6F7F5 framed in aluminium #C9CED3; ink #1F2328 for shell, lines and text; marker green #1E8A5A Entity, blue #1F5FBF Action, red #C8352E Attribute. Pretendard as the single workhorse face; SQL in monospace (it is code). Square-ish 6px corners, 1px rules, short offset soft shadows only on buttons in the tray.

STORY: Student opens the page, recognises the board, picks a marker (Entity/Action/Attribute), draws, links, saves a clean PNG or copies SQL.

FIRST VIEWPORT: 56px ink app bar (DB도우미, ERD 그리기 / SQL 만들기 tabs). Under it the aluminium marker-tray toolbar (shape buttons each wearing their ink glyph; edit group; tools group). The rest is the framed board canvas. Slim ink footer: info left, ad centered, socials right.

FORM: Lecture-room whiteboard, position 3 on the grounded list; seed: e6cc3042b0260936. Signature move: each shape button carries its shape glyph in the same marker ink the shape is drawn with on the board. Raises: dense monospace SQL table/output; shape=type, tint fill=state; selected line darkest; active mode/tool as full colour fill; tray wraps by whole groups; one shared shape scale.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
