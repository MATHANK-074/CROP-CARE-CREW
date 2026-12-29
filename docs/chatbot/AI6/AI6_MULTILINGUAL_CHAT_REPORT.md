# AI6 Multilingual Chat Report

## 1. Supported Languages
- English, Tamil Unicode (`தமிழ்`), and Tanglish / mixed Tamil-English queries via `preprocessQuery`, Logistic Regression intent classifier, and BM25 hybrid retrieval.
- Header language toggle (`தமிழ்` / `EN`) switches UI labels and `language` preference passed to `/api/tools/agri-assistant/ask`.

## 2. Verified Test Queries (`ai6LiveE2E.test.js`)
All six required test queries returned HTTP `200` with non-empty grounded or honest tool/status responses:
- `"Naalaiku mazhai varuma?"`
- `"Innaiku enna work iruku?"`
- `"En farm soil pH evlo?"`
- `"Thakkali ila yellow colour ah iruku."`
- `"Maadu feed stock evlo iruku?"`
- `"இன்று என்ன வேலை செய்ய வேண்டும்?"`

Note: Chatbot answers rely on verified multilingual templates and knowledge records rather than unrestricted generative LLM output.
