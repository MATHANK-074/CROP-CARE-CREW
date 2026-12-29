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
  calculateIrrigation,
  type IrrigationCalcOutput,
} from '../../utils/farmCalculators';
import type { CalculatorResult } from '../../types/tools';

export default function IrrigationCalculatorScreen() {
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [landArea, setLandArea] = useState('');
  const [areaUnit, setAreaUnit] = useState<'acre' | 'hectare' | 'cent'>('acre');
  const [depthMm, setDepthMm] = useState('');
  const [efficiency, setEfficiency] = useState('85');
  const [flowRate, setFlowRate] = useState('');
  const [flowUnit, setFlowUnit] = useState<'lpm' | 'lph'>('lpm');
  const [result, setResult] = useState<CalculatorResult<IrrigationCalcOutput> | null>(null);

  const handleCalculate = () => {
    setResult(
      calculateIrrigation({
        landArea,
        areaUnit,
        waterDepthMm: depthMm,
        efficiencyPercent: efficiency,
        flowRate,
        flowUnit,
      })
    );
  };

  const handleReset = () => {
    setLandArea('');
    setDepthMm('');
    setEfficiency('85');
    setFlowRate('');
    setResult(null);
  };

  return (
    <View style={styles.root}>
      <ToolScreenHeader
        title={isTamil ? 'நீர்ப்பாசன கணக்கீடு' : 'Irrigation Calculator'}
        subtitle={isTamil ? 'நீர் அளவு & பம்ப் நேரம்' : 'Water volume & pump runtime'}
        isTamil={isTamil}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <ToolDisclaimer
          text={
            isTamil
              ? 'நீர் ஆழத்தை (mm) உங்கள் பயிர் மற்றும் மண் தேவைக்கேற்ப உள்ளிடவும்.'
              : 'Enter the target net water depth (mm) for your irrigation schedule.'
          }
          isTamil={isTamil}
        />

        <ToolSectionCard title={isTamil ? 'பாசன உள்ளீடுகள்' : 'Irrigation Inputs'} isTamil={isTamil}>
          <ToolInputField label={isTamil ? 'நிலப் பரப்பளவு' : 'Land Area'} value={landArea} onChangeText={setLandArea} keyboardType="decimal-pad" placeholder="e.g. 1.5" isTamil={isTamil} />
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
          <ToolInputField label={isTamil ? 'நிகர நீர் ஆழம் (mm)' : 'Required Net Water Depth (mm)'} value={depthMm} onChangeText={setDepthMm} keyboardType="decimal-pad" placeholder="e.g. 25" isTamil={isTamil} />
          <ToolInputField label={isTamil ? 'பாசனத் திறன் (%)' : 'Irrigation Efficiency (%)'} value={efficiency} onChangeText={setEfficiency} keyboardType="decimal-pad" placeholder="e.g. 85" isTamil={isTamil} />
          <ToolInputField label={isTamil ? 'பம்ப் நீர் ஓட்டம்' : 'Pump Flow Rate'} value={flowRate} onChangeText={setFlowRate} keyboardType="decimal-pad" placeholder="e.g. 180" isTamil={isTamil} />
          <ToolSelectField
            label={isTamil ? 'ஓட்ட அலகு' : 'Flow Rate Unit'}
            options={[
              { id: 'lpm', label: isTamil ? 'லிட்டர் / நிமிடம் (L/min)' : 'Litres / min (LPM)' },
              { id: 'lph', label: isTamil ? 'லிட்டர் / மணி (L/hr)' : 'Litres / hour (LPH)' },
            ]}
            selected={flowUnit}
            onSelect={setFlowUnit}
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
            title={isTamil ? 'பாசனக் கணக்கீடு' : 'Irrigation Summary'}
            rows={[
              {
                label: isTamil ? 'நிகர நீர் அளவு' : 'Net Water Volume',
                value: `${result.data.netWaterLiters.toLocaleString('en-IN')} L`,
              },
              {
                label: isTamil ? 'மொத்த நீர் அளவு' : 'Gross Water Volume',
                value: `${result.data.grossWaterLiters.toLocaleString('en-IN')} L`,
              },
              {
                label: isTamil ? 'பம்ப் ஓடும் நேரம்' : 'Irrigation Duration',
                value: `${result.data.hoursPart}h ${result.data.minutesPart}m (${result.data.durationMinutes} min)`,
                highlight: true,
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
