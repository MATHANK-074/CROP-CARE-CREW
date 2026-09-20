// server/data/loadCropKnowledge.js
// Load Tamil Nadu crop suitability dataset once at startup and cache it.
// The original Excel file (tamilnaducrop.xls) is kept read‑only.
// This module reads the Excel file using the 'xlsx' library, converts it to JSON,
// and exports the data as a singleton.

const path = require('path');
const fs = require('fs');
let cachedData = null;

function loadDataset() {
  if (cachedData) return cachedData;

  const excelPath = path.resolve(__dirname, 'tamilnaducrop.xls');
  if (!fs.existsSync(excelPath)) {
    console.error('Crop knowledge base Excel file not found at', excelPath);
    cachedData = [];
    return cachedData;
  }

  try {
    const xlsx = require('xlsx');
    const workbook = xlsx.readFile(excelPath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rawJson = xlsx.utils.sheet_to_json(sheet, { defval: null });
    // Normalise district columns: they may appear as "Unnamed: xx" – keep as‑is for now.
    cachedData = rawJson;
    console.log(`✅ Loaded ${cachedData.length} crop records from Tamil Nadu dataset`);
  } catch (err) {
    console.error('Failed to load Tamil Nadu crop dataset:', err);
    cachedData = [];
  }
  return cachedData;
}

module.exports = { loadDataset };
