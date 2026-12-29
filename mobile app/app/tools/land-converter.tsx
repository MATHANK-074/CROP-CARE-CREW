import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  CalculatorResultCard,
  TOOLS_COLORS,
  ToolErrorState,
  ToolInputField,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { useLanguage } from '../../hooks';
import {
  convertLandArea,
  type LandAreaUnit,
} from '../../utils/farmCalculators';

export default function LandConverterScreen() {
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const [value, setValue] = useState('1');
  const [unit, setUnit] = useState<LandAreaUnit>('acre');

  const result = useMemo(() => convertLandArea(value, unit), [value, unit]);

  return (
    <View style={styles.root}>
      <ToolScreenHeader
        title={isTamil ? 'நில அளவு மாற்றி' : 'Land Area Converter'}
        subtitle={isTamil ? 'ஏக்கர், ஹெக்டேர், சென்ட், சதுர அடி' : 'Instant offline unit conversion'}
        isTamil={isTamil}
      />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <ToolSectionCard title={isTamil ? 'நில அளவை உள்ளிடவும்' : 'Enter Land Area'} isTamil={isTamil}>
          <ToolInputField
            label={isTamil ? 'அளவு' : 'Area Value'}
            value={value}
            onChangeText={setValue}
            keyboardType="decimal-pad"
            placeholder="e.g. 1"
            isTamil={isTamil}
          />
          <ToolSelectField
            label={isTamil ? 'அலகு' : 'From Unit'}
            options={[
              { id: 'acre', label: isTamil ? 'ஏக்கர்' : 'Acre' },
              { id: 'hectare', label: isTamil ? 'ஹெக்டேர்' : 'Hectare' },
              { id: 'cent', label: isTamil ? 'சென்ட்' : 'Cent' },
              { id: 'sqft', label: isTamil ? 'சதுர அடி' : 'Sq. ft' },
              { id: 'sqm', label: isTamil ? 'சதுர மீட்டர்' : 'Sq. m' },
              { id: 'sqkm', label: isTamil ? 'சதுர கி.மீ' : 'Sq. km' },
            ]}
            selected={unit}
            onSelect={setUnit}
            isTamil={isTamil}
          />
          <ToolSecondaryButton label={tt.resetBtn} onPress={() => setValue('1')} isTamil={isTamil} />
        </ToolSectionCard>

        {value.trim().length > 0 && !result.ok ? (
          <ToolErrorState title={(isTamil ? result.errorTa : result.error) || 'Invalid input'} body="" isTamil={isTamil} />
        ) : null}

        {result.ok && result.data ? (
          <CalculatorResultCard
            title={isTamil ? 'மாற்றப்பட்ட அளவுகள்' : 'Converted Values'}
            rows={[
              { label: isTamil ? 'ஏக்கர் (Acre)' : 'Acre', value: String(result.data.acre), highlight: unit !== 'acre' },
              { label: isTamil ? 'ஹெக்டேர் (Hectare)' : 'Hectare', value: String(result.data.hectare) },
              { label: isTamil ? 'சென்ட் (Cent)' : 'Cent', value: String(result.data.cent), highlight: unit === 'acre' },
              { label: isTamil ? 'சதுர அடி (Sq. ft)' : 'Square Feet', value: result.data.sqft.toLocaleString('en-IN') },
              { label: isTamil ? 'சதுர மீட்டர் (Sq. m)' : 'Square Metre', value: result.data.sqm.toLocaleString('en-IN') },
              { label: isTamil ? 'சதுர கி.மீ (Sq. km)' : 'Square Kilometre', value: String(result.data.sqkm) },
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
});
