# KrishiGuard AI3.1 - curated agricultural knowledge
Version ai3_1_v1.0.0

This is a supplemental batch for the existing export, NOT a replacement. Six farm-task crop IDs are covered: carrot, garlic, onion (small onion cultivation only), potato, tomato and turmeric. Existing 12 suitability crops, 62 pest records, 11 beneficial groups and earlier disease data remain authoritative within their original validation limits. Some new summaries overlap those records; these are not necessarily net-new agricultural facts.

Files: three English PDF reference guides, three structured JSON knowledge files, shared source registry, JSONL RAG chunks, validation report, this guide. English/Tamil/Tanglish Q&A is in JSON and JSONL; PDF references are English to keep the text searchable. Tamil and Tanglish are draft translations, not independently reviewed.

Integration instructions:
1. Back up existing knowledge. Read all three JSON files; validate unique IDs and referenced source IDs.
2. Map crop aliases and subtype; never equate small onion guidance to every onion variety or reuse disease rules across crops.
3. Deduplicate by domain/crop/condition against current repository. Preserve provenance and stricter original safety flags. Keep conflicts visible for expert review; do not silently override rules.
4. Index rag_chunks.jsonl only after review; retrieve by language, crop and intent, prefer exact crop scope and source links. Do not index both PDF and JSON copies as independent evidence.
5. For personal farm conditions call authorized tools. For unclear diagnosis ask clarification. No pesticide dosage, chemical task creation or automated treatment. For rapidly spreading disease refer to local agriculture extension.
6. Keep legacy Gemini route out of the new chatbot; no Gemini/Groq used to generate or serve these files in the app. No external model is required to parse the data.
7. Evaluate bilingual queries, no-answer scenarios, wrong-crop rejection, and source citations before release.

Source pages were opened and paraphrased; no source PDFs reproduced in full. Some official pages contain dated pesticide recommendations or typographical errors; these were deliberately excluded. No empirical validation, no claim of accuracy in the field. No original repository files modified.
