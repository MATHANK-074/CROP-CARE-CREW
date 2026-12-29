# AI5 Soil and Market Integration Report

## 1. Soil Report Integration (`get_latest_soil_report`)
- Queries `SoilTestRecord` (fallback `SoilReport`) scoped by `farm.farmId` and `userId`.
- **Missing Report**: Returns `NO_SOIL_REPORT` with guidance to upload a Soil Health Card or lab report first (never invents NPK or pH).
- **Unit & Source Labeling**: Preserves `npkUnit` (default `kg/ha`), `ecUnit` (`dS/m`), and distinguishes `iot_sensor` readings from lab/Soil Health Card reports.
- **Safety Warning**: Emits `SOIL_MEASUREMENTS_ONLY_NO_AUTO_DOSAGE` (no automatic chemical dosage prescription).

## 2. Market Price Integration (`get_market_prices`)
- Reuses `marketQueryService.queryMarketPrices` (MongoDB `MarketPrice` / AGMARKNET snapshots).
- **Stale / Dated Observation Honesty**: Compares `arrivalDate` against today's `Asia/Kolkata` date (`getLocalDayBounds().todayStr`). When `obsDate !== todayStr`, returns `dataStatus: 'CACHED_DATED_OBSERVATION'` and explicitly labels the observation date as `(not today's live price)` / `(பழைய பதிவு)`.
- **Unavailable Data**: Returns `DATA_UNAVAILABLE` when no matching observation exists.
