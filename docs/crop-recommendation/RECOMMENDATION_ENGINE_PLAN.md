# Tamil Nadu Crop Intelligence Engine — Implementation Plan (Awaiting Approval)

1. **Deterministic Eligibility Filter:** Filter crops by District/Agro-Climatic Zone, Soil Type, Water Availability, and Sowing Month.
2. **Configurable Scoring:** Score eligible crops across Soil, Water, Season, Climate, Region, and Budget (clearly marked as configurable heuristic weights, not clinically validated).
3. **Graceful Missing-Data Handling:** Support farmers without IoT sensors or soil test reports (NPK/pH optional), returning `insufficient_data` warnings when key inputs are absent.
4. **Top 3–5 Recommendations:** Return top 3–5 crops with English & Tamil names and explainable reasons.
