# Soil–Disease Rule Engine (Deterministic & Explainable)

- **Principle:** Soil/weather rules indicate **environmental risk** only — never pathogen confirmation.
- **Examples (TNAU / ICAR):**
  - `Rice` + high humidity + excess nitrogen → elevated **Leaf/Neck Blast risk** (TNAU Rice Crop Protection).
  - `Sugarcane` + waterlogging + susceptible ratoon → elevated **Red Rot risk** (TNAU Sugarcane Crop Protection).
  - `Turmeric` + poor drainage + high soil moisture → elevated **Rhizome Rot risk** (TNAU Turmeric Crop Protection).
- **Output:** Distinguishes `NUTRIENT_DEFICIENCY`, `ENVIRONMENTAL_STRESS`, `DISEASE_RISK`, and `PROVISIONAL_DISEASE_CLASSIFICATION`.
