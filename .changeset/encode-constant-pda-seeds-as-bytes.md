---
'@codama/renderers-rust': patch
---

Encode constant PDA seeds as valid Rust byte slices instead of calling `.as_bytes()` on every seed value.
