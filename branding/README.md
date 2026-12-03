# Ateendi+ branding

Ateendi+ uses a custom A+ monogram logo (Aurora Violet gradient).

## Logo
<img src="logo.png" alt="Ateendi+ logo" width="200"/>

## Gradient
<img src="gradient.png" alt="Ateendi+ gradient" width="200"/>

The gradient is rotated by 45° and goes from `#7367f0` to `#9b8cf8`
(see [`visual-style.md`](../visual-style.md) for the full design system).

## Regenerating the icon set

```bash
python scripts/make-icons.py     # A+ icons (Windows .ico + PNGs + logo.svg)
python scripts/remove-ferdium-logo.py
```
