# 04 — Viewport Test Matrix (FP4.1)

Verified responsive metric calculations (`getResponsiveMetrics`, `FloatingKrishiAI` `popupWidth`, `KrishiBottomNav` layout) across all 11 requested widths:

| Width (px) | Tier | Horizontal Padding | Grid Columns | Chatbot Popup Width | Tablet Centered |
|---:|---|---:|---:|---:|:---:|
| `320` | `xs` | `12` | `1` | `300` | No (centered) |
| `360` | `sm` | `16` | `2` | `340` | No |
| `375` | `sm` | `16` | `2` | `355` | No |
| `390` | `md` | `16` | `2` | `370` | No |
| `393` | `md` | `16` | `2` | `373` | No |
| `412` | `md` | `16` | `2` | `392` | No |
| `414` | `md` | `16` | `2` | `394` | No |
| `430` | `md` | `16` | `2` | `400` | No |
| `480` | `lg` | `16` | `2` | `400` | No |
| `600` | `tablet` | `24` | `2` | `440` | Yes |
| `768` | `tablet` | `24` | `3` | `440` | Yes |
