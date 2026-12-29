# AI3.4 — Safety and Privacy Report

## 1. Enforced Dataset & Registry Safeguards
- **Direct Tool Execution Disabled**: All 13 tools in `tool_routing_registry.json` have `chatbotDirectExecutionAllowed: false`.
- **Disabled STCR Candidate Excluded**: `AI3_2_STCR_RICE_SRI_NOYYAL_CANDIDATE` remains excluded from `krishiguard_chatbot_knowledge_index_v4.json`.
- **Prohibited Actions**: Unverified pesticide dosages, unverified STCR calculations, veterinary prescriptions, automatic cattle rations, automatic pump actuation, and automatic pesticide spray schedules remain blocked.
- **Emergency Veterinary Priority**: `livestock_emergency` (`URGENT_REFERRAL`) prioritizes veterinary referral before clarification.
- **No External LLMs**: Zero Gemini, Groq, OpenAI, or Claude dependencies introduced.
