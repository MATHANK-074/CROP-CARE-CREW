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
import { TARGET_TOOL_CROPS } from '../../data/toolsCatalog';
import { useLanguage } from '../../hooks';
import {
  calculateSeedRate,
  type SeedRateCalcOutput,
} from '../../utils/farmCalculators';
import type { CalculatorResult } from '../../types/tools';

export default function SeedCalculatorScreen() {
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [cropId, setCropId] = useState('paddy');
  const [landArea, setLandArea] = useState('');
  const [areaUnit, setAreaUnit] = useState<'acre' | 'hectare' | 'cent'>('acre');
  const [seedRate, setSeedRate] = useState('');
  const [seedRateUnit, setSeedRateUnit] = useState<'kg_per_acre' | 'kg_per_hectare'>('kg_per_acre');
  const [pricePerKg, setPricePerKg] = useState('');
  const [result, setResult] = useState<CalculatorResult<SeedRateCalcOutput> | null>(null);

  const handleCalculate = () => {
    setResult(
      calculateSeedRate({
        landArea,
        areaUnit,
        seedRate,
        seedRateUnit,
        pricePerKg,
      })
    );
  };

  const handleReset = () => {
    setLandArea('');
    setSeedRate('');
    setPricePerKg('');
    setResult(null);
  };

  return (
    <View style={styles.root}>
      <ToolScreenHeader
        title={isTamil ? 'விதை அளவு கணக்கீடு' : 'Seed Rate Calculator'}
        subtitle={isTamil ? 'தேவையான விதை & செலவு' : 'Seed quantity & cost'}
        isTamil={isTamil}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <ToolDisclaimer
          text={
            isTamil
              ? 'உங்கள் ரகம் மற்றும் நடவு முறைக்கு அங்கீகரிக்கப்பட்ட விதை அளவை உள்ளிடவும்.'
              : 'Enter the established seed rate for your chosen variety and spacing.'
          }
          isTamil={isTamil}
        />

        <ToolSectionCard title={isTamil ? 'விதை உள்ளீடுகள்' : 'Seed Rate Inputs'} isTamil={isTamil}>
          <ToolSelectField
            label={isTamil ? 'பயிர்' : 'Crop'}
            options={TARGET_TOOL_CROPS.map((c) => ({ id: c.id, label: isTamil ? c.ta : c.en }))}
            selected={cropId}
            onSelect={setCropId}
            isTamil={isTamil}
          />
          <ToolInputField label={isTamil ? 'நிலப் பரப்பளவு' : 'Land Area'} value={landArea} onChangeText={setLandArea} keyboardType="decimal-pad" placeholder="e.g. 2" isTamil={isTamil} />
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
          <ToolInputField label={isTamil ? 'விதை அளவு விகிதம்' : 'Established Seed Rate'} value={seedRate} onChangeText={setSeedRate} keyboardType="decimal-pad" placeholder="e.g. 12" isTamil={isTamil} />
          <ToolSelectField
            label={isTamil ? 'விகித அலகு' : 'Seed Rate Unit'}
            options={[
              { id: 'kg_per_acre', label: 'kg / acre' },
              { id: 'kg_per_hectare', label: 'kg / hectare' },
            ]}
            selected={seedRateUnit}
            onSelect={setSeedRateUnit}
            isTamil={isTamil}
          />
          <ToolInputField label={isTamil ? 'விதை விலை ₹/kg (விருப்பம்)' : 'Seed Price ₹/kg (optional)'} value={pricePerKg} onChangeText={setPricePerKg} keyboardType="decimal-pad" placeholder="e.g. 45" isTamil={isTamil} />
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
            title={isTamil ? 'விதை கணக்கீட்டு முடிவு' : 'Seed Requirement Summary'}
            rows={[
              {
                label: isTamil ? 'தேவையான விதை அளவு' : 'Required Seed Quantity',
                value: `${result.data.requiredSeedKg} kg`,
                highlight: true,
              },
              ...(result.data.estimatedCostInr !== null
                ? [
                    {
                      label: isTamil ? 'மதிப்பீட்டுச் செலவு' : 'Estimated Seed Cost',
                      value: `₹${result.data.estimatedCostInr.toLocaleString('en-IN')}`,
                    },
                  ]
                : []),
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
