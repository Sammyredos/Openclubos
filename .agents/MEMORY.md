# OpenClubOS Component & Design Memory

## Topographic Dashed Contour Background Pattern (Handicap Card)

Saved on request for future reuse across cards, banners, or tactical dark containers.

### Description
A fitted topographic contour line pattern designed for dark green (`#052417`) and tactical containers. Combines a subtle radial emerald gradient glow (`#10B981`), organic bezier elevation curves with alternating dashed strokes (`strokeDasharray="3 3"`), and concentric elevation rings with dashed circles around the right-hand action zone (`strokeDasharray="2 3"`).

---

### 1. Web / React SVG Implementation (Tailwind / Next.js)

```tsx
{/* Fitted Topographic Contour & Dashed Curve Background Pattern */}
<svg
  className="absolute inset-0 w-full h-full pointer-events-none opacity-12 transition-opacity duration-300 group-hover:opacity-18"
  viewBox="0 0 360 84"
  fill="none"
  preserveAspectRatio="none"
>
  <defs>
    <radialGradient id="hcpTrackerCardGlow" cx="85%" cy="50%" r="65%">
      <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
      <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
    </radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#hcpTrackerCardGlow)" />
  {/* Elevation contour curves in cohesive emerald */}
  <path
    d="M-20 54 Q 65 18, 145 48 T 290 26 T 385 52"
    stroke="#10B981"
    strokeWidth="1.3"
    fill="none"
    opacity="0.7"
  />
  <path
    d="M-10 72 Q 80 32, 175 66 T 320 42 T 395 68"
    stroke="#10B981"
    strokeWidth="1.1"
    fill="none"
    opacity="0.5"
  />
  {/* Dashed organic contour curve */}
  <path
    d="M-15 28 Q 90 64, 210 22 T 375 40"
    stroke="#34D399"
    strokeWidth="0.9"
    strokeDasharray="3 3"
    fill="none"
    opacity="0.4"
  />
  {/* Concentric elevation rings around action zone (with dashed inner ring) */}
  <circle
    cx="310"
    cy="42"
    r="32"
    stroke="#10B981"
    strokeWidth="1"
    strokeDasharray="2 3"
    opacity="0.65"
  />
  <circle
    cx="310"
    cy="42"
    r="54"
    stroke="#10B981"
    strokeWidth="0.8"
    opacity="0.45"
  />
  <circle
    cx="310"
    cy="42"
    r="76"
    stroke="#34D399"
    strokeWidth="0.6"
    opacity="0.25"
  />
</svg>
```

---

### 2. Flutter / Dart Implementation (`CustomPainter`)

```dart
/// Fitted topographic pattern painter with elevation curves and concentric rings
class TopographicPatternPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint1 = Paint()
      ..color = const Color(0xFF10B981).withOpacity(0.08)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.3;

    final path1 = Path()
      ..moveTo(-20, size.height * 0.6)
      ..quadraticBezierTo(size.width * 0.25, size.height * 0.2, size.width * 0.5, size.height * 0.55)
      ..quadraticBezierTo(size.width * 0.78, size.height * 0.3, size.width + 20, size.height * 0.62);
    canvas.drawPath(path1, paint1);

    final paint2 = Paint()
      ..color = const Color(0xFF10B981).withOpacity(0.05)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;

    final path2 = Path()
      ..moveTo(-10, size.height * 0.32)
      ..quadraticBezierTo(size.width * 0.3, size.height * 0.72, size.width * 0.62, size.height * 0.28)
      ..quadraticBezierTo(size.width * 0.85, size.height * 0.52, size.width + 25, size.height * 0.4);
    canvas.drawPath(path2, paint2);

    // Concentric elevation rings around the right action button
    final center = Offset(size.width * 0.88, size.height * 0.5);
    final circlePaint = Paint()
      ..color = const Color(0xFF10B981).withOpacity(0.06)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.9;
    canvas.drawCircle(center, 34, circlePaint);

    circlePaint.color = const Color(0xFF10B981).withOpacity(0.04);
    canvas.drawCircle(center, 56, circlePaint);

    circlePaint.color = const Color(0xFF10B981).withOpacity(0.025);
    canvas.drawCircle(center, 78, circlePaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
```

---

### 3. Design Tokens

| Property | Value | Usage |
|---|---|---|
| Card Background | `#052417` | Deep forest green base container |
| Card Border | `#0D3826` | Subtle outer rim |
| Radial Glow | `#10B981` (0.22 opacity) | Ambient right-hand highlight |
| Primary Contour | `#10B981` (0.7 opacity, 1.3px) | Main organic topographic curve |
| Dashed Contour | `#34D399` (0.4 opacity, 0.9px, dash: `3 3`) | Secondary elevation line |
| Dashed Action Ring | `#10B981` (0.65 opacity, 1.0px, dash: `2 3`) | 32px radius ring around arrow CTA |
