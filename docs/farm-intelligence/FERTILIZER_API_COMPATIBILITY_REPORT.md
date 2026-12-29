# S1 compatibility

POST /api/fertilizer/recommend and POST /api/soil/fertilizer-recommendation share the decision engine. Their optional user handling is unchanged. Blocked recommendations return before history creation. POST /api/farms/:farmId/fertilizer-recommendation retains token and owner checks. GET /api/fertilizers/supported-methods lists modes, without promising availability.

| State | Meaning |
|---|---|
| GENERAL_GUIDANCE_ONLY | Educational response, success true, planAvailable false |
| INSUFFICIENT_SOIL_DATA | Missing NPK or missing lab and units |
| UNSUPPORTED_CROP | No registered crop |
| UNSUPPORTED_SOIL_CONTEXT | Missing or ambiguous region, series or production match |
| UNVERIFIED_EQUATION | No sufficient equation evidence |
| INVALID_INPUT | Invalid number, unit, range or mode |
| EXPERT_REVIEW_REQUIRED | Approval or applicability absent, or negative result |
| VERIFIED_PLAN_AVAILABLE | Reserved for approved, fully traced nutrient results. No current entry qualifies. |

Blocked domain results use success false and planAvailable false even with HTTP 200. Earlier input errors such as MISSING_FARM_AREA, INVALID_FARM_AREA, INVALID_SENSOR_DATA and INVALID_YIELD_TARGET remain. Clients must check status and trace rather than HTTP success. CALCULATED and PERSONALIZED_PLAN_AVAILABLE are no longer accepted as proof. Quantities are absent, null or empty. Organic retrieval now exposes reading references without free-text dosages. No changes to authentication, history records or database schemas.
