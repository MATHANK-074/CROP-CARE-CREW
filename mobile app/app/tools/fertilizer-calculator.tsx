import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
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
import { CHEMICAL_FERTILIZERS } from '../../data/fertilizerCatalogue';
import { useAuth, useLanguage } from '../../hooks';
import { saveAdvisoryItem } from '../../services/toolsStorageService';
import {
  calculateFertilizer,
  type FertilizerCalcOutput,
} from '../../utils/farmCalculators';
import type { CalculatorResult } from '../../types/tools';

export default function FertilizerCalculatorScreen() {
  const { fertilizerId } = useLocalSearchParams<{ fertilizerId?: string }>();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [selectedId, setSelectedId] = useState(
    fertilizerId && CHEMICAL_FERTILIZERS.some((f) => f.id === fertilizerId)
      ? fertilizerId
      : 'urea'
  );
  const selectedFert = useMemo(
    () => CHEMICAL_FERTILIZERS.find((f) => f.id === selectedId) || CHEMICAL_FERTILIZERS[0],
    [selectedId]
  );

  const defaultPct = useMemo(() => {
    const r = selectedFert.npkRatio;
    if (!r) return '21';
    if (r.n >= r.p && r.n >= r.k) return String(r.n);
    if (r.p >= r.n && r.p >= r.k) return String(r.p);
    return String(r.k || 46);
  }, [selectedFert]);

  const [nutrientReq, setNutrientReq] = useState('');
  const [reqUnit, setReqUnit] = useState<'acre' | 'hectare' | 'cent'>('acre');
  const [nutrientPct, setNutrientPct] = useState(defaultPct);
  const [landArea, setLandArea] = useState('');
  const [areaUnit, setAreaUnit] = useState<'acre' | 'hectare' | 'cent'>('acre');
  const [pricePerKg, setPricePerKg] = useState('');
  const [result, setResult] = useState<CalculatorResult<FertilizerCalcOutput> | null>(null);

  const handleSelectFert = (id: string) => {
    setSelectedId(id);
    const f = CHEMICAL_FERTILIZERS.find((x) => x.id === id);
    if (f?.npkRatio) {
      const maxVal = Math.max(f.npkRatio.n, f.npkRatio.p, f.npkRatio.k);
      if (maxVal > 0) setNutrientPct(String(maxVal));
    }
    setResult(null);
  };

  const handleCalculate = () => {
    const res = calculateFertilizer({
      nutrientReqPerUnit: nutrientReq,
      reqAreaUnit: reqUnit,
      nutrientPercent: nutrientPct,
      landArea,
      landAreaUnit: areaUnit,
      pricePerKg,
      npkRatio: selectedFert.npkRatio,
    });
    setResult(res);
  };

  const handleReset = () => {
    setNutrientReq('');
    setLandArea('');
    setPricePerKg('');
    setResult(null);
  };

  const handleSave = async () => {
    if (!session?.user?.id || !result?.ok || !result.data) return;
    await saveAdvisoryItem(session.user.id, {
      id: `calc-fert-${Date.now()}`,
      category: 'calculation',
      title: `${isTamil ? selectedFert.nameTa : selectedFert.nameEn}: ${result.data.fertilizerQuantityKg} kg`,
      subtitle: `${landArea} ${areaUnit}`,
      summary: `Total nutrient: ${result.data.totalNutrientKg} kg`,
      route: '/tools/fertilizer-calculator',
    });
  };

  return (
    <View style={styles.root}>
      <ToolScreenHeader
        title={isTamil ? 'உர அளவு கணக்கீடு' : 'Fertilizer Calculator'}
        subtitle={isTamil ? 'ஆஃப்லைன் உரக் கணக்கீடு' : 'Offline nutrient-to-fertilizer math'}
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <ToolDisclaimer
          text={
            isTamil
              ? 'இது கணிதக் கணக்கீட்டுக் கருவி மட்டுமே; பயிர்-வாரியான உரப் பரிந்துரை அல்ல. மண் பரிசோதனைப் பரிந்துரையை உள்ளிடவும்.'
              : 'Mathematical calculator only—not a crop-specific prescription. Enter your soil-test or extension-recommended nutrient rate.'
          }
          isTamil={isTamil}
        />

        <ToolSectionCard title={isTamil ? 'உர உள்ளீடுகள்' : 'Calculator Inputs'} isTamil={isTamil}>
          <ToolSelectField
            label={isTamil ? 'உர வகை' : 'Fertilizer Type'}
            options={CHEMICAL_FERTILIZERS.slice(0, 12).map((f) => ({
              id: f.id,
              label: isTamil ? f.nameTa : f.nameEn,
            }))}
            selected={selectedId}
            onSelect={handleSelectFert}
            isTamil={isTamil}
          />
          <ToolInputField
            label={isTamil ? 'தேவையான ஊட்டச்சத்து (kg / அலகு)' : 'Required Nutrient (kg per unit area)'}
            value={nutrientReq}
            onChangeText={setNutrientReq}
            keyboardType="decimal-pad"
            placeholder="e.g. 40"
            isTamil={isTamil}
          />
          <ToolSelectField
            label={isTamil ? 'ஊட்டச்சத்து தேவை அலகு' : 'Requirement Area Unit'}
            options={[
              { id: 'acre', label: isTamil ? 'ஏக்கர்' : 'per Acre' },
              { id: 'hectare', label: isTamil ? 'ஹெக்டேர்' : 'per Hectare' },
              { id: 'cent', label: isTamil ? 'சென்ட்' : 'per Cent' },
            ]}
            selected={reqUnit}
            onSelect={setReqUnit}
            isTamil={isTamil}
          />
          <ToolInputField
            label={isTamil ? 'உரத்தில் ஊட்டச்சத்து சதவீதம் (%)' : 'Fertilizer Nutrient %'}
            value={nutrientPct}
            onChangeText={setNutrientPct}
            keyboardType="decimal-pad"
            placeholder="e.g. 46"
            isTamil={isTamil}
          />
          <ToolInputField
            label={isTamil ? 'நிலப் பரப்பளவு' : 'Land Area'}
            value={landArea}
            onChangeText={setLandArea}
            keyboardType="decimal-pad"
            placeholder="e.g. 2.5"
            isTamil={isTamil}
          />
          <ToolSelectField
            label={isTamil ? 'நில அலகு' : 'Land Area Unit'}
            options={[
              { id: 'acre', label: isTamil ? 'ஏக்கர்' : 'Acre' },
              { id: 'hectare', label: isTamil ? 'ஹெக்டேர்' : 'Hectare' },
              { id: 'cent', label: isTamil ? 'சென்ட்' : 'Cent' },
            ]}
            selected={areaUnit}
            onSelect={setAreaUnit}
            isTamil={isTamil}
          />
          <ToolInputField
            label={isTamil ? 'கிலோ விலை ₹ (விருப்பம்)' : 'Price per kg ₹ (optional)'}
            value={pricePerKg}
            onChangeText={setPricePerKg}
            keyboardType="decimal-pad"
            placeholder="e.g. 6"
            isTamil={isTamil}
          />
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
              title={isTamil ? 'கணக்கீட்டு முடிவு' : 'Calculated Fertilizer Requirement'}
              rows={[
                {
                  label: isTamil ? 'தேவையான உர அளவு' : 'Required Fertilizer Quantity',
                  value: `${result.data.fertilizerQuantityKg} kg`,
                  highlight: true,
                },
                {
                  label: isTamil ? 'மொத்த ஊட்டச்சத்து' : 'Total Target Nutrient Supplied',
                  value: `${result.data.totalNutrientKg} kg`,
                },
                ...(result.data.secondarySupplied
                  ? [
                      {
                        label: isTamil ? 'கிடைக்கும் N / P / K' : 'Supplied N / P₂O₅ / K₂O',
                        value: `${result.data.secondarySupplied.nKg ?? 0} / ${result.data.secondarySupplied.pKg ?? 0} / ${result.data.secondarySupplied.kKg ?? 0} kg`,
                      },
                    ]
                  : []),
                ...(result.data.estimatedCostInr !== null
                  ? [
                      {
                        label: isTamil ? 'மதிப்பீட்டுச் செலவு' : 'Estimated Cost',
                        value: `₹${result.data.estimatedCostInr.toLocaleString('en-IN')}`,
                      },
                    ]
                  : []),
              ]}
              formula={isTamil ? result.formulaTa : result.formulaEn}
              isTamil={isTamil}
            />
            <ToolSecondaryButton label={tt.saveAdvisoryBtn} onPress={handleSave} isTamil={isTamil} />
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
});
