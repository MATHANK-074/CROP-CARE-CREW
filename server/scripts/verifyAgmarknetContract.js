const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const govPriceService = require('../services/govPriceService');

async function main() {
  if (!govPriceService.getApiKey()) {
    console.error('ERROR: GOV_API_KEY is not set in server/.env');
    process.exit(1);
  }

  console.log('1. Testing Tamil Nadu state filter (limit=5, maxPages=1)...');
  const tnRes = await govPriceService.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    limit: 5,
    maxPages: 1,
    maxRequests: 1,
  });
  console.log('   success:', tnRes.success, 'code:', tnRes.code, 'count:', tnRes.count, 'totalReported:', tnRes.totalReported);
  if (tnRes.records.length > 0) {
    console.log('   sample record keys:', Object.keys(tnRes.records[0]));
    console.log('   sample arrival_date:', tnRes.records[0].arrival_date, 'modal_price:', tnRes.records[0].modal_price);
  }

  console.log('2. Testing District + Commodity filter (Erode, Turmeric)...');
  const filteredRes = await govPriceService.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    district: 'Erode',
    commodity: 'Turmeric',
    limit: 5,
    maxPages: 1,
    maxRequests: 1,
  });
  console.log('   success:', filteredRes.success, 'code:', filteredRes.code, 'count:', filteredRes.count);

  console.log('3. Testing Pagination (limit=2, maxPages=2, maxRequests=2)...');
  const pageRes = await govPriceService.fetchAgmarknetRecords({
    state: 'Tamil Nadu',
    limit: 2,
    maxPages: 2,
    maxRequests: 2,
  });
  console.log('   success:', pageRes.success, 'pagesFetched:', pageRes.pagesFetched, 'count:', pageRes.count, 'isComplete:', pageRes.isComplete, 'incompleteReason:', pageRes.incompleteReason);
}

main().catch((err) => {
  console.error('Verification failed:', err.message);
  process.exit(1);
});
