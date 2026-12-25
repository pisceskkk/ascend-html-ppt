# Huawei & Ascend HTML PPT Suite

An offline-first, print-to-PDF-ready 16:9 (`1280×720`) HTML/CSS presentation suite and AI Agent Skill featuring two complementary Huawei / Ascend visual design systems, dual token-driven color palettes, 21 extracted transparent PNG logos, and a zero-dependency single-file bundler.

## Templates Included

### 1. Style A — Executive VI V2.0 (`templates/executive-v2/`)
A faithful 1:1 HTML/CSS replication of all **35 slides** (`P01–P35`) from `Huawei_Ascend_Executive_Template_16x9.pptx`:
- **5 Covers (P01–P05)**: 5.6 White Standard, 6.1B Full-Bleed Hero, 5.8 Dark Grey (`#2D2A29`), 5.7 Dark Black Huawei (`#161312`), 5.9 Keynote Ascend
- **Agenda & Dividers (P06–P09)**: Dual White/Dark Grey agendas + Dark Black guide & Dark Grey split dividers
- **Executive Narrative (P10–P16)**: Dual Executive Summaries, Challenges vs Target Comparison, Four Pillars, Split Narrative, Keynote Quote, and 2.47 Full-Red Climax Slide (`#C7000B`)
- **Data & Analytics (P17–P21)**: Dual KPI Dashboards, crisp inline SVG grouped bar / dual-line / horizontal bar charts matching exact PPTX chart XML data, and a 3-line executive table
- **Strategy & Delivery (P22–P28)**: 4-Stage Process Flow, Q1–Q4 Roadmap, Layered Architecture, 2×2 Strategic Matrix, 4-Tier Strategic Pyramid, Case Study, and Leadership Team
- **Back Covers & VI Toolkit (P29–P35)**: Dark Black & White Back Covers, Legal & Compliance Back Cover, Color & Typography Palette, 2.48 Greyscale Ban Matrix & Imagery Redlines, 20-Logo Light/Dark Asset Kit, and Huawei Line A/B & UI Kit
- **Interactive Viewer HUD** (auto-hidden in `@media print`): Deck Scroll vs Present Mode (`←` / `→` / `Space` / `Esc`), slide counter, quick jump menu, and one-click Print/PDF.

### 2. Style B — Classic Technical Report (`templates/classic-tech/`)
A high-density engineering and technical review presentation template built around conclusion-first vertical label blocks, fenced cards, rectilinear flowcharts, compact/roomy tables, and strict 6-color chart discipline.

---

## Dual Color Palettes (`palettes/`)

| File | Description |
|---|---|
| [palettes/executive-v2.css](palettes/executive-v2.css) | VI V2.0 tokens: Priority 1 (`#C7000B`, `#CE0E2D`, `#231815`, `#595757`, `#9FA0A0`, `#DCDDDD`), 2.25 Same-Hue Wine/Red scale, Priority 2 Warm, Priority 3 Cool, and 5.6/5.8/5.7-5.9 surface tokens |
| [palettes/classic-tech.css](palettes/classic-tech.css) | Classic 6-color chart discipline (`#C5C5C5`, `#929292`, `#666666`, `#E9002F`, `#C00000`, `#FBA000`) + neutrals & 12% tints |
| [palettes/palettes.json](palettes/palettes.json) | Machine-readable schema for both palettes + VI V2.0 Section 2.48 background greyscale compliance matrix (`0%–30%` and `90%–100%` allowed; `40%–80%` forbidden) |
| [palettes/index.html](palettes/index.html) | Interactive side-by-side color swatch showcase with click-to-copy HEX & CSS variables |

---

## Repository Structure

```text
.
├── index.html                          # VI V2.0 Hub landing page
├── SKILL.md                            # Unified AI Agent Skill (Style A + Style B)
├── palettes/
│   ├── executive-v2.css                # Executive VI V2.0 CSS variables
│   ├── classic-tech.css                # Classic Tech 6-color CSS variables
│   ├── palettes.json                   # Machine-readable dual palette & 2.48 matrix
│   └── index.html                      # Interactive Dual Color Palette Showcase
├── templates/
│   ├── executive-v2/
│   │   ├── executive-v2.css
│   │   ├── index.html                  # All 35 slides (linked assets)
│   │   └── Huawei_Ascend_Executive_Template_16x9.standalone.html
│   └── classic-tech/
│       ├── huawei.css
│       ├── example.html
│       └── example.standalone.html
├── assets/
│   ├── logos/                          # 21 extracted transparent PNG logos (light/dark)
│   └── classic/                        # Classic cover photo & logo
├── references/
│   ├── style-guide-v2.md               # Executive VI V2.0 complete design guide
│   ├── style-guide-classic.md          # Classic Tech report style guide
│   └── color-palettes.md               # Unified side-by-side palette spec
└── scripts/
    └── bundle-single-file.py           # Zero-dependency single-file HTML bundler
```

---

## Usage

### Browse Locally (Offline — Zero External CDNs)
Open `index.html`, `templates/executive-v2/index.html`, `templates/classic-tech/example.html`, or `palettes/index.html` directly in any modern browser.

### Bundle into a Single Self-Contained HTML File
```bash
python3 scripts/bundle-single-file.py \
  templates/executive-v2/index.html \
  -o templates/executive-v2/Huawei_Ascend_Executive_Template_16x9.standalone.html
```
This resolves all `<link rel="stylesheet">`, nested `@import`, `<img src>`, and CSS `url()` references into a single offline `.html` file with zero external dependencies.

### Export to 16:9 PDF
- **Browser**: Open the deck → click **Print / PDF** (or `Cmd/Ctrl + P`) → Destination **Save as PDF** → Margins **None**, **Background graphics** enabled.
- **Headless Chrome**:
  ```bash
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    --headless --disable-gpu --no-pdf-header-footer \
    --print-to-pdf=Huawei_Ascend_Executive_Template_16x9.pdf \
    "file://$(pwd)/templates/executive-v2/Huawei_Ascend_Executive_Template_16x9.standalone.html"
  ```

### Using as an AI Agent Skill
Point your coding/writing agent at `SKILL.md` (along with `references/` and `palettes/`). The skill guides the agent to choose between Style A (Executive VI V2.0) and Style B (Classic Tech), enforce conclusion-first structure and strict color discipline, bundle single-file deliverables, and visually verify every slide.

---

## Trademark Notice

HUAWEI, 华为, 昇腾, Ascend, and related emblems are trademarks or registered trademarks of Huawei Technologies Co., Ltd. This repository provides clean HTML/CSS presentation templates and visual specification tooling for compliant internal and technical communications.
