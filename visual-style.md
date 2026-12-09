---
name: 'Ateendi+ Graphite Glass'
version: '2.0'
tags:
  - glassmorphism
  - apple
  - frosted-glass
  - dark-ui
  - graphite
author: 'William John'
source_url: 'https://github.com/anjggti-eng/Atendi-'
created: '2026-12-03'
updated: '2026-12-09'

style_prompt_short: >
  Dark Apple-style graphite glass desktop UI: near-black charcoal backdrop with
  faint cool blooms, smoked translucent panels, 1px lit rims, deep diffuse shadows,
  and brushed-metal primary buttons. Colour is almost absent; one icy steel accent
  marks focus and selection.

style_prompt_full: >
  Build an Apple-inspired dark glassmorphism interface for a messaging desktop app.
  The default look is dark. The window backdrop is a fixed graphite field: base
  #0E0F12 → #090A0C → #101216 with three very soft cool-gray radial blooms (steel,
  slate, graphite) at 12–18% opacity, never scrolling. Surfaces are smoked glass:
  panels rgba(29,31,36,0.62), strong rgba(20,22,26,0.88), soft white-on-dark washes
  at 4.5% and 7.5%, all with `backdrop-filter: saturate(135%) blur(30px)` and a 1px
  rgba(255,255,255,0.10) border. Every raised surface carries a lit top rim
  (`inset 0 1px 0 rgba(255,255,255,0.12)`) plus a deep black diffuse shadow
  (0 24px 60px rgba(0,0,0,0.5)), never coloured shadows. Primary actions are brushed
  light metal, not colour: linear-gradient(180deg,#F7F8FA,#DCDFE4) with dark ink
  text #14161A; secondaries are smoked glass. The only colour is a muted steel
  accent #8FA0B4 used for focus rings, selection, links and small state marks;
  status colours stay semantic but desaturated (success #93DDB1, danger #F0A3A3).
  Radii: 8–10px controls, 14–16px cards, 20px modals, 999px pills. Type: system UI
  stack (SF Pro / Segoe UI), 13–14px base, headings 600–700 with -0.02em tracking;
  primary text #ECEEF1, muted #9BA1AB. Light mode is a silver-ivory reading of the
  same system, not a separate brand. Motion: 0.2s ease-out hover lifts, 0.32s
  cubic-bezier(0.32,0.72,0,1) for panels; calm, springy, never bouncy. Avoid violet
  or multi-colour gradients, flat opaque cards, pure-black hard borders, heavy
  coloured glows and more than one accent hue.

colors:
  primary:
    - name: 'Brushed Metal'
      hex: 'linear-gradient(180deg,#F7F8FA,#DCDFE4)'
      role: 'primary buttons and high-emphasis actions (dark ink text)'
    - name: 'Brushed Metal Hover'
      hex: 'linear-gradient(180deg,#FFFFFF,#E6E9EE)'
      role: 'hover state of primary actions'
  accent:
    - name: 'Steel Accent'
      hex: '#8FA0B4'
      role: 'selection, focus, links, small state marks; the only accent hue'
    - name: 'Icy Focus'
      hex: '#B6C6DA'
      role: 'focus rings and inner highlights on dark glass'
  neutral:
    - name: 'Graphite Base'
      hex: '#090A0C'
      role: 'dark backdrop base'
    - name: 'Panel'
      hex: 'rgba(29,31,36,0.62)'
      role: 'standard smoked-glass panel'
    - name: 'Panel Strong'
      hex: 'rgba(20,22,26,0.88)'
      role: 'settings, modals, floating surfaces'
    - name: 'Text'
      hex: '#ECEEF1'
      role: 'primary text on dark'
    - name: 'Text Muted'
      hex: '#9BA1AB'
      role: 'secondary and meta text'
    - name: 'Ink'
      hex: '#14161A'
      role: 'text on brushed-metal buttons'
  status:
    - name: 'Success'
      hex: '#93DDB1'
      role: 'resolved / success states'
    - name: 'Warning'
      hex: '#C9963F'
      role: 'pending states'
    - name: 'Danger'
      hex: '#F0A3A3'
      role: 'critical / delete actions'
    - name: 'Info'
      hex: '#8FA0B4'
      role: 'informational marks (same steel accent)'

typography:
  display:
    family: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI Variable Display', 'Segoe UI', sans-serif"
    weights: [600, 700]
    tracking: '-0.02em'
    notes: 'Page and modal titles; 700 only for the largest headings.'
  body:
    family: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI Variable Text', 'Segoe UI', sans-serif"
    weights: [400, 500]
    sizes:
      base: '13px'
      small: '12px'
      lg: '15px'
    notes: 'Default UI copy; use #9BA1AB for secondary text.'
  caption:
    family: 'same as body'
    weights: [500, 600]
    sizes:
      xs: '11px'
    notes: 'Uppercase labels and badges; +0.04em tracking when uppercase.'

layout:
  grid: 'Fluid app shell: fixed left sidebar (~68px icon rail or 240px list), flexible main column, optional right inspector.'
  spacing: '4 / 8 / 12 / 16 / 24 / 32 px scale; card padding 16–20px; section gap 24px.'
  geometry: 'Radii: 8–10px controls, 14–16px cards, 20px modals, 999px pills. Hairline borders rgba(255,255,255,0.10); separators rgba(255,255,255,0.07).'
  elevation: 'Deep black shadows, never tinted: sm 0 8px 22px/0.32, md 0 24px 60px/0.50. Always pair shadow + blur + lit top rim.'

motion:
  duration: 'hover 0.2s ease-out; panels 0.32s cubic-bezier(0.32,0.72,0,1); toggles 0.2s.'
  easing: 'cubic-bezier(0.32,0.72,0,1) for layout; ease-out for hover.'
  principles: 'Calm and precise. Hover lifts translateY(-1px) with shadow growth. No bounce, no long fades, no parallax.'
  triggers: 'hover, focus, active, view transitions, message send.'

mood:
  feeling: 'Quiet, premium, nocturnal — an Apple pro app in graphite, not a colourful web dashboard.'
  references:
    - 'macOS dark mode Control Center and notification glass'
    - 'Apple Pro apps (Final Cut, Logic) graphite chrome'
    - 'iOS 17 dark materials (thin, low-saturation blur)'
  avoid:
    - 'Violet or multicolour gradients anywhere'
    - 'Opaque flat cards that hide the backdrop'
    - 'Pure-black hard borders without a lit rim'
    - 'More than one accent hue; colour is a signal, not decoration'
---

# Ateendi+ · Graphite Glass Design System

Reference for every surface in the app. Source of truth for colors, type, spacing,
motion. Apply when building or polishing any UI.

## How to apply

- Use CSS custom properties already defined in `src/styles/glass.scss`
  (`--glass-panel`, `--glass-border`, `--glass-shadow`, `--ateendi-background`, …).
- Every raised surface = smoked glass + `backdrop-filter: saturate(135%) blur(30px)`
  - `1px solid rgba(255,255,255,.10)` + `inset 0 1px 0 rgba(255,255,255,.12)` + black shadow.
- Primary actions use brushed light metal (`$glass-brand-grad`), never the accent colour.
- Reserve `#8FA0B4` for selection, focus rings, links and small state marks.
- Dark is the default (`darkMode: true`, `adaptableDarkMode: false`). Light mode is a
  silver-ivory variant of the same tokens; it is not the brand look.
- Radii: 8–10 (controls) / 14–16 (cards) / 20 (modals) / 999 (pills).
- Type: system UI stack, 13px base, headings 600–700 with `-0.02em`, muted `#9BA1AB`.
- Legacy `#7367F0` / `#7266F0` profiles are migrated to `#8FA0B4` on load so old
  installs never inject violet over the graphite theme.
