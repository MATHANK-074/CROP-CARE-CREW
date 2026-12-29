import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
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
import { useLanguage } from '../../hooks';
import {
  calculatePesticideDilution,
  type PesticideCalcOutput,
} from '../../utils/farmCalculators';
import type { CalculatorResult } from '../../types/tools';

export default function PesticideCalculatorScreen() {
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [labelRate, setLabelRate] = useState('');
  const [rateUnit, setRateUnit] = useState<
    'ml_per_liter' | 'g_per_liter' | 'ml_per_acre' | 'g_per_acre' | 'ml_per_hectare' | 'g_per_hectare'
  >('ml_per_liter');
  const [tankCap, setTankCap] = useState('16');
  const [area, setArea] = useState('');
  const [areaUnit, setAreaUnit] = useState<'acre' | 'hectare' | 'cent'>('acre');
  const [sprayVol, setSprayVol] = useState('200');
  const [sprayAreaUnit, setSprayAreaUnit] = useState<'acre' | 'hectare' | 'cent'>('acre');
  const [result, setResult] = useState<CalculatorResult<PesticideCalcOutput> | null>(null);

  const handleCalculate = () => {
    setResult(
      calculatePesticideDilution({
        labelRate,
        rateUnit,
        tankCapacityLiters: tankCap,
        applicationArea: area,
        areaUnit,
        sprayVolumePerUnitArea: sprayVol,
        sprayAreaUnit,
      })
    );
  };

  const handleReset = () => {
    setLabelRate('');
    setArea('');
    setResult(null);
  };

  return (
    <View style={styles.root}>
      <ToolScreenHeader
        title={isTamil ? 'மருந்து கலவை கணக்கீடு' : 'Pesticide Dilution Calculator'}
        subtitle={isTamil ? 'லேபிள் அளவின்படி கணக்கீடு' : 'Label-rate spray & tank calculator'}
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <ToolDisclaimer
          text={
            isTamil
              ? 'பூச்சிக்கொல்லி அளவுகளைத் தயாரிப்பு லேபிளிலிருந்து மட்டுமே உள்ளிடவும். இந்தக் கருவி மருந்து அளவுகளைப் பரிந்துரைக்காது.'
              : 'Enter the exact approved product label rate and spray volume. This calculator never suggests or invents pesticide dosages.'
          }
          isTamil={isTamil}
        />

        <ToolSectionCard title={isTamil ? 'லேபிள் & தெளிப்பான் விவரம்' : 'Label & Sprayer Inputs'} isTamil={isTamil}>
          <ToolInputField label={isTamil ? 'அங்கீகரிக்கப்பட்ட லேபிள் அளவு' : 'Approved Product Label Rate'} value={labelRate} onChangeText={setLabelRate} keyboardType="decimal-pad" placeholder="e.g. 2" isTamil={isTamil} />
          <ToolSelectField
            label={isTamil ? 'அளவு அலகு' : 'Rate Unit'}
            options={[
              { id: 'ml_per_liter', label: 'ml / L' },
              { id: 'g_per_liter', label: 'g / L' },
              { id: 'ml_per_acre', label: 'ml / acre' },
              { id: 'g_per_acre', label: 'g / acre' },
              { id: 'ml_per_hectare', label: 'ml / ha' },
              { id: 'g_per_hectare', label: 'g / ha' },
            ]}
            selected={rateUnit}
            onSelect={setRateUnit}
            isTamil={isTamil}
          />
          <ToolInputField label={isTamil ? 'தெளிப்பான் டேங்க் கொள்ளளவு (L)' : 'Tank Capacity (Litres)'} value={tankCap} onChangeText={setTankCap} keyboardType="decimal-pad" placeholder="e.g. 16" isTamil={isTamil} />
          <ToolInputField label={isTamil ? 'தெளிக்கும் பரப்பளவு' : 'Application Area'} value={area} onChangeText={setArea} keyboardType="decimal-pad" placeholder="e.g. 1" isTamil={isTamil} />
          <ToolSelectField
            label={isTamil ? 'பரப்பளவு அலகு' : 'Area Unit'}
            options={[
              { id: 'acre', label: isTamil ? 'ஏக்கர்' : 'Acre' },
              { id: 'hectare', label: isTamil ? 'ஹெக்டேர்' : 'Hectare' },
              { id: 'cent', label: isTamil ? 'சென்ட்' : 'Cent' },
            ]}
            selected={areaUnit}
            onSelect={setAreaUnit}
            isTamil={isTamil}
          />
          <ToolInputField label={isTamil ? 'லேபிள் தெளிப்பு நீர் அளவு (L)' : 'Label Spray Volume (Litres)'} value={sprayVol} onChangeText={setSprayVol} keyboardType="decimal-pad" placeholder="e.g. 200" isTamil={isTamil} />
          <ToolSelectField
            label={isTamil ? 'தெளிப்பு நீர் அலகு' : 'Spray Volume Per'}
            options={[
              { id: 'acre', label: isTamil ? 'ஏக்கருக்கு' : 'per Acre' },
              { id: 'hectare', label: isTamil ? 'ஹெக்டேருக்கு' : 'per Hectare' },
              { id: 'cent', label: isTamil ? 'சென்ட்டுக்கு' : 'per Cent' },
            ]}
            selected={sprayAreaUnit}
            onSelect={setSprayAreaUnit}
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
          <CalculatorResultCard
            title={isTamil ? 'கலவைக் கணக்கீடு' : 'Dilution Summary'}
            rows={[
              {
                label: isTamil ? 'தேவையான மருந்து அளவு' : 'Required Product Quantity',
                value: `${result.data.requiredProductAmount} ${result.data.productUnitLabel}`,
                highlight: true,
              },
              {
                label: isTamil ? 'மொத்த கரைசல் அளவு' : 'Total Spray Volume',
                value: `${result.data.totalSprayVolumeLiters} L`,
              },
              {
                label: isTamil ? 'டேங்க் நிரப்பும் எண்ணிக்கை' : 'Tank Refills',
                value: `${result.data.tankRefills}`,
              },
            ]}
            formula={isTamil ? result.formulaTa : result.formulaEn}
            isTamil={isTamil}
          />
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
