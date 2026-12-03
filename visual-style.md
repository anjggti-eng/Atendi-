---
name: "Ateendi+ Apple Glass"
version: "1.0"
tags:
  - glassmorphism
  - apple
  - frosted-glass
  - light-ui
  - violet
author: "William John"
source_url: "https://github.com/williamjohn/ateendi-plus"
created: "2026-12-03"

style_prompt_short: >
  Frosted Apple-glass desktop UI: translucent white panels with heavy blur float
  over a soft violet-to-blue aurora backdrop, accented by a single #7367F0→#9B8CF8
  gradient used sparingly for primary actions.

style_prompt_full: >
  Build an Apple-inspired glassmorphism interface for a messaging desktop app.
  Background is a fixed light aurora: base #EEF0FF with three soft radial blooms —
  violet #E7E0FF top-left, blue #D8ECFF top-right, pink #F1E4FF bottom-right — never
  scrolling. All surfaces are translucent white glass with `backdrop-filter:
  saturate(180%) blur(22px)` and a 1px white inner border: panels at rgba(255,255,255,0.66),
  strong/floating at 0.84, soft/inactive at 0.42. Add a top-edge highlight
  (`inset 0 1px 0 rgba(255,255,255,0.7)`) on every raised card for the lit-rim look.
  Shadows are violet-tinted and diffuse, never black: 0 18px 50px rgba(20,24,60,0.16),
  scaling to 0 4px 16px rgba(20,24,60,0.10) for small controls. Primary action is the
  ONLY gradient: linear-gradient(135deg,#7367F0,#9B8CF8) on buttons, active pills and
  focus rings — do not gradient anything else. Radii: 8px controls, 14px cards,
  18-20px modals, 999px pills/tabs/badges. Type: system UI stack (SF Pro / Segoe UI),
  13px base, headings 600-700 weight with -0.02em tracking; muted text #6B7190.
  Dark mode inverts the glass: rgba(28,30,46,0.62) panels over a #12131F base with
  white text, keeping the same blur and violet accent. Motion: 0.2s ease-out on
  hover lifts (translateY(-1px)) and 0.25s cubic-bezier(0.32,0.72,0,1) on panels —
  quick, springy, never bouncy. Do NOT use opaque flat cards, pure-black shadows,
  harsh 1px gray borders, or more than one accent gradient.

colors:
  primary:
    - name: "Aurora Violet"
      hex: "#7367F0"
      role: "primary actions, active states, focus rings (gradient start)"
    - name: "Soft Iris"
      hex: "#9B8CF8"
      role: "gradient end, hover accents"
  accent:
    - name: "Aurora Bloom Violet"
      hex: "#E7E0FF"
      role: "background bloom, top-left"
    - name: "Aurora Bloom Blue"
      hex: "#D8ECFF"
      role: "background bloom, top-right"
    - name: "Aurora Bloom Pink"
      hex: "#F1E4FF"
      role: "background bloom, bottom-right"
  neutral:
    - name: "Aurora Base"
      hex: "#EEF0FF"
      role: "light backdrop base"
    - name: "Ink"
      hex: "#1A1C2E"
      role: "primary text (light mode)"
    - name: "Muted Ink"
      hex: "#6B7190"
      role: "secondary/muted text"
    - name: "Glass White"
      hex: "rgba(255,255,255,0.66)"
      role: "standard translucent panel"
  status:
    - name: "Success"
      hex: "#2FBF71"
      role: "resolved / success states"
    - name: "Warning"
      hex: "#F5A524"
      role: "pending states"
    - name: "Danger"
      hex: "#F0435A"
      role: "critical / delete actions"
    - name: "Info"
      hex: "#3B9EFF"
      role: "informational badges"

typography:
  display:
    family: "-apple-system, 'SF Pro Display', 'Segoe UI Variable Display', 'Segoe UI', system-ui, sans-serif"
    weights: [600, 700]
    tracking: "-0.02em"
    notes: "Headings and stat numbers; 700 for page titles."
  body:
    family: "-apple-system, 'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"
    weights: [400, 500]
    sizes:
      base: "13px"
      small: "12px"
      lg: "15px"
    notes: "Default UI copy; muted color #6B7190 for secondary."
  caption:
    family: "same as body"
    weights: [500, 600]
    sizes:
      xs: "11px"
    notes: "Uppercase labels, badges, meta; +0.04em tracking when uppercase."

layout:
  grid: "Fluid app shell: fixed left sidebar (~68px icon rail or 240px list), flexible main column, optional right inspector."
  spacing: "4 / 8 / 12 / 16 / 24 / 32 px scale; card padding 16-20px; section gap 24px."
  geometry: "Radii: 8px controls, 14px cards, 18-20px modals, 999px pills. Hairline borders rgba(255,255,255,0.72) inner, rgba(20,24,60,0.08) separators."
  elevation: "Glass panels float over the fixed aurora. Shadows violet-tinted: sm 0 4px 16px/0.10, md 0 18px 50px/0.16. Always pair shadow + blur + inner top highlight."

motion:
  duration: "hover 0.2s ease-out; panels 0.25s cubic-bezier(0.32,0.72,0,1); toggles 0.2s."
  easing: "Spring-like cubic-bezier(0.32,0.72,0,1) for layout; ease-out for hover."
  principles: "Quick and calm. Hover lifts translateY(-1px) with shadow growth. No bounce, no long fades, no parallax."
  triggers: "hover, focus, active, view transitions, message send."

mood:
  feeling: "Calm, premium, uncluttered — like an Apple system app that happens to hold your chats."
  references:
    - "Apple macOS Control Center / Ventura glass panels"
    - "iOS 17 material (thin, saturated blur) sheets"
    - "Apple Design Language: restraint + one accent"
  avoid:
    - "Opaque flat cards that hide the backdrop"
    - "Pure black drop shadows or hard gray borders"
    - "Multiple competing gradients"
    - "Rounded-everything without hierarchy (pills are for actions, 14px for cards)"
---

# Ateendi+ · Apple Glass Design System

Reference for every surface in the app. Source of truth for colors, type, spacing,
motion. Apply when building or polishing any UI.

## How to apply

- Use CSS custom properties already defined in `src/styles/glass.scss`
  (`--glass-panel`, `--glass-border`, `--glass-shadow`, `--ateendi-background`, …).
- Every raised surface = `rgba(255,255,255,.66)` + `backdrop-filter: saturate(180%) blur(22px)`
  + `1px solid rgba(255,255,255,.72)` + `inset 0 1px 0 rgba(255,255,255,.7)` + violet-tinted shadow.
- Reserve the `#7367F0→#9B8CF8` gradient strictly for primary actions / active state.
- Dark mode: swap panel to `rgba(28,30,46,.62)` over `#12131F`; keep blur, radii, accent.
- Radii: 8 (controls) / 14 (cards) / 18–20 (modals) / 999 (pills).
- Type: system UI stack, 13px base, headings 600–700 with `-0.02em`, muted `#6B7190`.
