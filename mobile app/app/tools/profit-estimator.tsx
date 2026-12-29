import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  CalculatorResultCard,
  TOOLS_COLORS,
  ToolDisclaimer,
  ToolErrorState,
  ToolInputField,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { TARGET_TOOL_CROPS } from '../../data/toolsCatalog';
import { useFarm } from '../../context/FarmContext';
import { useLanguage } from '../../hooks';
import { queryLocalMarketPrices } from '../../services/market/marketDb';
import { getMarketFreshnessBadge } from '../../utils/marketFreshness';
import { isVerifiedKgUnit } from '../../utils/marketPriceFormat';
import {
  estimateCropProfit,
  type CropProfitCalcOutput,
} from '../../utils/farmCalculators';
import type { CalculatorResult } from '../../types/tools';

export default function CropProfitEstimatorScreen() {
  const { activeFarm } = useFarm();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [cropId, setCropId] = useState('onion');
  const [harvestQty, setHarvestQty] = useState('');
  const [harvestUnit, setHarvestUnit] = useState<'kg' | 'quintal' | 'ton'>('kg');
  const [sellingPrice, setSellingPrice] = useState('');
  const [priceUnit, setPriceUnit] = useState<'per_kg' | 'per_quintal'>('per_kg');
  const [marketHint, setMarketHint] = useState<string | null>(null);

  const [seedExp, setSeedExp] = useState('');
  const [fertExp, setFertExp] = useState('');
  const [pestExp, setPestExp] = useState('');
  const [labourExp, setLabourExp] = useState('');
  const [irrigExp, setIrrigExp] = useState('');
  const [equipExp, setEquipExp] = useState('');
  const [transExp, setTransExp] = useState('');
  const [otherExp, setOtherExp] = useState('');
  const [result, setResult] = useState<CalculatorResult<CropProfitCalcOutput> | null>(null);

  const handlePrefillMarketPrice = async () => {
    const district = activeFarm?.administrativeLocation?.districtName || activeFarm?.district || undefined;
    const res = await queryLocalMarketPrices({ cropId, district, limit: 1 });
    const rec = res.records[0];
    if (!rec) {
      setMarketHint(
        isTamil ? 'உள்ளூர் சந்தை விலை சேமிப்பில் இல்லை.' : 'No cached market price found for this crop.'
      );
      return;
    }
    const kg = isVerifiedKgUnit(rec);
    setSellingPrice(String(rec.modalPrice));
    setPriceUnit(kg ? 'per_kg' : 'per_quintal');
    const badge = getMarketFreshnessBadge({ arrivalDate: rec.arrivalDate, isTamil });
    setMarketHint(
      `${rec.market} · ${rec.arrivalDate} (${badge.label})`
    );
  };

  const handleCalculate = () => {
    setResult(
      estimateCropProfit({
        expectedHarvestQty: harvestQty,
        harvestUnit,
        expectedSellingPrice: sellingPrice,
        priceUnit,
        seedExpense: seedExp,
        fertilizerExpense: fertExp,
        pesticideExpense: pestExp,
        labourExpense: labourExp,
        irrigationExpense: irrigExp,
        equipmentExpense: equipExp,
        transportExpense: transExp,
        otherExpense: otherExp,
      })
    );
  };

  const handleReset = () => {
    setHarvestQty('');
    setSellingPrice('');
    setSeedExp('');
    setFertExp('');
    setPestExp('');
    setLabourExp('');
    setIrrigExp('');
    setEquipExp('');
    setTransExp('');
    setOtherExp('');
    setMarketHint(null);
    setResult(null);
  };

  const revBarWidth =
    result?.ok && result.data
      ? Math.max(
          8,
          Math.min(
            100,
            Math.round(
              (result.data.expectedRevenueInr /
                Math.max(result.data.expectedRevenueInr, result.data.totalCostInr, 1)) *
                100
            )
          )
        )
      : 0;
  const costBarWidth =
    result?.ok && result.data
      ? Math.max(
          8,
          Math.min(
            100,
            Math.round(
              (result.data.totalCostInr /
                Math.max(result.data.expectedRevenueInr, result.data.totalCostInr, 1)) *
                100
            )
          )
        )
      : 0;

  return (
    <View style={styles.root}>
      <ToolScreenHeader
        title={isTamil ? 'பயிர் லாபக் கணக்கீடு' : 'Crop Profit Estimator'}
        subtitle={isTamil ? 'வருவாய், செலவு & ROI மதிப்பீடு' : 'Revenue, expense & break-even estimator'}
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <ToolDisclaimer
          text={
            isTamil
              ? 'இது மதிப்பீடு மட்டுமே; உத்தரவாத வருமானம் அல்ல. சந்தை விலைகள் மாறலாம்.'
              : 'Planning estimate only—never guaranteed income. Actual mandi realization may vary.'
          }
          isTamil={isTamil}
        />

        <ToolSectionCard title={isTamil ? 'அறுவடை & விற்பனை விலை' : 'Harvest & Selling Price'} isTamil={isTamil}>
          <ToolSelectField
            label={isTamil ? 'பயிர்' : 'Crop'}
            options={TARGET_TOOL_CROPS.map((c) => ({ id: c.id, label: isTamil ? c.ta : c.en }))}
            selected={cropId}
            onSelect={setCropId}
            isTamil={isTamil}
          />
          <ToolSecondaryButton
            label={isTamil ? 'சந்தை விலையிலிருந்து நிரப்பு' : 'Prefill from Cached Market Price'}
            onPress={handlePrefillMarketPrice}
            isTamil={isTamil}
          />
          {marketHint ? <Text style={styles.hintText}>{marketHint}</Text> : null}
          <ToolInputField label={isTamil ? 'எதிர்பார்க்கப்படும் அறுவடை அளவு' : 'Expected Harvest Quantity'} value={harvestQty} onChangeText={setHarvestQty} keyboardType="decimal-pad" placeholder="e.g. 2000" isTamil={isTamil} />
          <ToolSelectField
            label={isTamil ? 'அறுவடை அலகு' : 'Harvest Unit'}
            options={[
              { id: 'kg', label: 'kg' },
              { id: 'quintal', label: 'Quintal (100 kg)' },
              { id: 'ton', label: 'Ton (1000 kg)' },
            ]}
            selected={harvestUnit}
            onSelect={setHarvestUnit}
            isTamil={isTamil}
          />
          <ToolInputField label={isTamil ? 'எதிர்பார்க்கப்படும் விற்பனை விலை (₹)' : 'Expected Selling Price (₹)'} value={sellingPrice} onChangeText={setSellingPrice} keyboardType="decimal-pad" placeholder="e.g. 44" isTamil={isTamil} />
          <ToolSelectField
            label={isTamil ? 'விலை அலகு' : 'Price Unit'}
            options={[
              { id: 'per_kg', label: '₹ / kg' },
              { id: 'per_quintal', label: '₹ / quintal' },
            ]}
            selected={priceUnit}
            onSelect={setPriceUnit}
            isTamil={isTamil}
          />
        </ToolSectionCard>

        <ToolSectionCard title={isTamil ? 'சாகுபடி செலவுகள் (₹)' : 'Cultivation Expenses (₹)'} isTamil={isTamil}>
          <ToolInputField label={isTamil ? 'விதை செலவு' : 'Seed Expense'} value={seedExp} onChangeText={setSeedExp} keyboardType="decimal-pad" placeholder="0" />
          <ToolInputField label={isTamil ? 'உரச் செலவு' : 'Fertilizer Expense'} value={fertExp} onChangeText={setFertExp} keyboardType="decimal-pad" placeholder="0" />
          <ToolInputField label={isTamil ? 'மருந்து செலவு' : 'Pesticide Expense'} value={pestExp} onChangeText={setPestExp} keyboardType="decimal-pad" placeholder="0" />
          <ToolInputField label={isTamil ? 'கூலி / தொழிலாளர்' : 'Labour Expense'} value={labourExp} onChangeText={setLabourExp} keyboardType="decimal-pad" placeholder="0" />
          <ToolInputField label={isTamil ? 'நீர்ப்பாசன செலவு' : 'Irrigation Expense'} value={irrigExp} onChangeText={setIrrigExp} keyboardType="decimal-pad" placeholder="0" />
          <ToolInputField label={isTamil ? 'இயந்திர / கருவி செலவு' : 'Equipment Expense'} value={equipExp} onChangeText={setEquipExp} keyboardType="decimal-pad" placeholder="0" />
          <ToolInputField label={isTamil ? 'போக்குவரத்து செலவு' : 'Transport Expense'} value={transExp} onChangeText={setTransExp} keyboardType="decimal-pad" placeholder="0" />
          <ToolInputField label={isTamil ? 'பிற செலவுகள்' : 'Other Expenses'} value={otherExp} onChangeText={setOtherExp} keyboardType="decimal-pad" placeholder="0" />
        </ToolSectionCard>

        <View style={styles.btnRow}>
          <View style={{ flex: 1 }}>
            <ToolPrimaryButton label={tt.calculateBtn} onPress={handleCalculate} isTamil={isTamil} />
          </View>
          <View style={{ flex: 1 }}>
            <ToolSecondaryButton label={tt.resetBtn} onPress={handleReset} isTamil={isTamil} />
          </View>
        </View>

        {result && !result.ok ? (
          <ToolErrorState title={(isTamil ? result.errorTa : result.error) || 'Invalid input'} body="" isTamil={isTamil} />
        ) : null}

        {result?.ok && result.data ? (
          <>
            <CalculatorResultCard
              title={isTamil ? 'லாப மதிப்பீட்டுச் சுருக்கம்' : 'Estimated Profit Summary'}
              rows={[
                {
                  label: isTamil ? 'எதிர்பார்க்கப்படும் வருவாய்' : 'Expected Revenue',
                  value: `₹${result.data.expectedRevenueInr.toLocaleString('en-IN')}`,
                },
                {
                  label: isTamil ? 'மொத்த சாகுபடி செலவு' : 'Total Cultivation Cost',
                  value: `₹${result.data.totalCostInr.toLocaleString('en-IN')}`,
                },
                {
                  label: isTamil ? 'மதிப்பீட்டு நிகர லாபம்' : 'Estimated Net Profit',
                  value: `₹${result.data.netProfitInr.toLocaleString('en-IN')}`,
                  highlight: true,
                },
                ...(result.data.profitMarginPercent !== null
                  ? [
                      {
                        label: isTamil ? 'லாப விகிதம் (%)' : 'Profit Margin',
                        value: `${result.data.profitMarginPercent}%`,
                      },
                    ]
                  : []),
                ...(result.data.roiPercent !== null
                  ? [
                      {
                        label: 'ROI',
                        value: `${result.data.roiPercent}%`,
                      },
                    ]
                  : []),
                ...(result.data.breakEvenPricePerUnit !== null
                  ? [
                      {
                        label: isTamil ? 'சமநிலை விலை' : `Break-Even Price (per ${harvestUnit})`,
                        value: `₹${result.data.breakEvenPricePerUnit}`,
                      },
                    ]
                  : []),
              ]}
              formula={isTamil ? result.formulaTa : result.formulaEn}
              isTamil={isTamil}
            />

            <ToolSectionCard title={isTamil ? 'வருவாய் vs செலவு ஒப்பீடு' : 'Revenue vs Cost Comparison'} isTamil={isTamil}>
              <Text style={styles.barLabel}>
                {isTamil ? 'வருவாய்' : 'Revenue'}: ₹{result.data.expectedRevenueInr.toLocaleString('en-IN')}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFillGreen, { width: `${revBarWidth}%` }]} />
              </View>
              <Text style={styles.barLabel}>
                {isTamil ? 'செலவு' : 'Cost'}: ₹{result.data.totalCostInr.toLocaleString('en-IN')}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFillAmber, { width: `${costBarWidth}%` }]} />
              </View>
            </ToolSectionCard>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  btnRow: { flexDirection: 'row', gap: 10 },
  hintText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, color: TOOLS_COLORS.primary },
  barLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: TOOLS_COLORS.textPrimary },
  barTrack: { height: 12, borderRadius: 6, backgroundColor: '#EDF1EB', overflow: 'hidden' },
  barFillGreen: { height: '100%', backgroundColor: TOOLS_COLORS.primary, borderRadius: 6 },
  barFillAmber: { height: '100%', backgroundColor: '#D97706', borderRadius: 6 },
});
