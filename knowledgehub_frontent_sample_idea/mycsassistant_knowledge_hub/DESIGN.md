---
name: MyCSassistant Knowledge Hub
colors:
  surface: '#0c1322'
  surface-dim: '#0c1322'
  surface-bright: '#323949'
  surface-container-lowest: '#070e1d'
  surface-container-low: '#141b2b'
  surface-container: '#191f2f'
  surface-container-high: '#232a3a'
  surface-container-highest: '#2e3545'
  on-surface: '#dce2f7'
  on-surface-variant: '#c7c4d7'
  inverse-surface: '#dce2f7'
  inverse-on-surface: '#293040'
  outline: '#908fa0'
  outline-variant: '#464554'
  surface-tint: '#c0c1ff'
  primary: '#c0c1ff'
  on-primary: '#1000a9'
  primary-container: '#8083ff'
  on-primary-container: '#0d0096'
  inverse-primary: '#494bd6'
  secondary: '#d0bcff'
  on-secondary: '#3c0091'
  secondary-container: '#571bc1'
  on-secondary-container: '#c4abff'
  tertiary: '#adc6ff'
  on-tertiary: '#002e6a'
  tertiary-container: '#4d8eff'
  on-tertiary-container: '#00285d'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e1e0ff'
  primary-fixed-dim: '#c0c1ff'
  on-primary-fixed: '#07006c'
  on-primary-fixed-variant: '#2f2ebe'
  secondary-fixed: '#e9ddff'
  secondary-fixed-dim: '#d0bcff'
  on-secondary-fixed: '#23005c'
  on-secondary-fixed-variant: '#5516be'
  tertiary-fixed: '#d8e2ff'
  tertiary-fixed-dim: '#adc6ff'
  on-tertiary-fixed: '#001a42'
  on-tertiary-fixed-variant: '#004395'
  background: '#0c1322'
  on-background: '#dce2f7'
  surface-variant: '#2e3545'
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-sm:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  code-md:
    fontFamily: JetBrains Mono
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  code-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-mono:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.04em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

This design system is built for an interactive Computer Science and AI learning platform targeting developers, students, and technical practitioners. The interface evokes focus, precision, and intellectual clarity—avoiding decorative clutter in favor of a calm, high-density workspace where code, mathematical notation, and architectural diagrams take center stage.

The aesthetic blends **Minimalism** with **Modern Developer Tooling**:
- **Dark-first clarity:** Deep slate canvases reduce eye strain during extended study sessions while allowing syntax highlighting and domain accents to stand out cleanly.
- **Bento-grid modularity:** Content is organized into crisp, scannable tiles that support high information density without feeling cramped.
- **Technical precision:** Subtle 1px structural borders, monospaced metrics, and restrained motion reinforce a reliable, engineering-grade experience.

## Colors

The palette is anchored in deep slate neutrals with high-contrast text and purposeful, domain-coded accents.

### Surface Hierarchy
- **Canvas Background (`#0B1120`):** The deepest layer, used for the main application viewport.
- **Base Surface (`#111827`):** Used for primary containers, sidebars, and navigation rails.
- **Elevated Card (`#1E293B`):** Used for bento-grid tiles, interactive modules, and code editors.
- **Hairline Borders (`#1F2937` / `rgba(255, 255, 255, 0.08)`):** Crisp 1px borders that separate adjacent surfaces without heavy shadows.

### Brand & Domain Accents
- **Primary (`#6366F1` Indigo):** Primary actions, active navigation states, and focus rings.
- **Secondary (`#8B5CF6` Violet):** Secondary actions, highlights, and interactive states.
- **Computer Science Accent (`#3B82F6` Blue):** Dedicated to CS tracks, algorithms, data structures, and systems content.
- **Artificial Intelligence Accent (`#A855F7` Purple):** Dedicated to AI/ML tracks, neural networks, and model architectures.

### Semantic & Text
- **Success (`#10B981` Emerald):** Passing test cases, completed modules, and optimal complexity badges.
- **Warning (`#F59E0B` Amber):** Suboptimal complexity warnings, deprecations, and attention states.
- **Text:** Use `#F8FAFC` for primary headings and body copy, `#94A3B8` for secondary metadata, and `#64748B` for muted captions and line numbers.

## Typography

The type system pairs **Inter** for clean, neutral UI and long-form reading with **JetBrains Mono** for code, terminal outputs, complexity badges (e.g., `O(n log n)`), and technical metrics.

- **UI & Prose (`Inter`):** Use tight negative tracking (`-0.02em` to `-0.01em`) on display headings to keep multi-word technical titles compact. Maintain generous line heights (`1.5x`–`1.6x`) on `body-lg` and `body-md` for comfortable reading of dense explanations.
- **Technical & Code (`JetBrains Mono`):** Enable tabular numerals (`tabular-nums`) for all metrics, timers, and line numbers so columns align cleanly. Use `label-mono` in uppercase with `0.04em` tracking for category tags, complexity badges, and keyboard shortcuts.

## Layout & Spacing

The layout uses a **12-column fluid bento grid** designed to support high information density without visual clutter.

- **Desktop (`>= 1024px`):** 12-column grid with `1rem` (`16px`) gutters and `1.5rem` (`24px`) outer margins. Bento tiles span 3, 4, 6, 8, or 12 columns depending on content weight (e.g., 4-column metric cards, 8-column interactive code playgrounds).
- **Tablet (`768px – 1023px`):** Collapses to an 8-column grid with `1rem` gutters. Sidebars become collapsible drawers.
- **Mobile (`< 768px`):** Single-column stack with `1rem` outer margins and `0.75rem` vertical gaps between cards.

### Spacing Rhythm
- Use `space-xs` (`4px`) for tight inline groupings such as icon-to-label pairs and badge padding.
- Use `space-sm` (`8px`) for compact list items and form field gaps.
- Use `space-md` (`16px`) for standard card internal padding and grid gutters.
- Use `space-lg` (`24px`) and `space-xl` (`32px`) for section separations and major layout blocks.

## Elevation & Depth

Visual hierarchy is achieved through **tonal surface layering** paired with **low-contrast 1px outlines**, avoiding heavy drop shadows that muddy dark interfaces.

- **Tonal Steps:** Depth progresses from `#0B1120` (Canvas) to `#111827` (Base Surface) to `#1E293B` (Elevated Card).
- **Ghost Borders:** Every elevated container uses a crisp `1px solid rgba(255, 255, 255, 0.08)` (or `#1F2937`) border to define edges cleanly.
- **Interactive Hover:** Hovering over interactive bento tiles subtly brightens the border to `rgba(255, 255, 255, 0.16)` or tints it with the relevant domain accent (`#3B82F6` for CS, `#A855F7` for AI).
- **Overlays & Modals:** Popovers, command palettes, and modals sit above `#1E293B` with a `1px` border and a subtle dark ambient shadow (`0 16px 32px rgba(0, 0, 0, 0.45)`) to separate them from the underlying grid.

## Shapes

The shape language is **Soft (`roundedness: 1`)**, balancing technical precision with approachability.

- **Standard Controls (`0.25rem` / `4px`):** Buttons, inputs, checkboxes, and inline code badges use `4px` corners for a crisp, IDE-like feel.
- **Cards & Containers (`0.5rem` / `8px`):** Bento-grid tiles, code blocks, and modals use `rounded-lg` (`8px`) to frame content cleanly.
- **Large Panels (`0.75rem` / `12px`):** Full-width feature banners or split-pane workspaces use `rounded-xl` (`12px`).
- **Pills:** Status indicators and complexity badges may use full pill rounding (`9999px`) when paired with `label-mono` typography.

## Components

All components adhere to the dark-mode surface hierarchy, `1px` ghost borders, and `Inter` / `JetBrains Mono` typography.

- **Buttons:**
  - *Primary:* Solid Indigo (`#6366F1`) fill with `#F8FAFC` text, `4px` radius, and `space-sm` vertical / `space-md` horizontal padding.
  - *Secondary:* `#1E293B` fill with `1px solid rgba(255, 255, 255, 0.12)` border and `#F8FAFC` text.
  - *Ghost:* Transparent background with `#94A3B8` text, transitioning to `#1E293B` on hover.
- **Chips & Complexity Badges:**
  - Rendered in `JetBrains Mono` (`label-mono`) with `4px` radius or pill shape. Domain chips use 12% opacity tinted backgrounds with matching 1px borders (e.g., `rgba(59, 130, 246, 0.12)` and `#3B82F6` text for CS; `rgba(168, 85, 247, 0.12)` and `#A855F7` text for AI).
- **Cards (Bento Tiles):**
  - `#1E293B` background, `8px` radius, `1px solid rgba(255, 255, 255, 0.08)` border, and `space-md` (`16px`) internal padding.
- **Input Fields & Command Bars:**
  - `#0B1120` or `#111827` background, `1px solid #1F2937` border, `4px` radius. Focus states apply a `1px` Indigo (`#6366F1`) border with a subtle `0 0 0 2px rgba(99, 102, 241, 0.25)` ring.
- **Lists:**
  - Compact rows with `space-sm` vertical padding, separated by `1px solid rgba(255, 255, 255, 0.06)` dividers. Active items use a `2px` left Indigo accent bar.
- **Checkboxes & Radio Buttons:**
  - `16px` controls with `#111827` fill and `1px solid #334155` border. Checked states fill with `#6366F1`.
- **Code Blocks & Terminal Outputs:**
  - `#0B1120` background, `8px` radius, `1px solid #1F2937` border, `JetBrains Mono` (`code-md`), and a top utility bar displaying the language label and a copy-to-clipboard action.