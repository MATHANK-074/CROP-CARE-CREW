import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  TOOLS_COLORS,
  ToolDisclaimer,
  ToolEmptyState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSourceCard,
} from '../../components/tools/ToolsShared';
import { ALL_FERTILIZERS } from '../../data/fertilizerCatalogue';
import { TOOLS_IMAGES } from '../../data/toolsCatalog';
import { useAuth, useLanguage } from '../../hooks';
import { saveAdvisoryItem } from '../../services/toolsStorageService';

export default function FertilizerDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const tt = t.tools;

  const item = useMemo(() => ALL_FERTILIZERS.find((f) => f.id === id), [id]);
  const [savedNotice, setSavedNotice] = useState(false);

  if (!item) {
    return (
      <View style={styles.root}>
        <ToolScreenHeader title="Fertilizer Details" fallbackRoute="/tools/chemical-fertilizers" />
        <View style={styles.content}>
          <ToolEmptyState
            title="Fertilizer not found"
            body="Select a fertilizer from the Chemical or Organic Fertilizer Guide."
          />
        </View>
      </View>
    );
  }

  const img =
    TOOLS_IMAGES[item.imageKey as keyof typeof TOOLS_IMAGES] || TOOLS_IMAGES['chemical-fertilizer'];

  const handleSave = async () => {
    if (!session?.user?.id) return;
    await saveAdvisoryItem(session.user.id, {
      id: `fert-${item.id}`,
      category: 'fertilizer',
      title: isTamil ? item.nameTa : item.nameEn,
      subtitle: item.nutrientComposition,
      summary: isTamil ? item.purposeTa : item.purposeEn,
      route: `/tools/fertilizer-details?id=${item.id}`,
    });
    setSavedNotice(true);
  };

  return (
    <View style={styles.root}>
      <ToolScreenHeader
        title={isTamil ? item.nameTa : item.nameEn}
        subtitle={item.nutrientComposition}
        fallbackRoute={item.kind === 'organic' ? '/tools/organic-fertilizers' : '/tools/chemical-fertilizers'}
        isTamil={isTamil}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Image source={img} style={styles.heroImg} contentFit="cover" />

        <ToolSectionCard title={isTamil ? 'விவரங்கள்' : 'Fertilizer Overview'} isTamil={isTamil}>
          <Text style={styles.metaLine}>
            {isTamil ? 'ஆங்கிலப் பெயர்' : 'English Name'}: {item.nameEn}
          </Text>
          <Text style={styles.metaLine}>
            {isTamil ? 'தமிழ்ப் பெயர்' : 'Tamil Name'}: {item.nameTa}
          </Text>
          <Text style={styles.metaLine}>
            {isTamil ? 'ஊட்டச்சத்து அளவு' : 'Composition'}: {item.nutrientComposition}
          </Text>
          <Text style={styles.body}>{isTamil ? item.purposeTa : item.purposeEn}</Text>
        </ToolSectionCard>

        <ToolSectionCard title={isTamil ? 'பயன்படுத்தும் முறை' : 'Conditions & Application'} isTamil={isTamil}>
          <Text style={styles.subLabel}>{isTamil ? 'பொருத்தமான நிலை' : 'Suitable Conditions'}</Text>
          <Text style={styles.body}>{isTamil ? item.suitableConditionsTa : item.suitableConditionsEn}</Text>
          <Text style={styles.subLabel}>{isTamil ? 'இடும் முறை' : 'Application Method'}</Text>
          <Text style={styles.body}>{isTamil ? item.applicationMethodsTa : item.applicationMethodsEn}</Text>
          <Text style={styles.subLabel}>{isTamil ? 'முன்னெச்சரிக்கை' : 'Precautions'}</Text>
          <Text style={styles.body}>{isTamil ? item.precautionsTa : item.precautionsEn}</Text>
        </ToolSectionCard>

        <ToolDisclaimer
          text={
            isTamil
              ? 'உரங்கள் பூஞ்சாண, பாக்டீரியா அல்லது வைரஸ் பயிர் நோய்களை நேரடியாகக் குணப்படுத்தாது. மண் பரிசோதனை அடிப்படையில் மட்டுமே அளவுகளைத் தீர்மானிக்கவும்.'
              : 'Fertilizers do not directly cure fungal, bacterial, or viral crop diseases. Determine crop-specific dosages from soil tests.'
          }
          isTamil={isTamil}
        />

        <ToolSourceCard source={`${item.sourceNote} (${item.verificationStatus})`} isTamil={isTamil} />

        {savedNotice ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{tt.savedToast}</Text>
          </View>
        ) : null}

        {item.kind === 'chemical' ? (
          <ToolPrimaryButton
            label={isTamil ? 'உரக் கணக்கீட்டில் திறக்கவும்' : 'Calculate Quantity in Fertilizer Calculator'}
            onPress={() =>
              router.push({
                pathname: '/tools/fertilizer-calculator',
                params: { fertilizerId: item.id },
              } as any)
            }
            isTamil={isTamil}
          />
        ) : null}

        <ToolSecondaryButton label={tt.saveAdvisoryBtn} onPress={handleSave} isTamil={isTamil} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  heroImg: { width: '100%', height: 170, borderRadius: 16 },
  metaLine: { fontFamily: 'Manrope_600SemiBold', fontSize: 13.5, color: TOOLS_COLORS.textPrimary },
  subLabel: { fontFamily: 'Sora_700Bold', fontSize: 13, color: TOOLS_COLORS.primary, marginTop: 4 },
  body: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 19, color: TOOLS_COLORS.textSecondary },
  toast: { backgroundColor: TOOLS_COLORS.lightGreen, borderRadius: 12, padding: 10 },
  toastText: { fontFamily: 'Manrope_600SemiBold', fontSize: 12.5, color: TOOLS_COLORS.primary },
});
