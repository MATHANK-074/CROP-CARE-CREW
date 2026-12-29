# AI4 — NLP Preprocessing Report

## 1. Capabilities (`textPreprocessor.js`)
- **Unicode & Normalization**: NFC normalization while preserving `originalText`.
- **Languages**: English, Tamil Unicode (`[\u0B80-\u0BFF]`), Tanglish, and code-switched queries.
- **Glossary Integration**: Loads all `81` terms from `tamil_tanglish_glossary.json`.
- **Entity Extraction**: Crops (preserving `small_onion` vs `big_onion` distinction), animals (`cattle`, `buffalo`, `calf`), nutrients (`nitrogen`, `phosphorus`, `potassium`, `zinc`, `iron`, `magnesium`), numerical units (`kg/ha`, `kg/acre`, `ppm`, `ds/m`, `ph`, etc.), `hasNegation`, and `Asia/Kolkata` relative dates (`today`, `tomorrow`, `yesterday`).
