import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolErrorState,
  ToolInputField,
  ToolLoadingState,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
  ToolSelectField,
} from '../../components/tools/ToolsShared';
import { useAuth, useLanguage } from '../../hooks';
import {
  fetchPestSymptomQuestions,
  savePestDraft,
  submitPestSymptomAssessment,
} from '../../services/toolsPestService';
import type { PestSymptomQuestion } from '../../types/tools';

const SUPPORTED_CROPS = [
  { id: 'tomato', labelEn: 'Tomato', labelTa: 'தக்காளி' },
  { id: 'potato', labelEn: 'Potato', labelTa: 'உருளைக்கிழங்கு' },
  { id: 'onion', labelEn: 'Onion', labelTa: 'வெங்காயம்' },
  { id: 'garlic', labelEn: 'Garlic', labelTa: 'பூண்டு' },
  { id: 'carrot', labelEn: 'Carrot', labelTa: 'கேரட்' },
  { id: 'turmeric', labelEn: 'Turmeric', labelTa: 'மஞ்சள்' },
];

export default function PestSymptomsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    cropId?: string;
    cropName?: string;
    farmId?: string;
    cultivationId?: string;
  }>();
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';

  const initialCrop =
    SUPPORTED_CROPS.find(
      (c) =>
        c.id === params.cropId?.toLowerCase() ||
        c.labelEn.toLowerCase() === params.cropName?.toLowerCase()
    )?.id || 'tomato';

  const [cropId, setCropId] = useState(initialCrop);
  const [questions, setQuestions] = useState<PestSymptomQuestion[]>([]);
  const [loadingQ, setLoadingQ] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [draftSavedMsg, setDraftSavedMsg] = useState<string | null>(null);

  const [affectedPart, setAffectedPart] = useState('not_sure');
  const [damageType, setDamageType] = useState('not_sure');
  const [insectVisibility, setInsectVisibility] = useState('not_sure');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const idempRef = useRef(`pest-sym-${Date.now()}`);

  useEffect(() => {
    let mounted = true;
    const loadQ = async () => {
      if (!session?.token) {
        if (mounted) setLoadingQ(false);
        return;
      }
      setLoadingQ(true);
      setErrMsg(null);
      const res = await fetchPestSymptomQuestions({ token: session.token, cropId });
      if (mounted) {
        if (res.ok) {
          setQuestions(res.questions);
        } else {
          setErrMsg(res.message || 'Unable to load symptom questions.');
        }
        setAffectedPart('not_sure');
        setDamageType('not_sure');
        setInsectVisibility('not_sure');
        setSelectedSymptoms([]);
        setLoadingQ(false);
      }
    };
    void loadQ();
    return () => {
      mounted = false;
    };
  }, [cropId, session?.token]);

  const toggleSymptom = (id: string) => {
    if (id === 'not_sure') {
      setSelectedSymptoms([]);
      return;
    }
    setSelectedSymptoms((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async () => {
    if (!session?.token || !session?.user?.id || submitting) return;
    setSubmitting(true);
    setErrMsg(null);
    setDraftSavedMsg(null);

    const res = await submitPestSymptomAssessment({
      token: session.token,
      userId: session.user.id,
      farmId: params.farmId || null,
      cultivationId: params.cultivationId || null,
      cropId,
      affectedPlantPart: affectedPart,
      damageType,
      insectVisibility,
      distinguishingSymptoms: selectedSymptoms,
      symptomNotes: notes,
      idempotencyKey: idempRef.current,
    });

    setSubmitting(false);
    if (res.ok && res.result) {
      idempRef.current = `pest-sym-${Date.now()}`;
      router.replace({
        pathname: '/tools/pest-result',
        params: {
          pestRecordId: res.result.pestRecordId,
          payload: JSON.stringify(res.result),
        },
      } as never);
    } else {
      setErrMsg(
        res.message ||
          (isTamil
            ? 'அறிகுறி ஆய்வை முடிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.'
            : 'Unable to complete symptom assessment. You can retry or save a draft.')
      );
    }
  };

  const handleSaveDraft = async () => {
    if (!session?.user?.id) return;
    const cropObj = SUPPORTED_CROPS.find((c) => c.id === cropId);
    await savePestDraft(session.user.id, {
      farmId: params.farmId || null,
      cultivationId: params.cultivationId || null,
      cropId,
      cropName: cropObj ? (isTamil ? cropObj.labelTa : cropObj.labelEn) : cropId,
      affectedPlantPart: affectedPart,
      damageType,
      symptomNotes: notes,
    });
    setDraftSavedMsg(
      isTamil
        ? 'அறிகுறி பதிவு வரைவாக சேமிக்கப்பட்டது.'
        : 'Symptom observations saved as an offline draft.'
    );
  };

  const fontBody = isTamil ? 'NotoSansTamil_400Regular' : 'Manrope_500Medium';
  const fontSemi = isTamil ? 'NotoSansTamil_600SemiBold' : 'Manrope_600SemiBold';

  const q1 = questions[0];
  const q2 = questions[1];
  const q3 = questions[2];
  const q4 = questions[3];

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'அறிகுறி மூலம் பூச்சி கண்டறிதல்' : 'Identify from Symptoms'}
        subtitle={
          isTamil
            ? 'படம் இல்லாதபோது குறுகிய 4-படி வயல் ஆய்வு'
            : 'Short 4-step field check when no photo is available'
        }
        isTamil={isTamil}
        fallbackRoute="/tools/pest-identification"
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <ToolSectionCard
          title={isTamil ? 'பயிர் தேர்வு' : 'Select Crop'}
          isTamil={isTamil}
        >
          <ToolSelectField
            label={isTamil ? 'ஆதரிக்கப்படும் பயிர்கள்' : 'Supported Crops'}
            options={SUPPORTED_CROPS.map((c) => ({
              id: c.id,
              label: isTamil ? c.labelTa : c.labelEn,
            }))}
            selected={cropId}
            onSelect={setCropId}
            isTamil={isTamil}
          />
        </ToolSectionCard>

        {loadingQ ? (
          <ToolLoadingState
            message={isTamil ? 'கேள்விகள் ஏற்றப்படுகின்றன...' : 'Loading questions...'}
          />
        ) : (
          <>
            {q1 ? (
              <ToolSectionCard
                title={isTamil ? q1.question.ta : q1.question.en}
                isTamil={isTamil}
              >
                <ToolSelectField
                  label=""
                  options={q1.options.map((o) => ({
                    id: o.id,
                    label: isTamil ? o.label.ta : o.label.en,
                  }))}
                  selected={affectedPart}
                  onSelect={setAffectedPart}
                  isTamil={isTamil}
                />
              </ToolSectionCard>
            ) : null}

            {q2 ? (
              <ToolSectionCard
                title={isTamil ? q2.question.ta : q2.question.en}
                isTamil={isTamil}
              >
                <ToolSelectField
                  label=""
                  options={q2.options.map((o) => ({
                    id: o.id,
                    label: isTamil ? o.label.ta : o.label.en,
                  }))}
                  selected={damageType}
                  onSelect={setDamageType}
                  isTamil={isTamil}
                />
              </ToolSectionCard>
            ) : null}

            {q3 ? (
              <ToolSectionCard
                title={isTamil ? q3.question.ta : q3.question.en}
                isTamil={isTamil}
              >
                <ToolSelectField
                  label=""
                  options={q3.options.map((o) => ({
                    id: o.id,
                    label: isTamil ? o.label.ta : o.label.en,
                  }))}
                  selected={insectVisibility}
                  onSelect={setInsectVisibility}
                  isTamil={isTamil}
                />
              </ToolSectionCard>
            ) : null}

            {q4 ? (
              <ToolSectionCard
                title={isTamil ? q4.question.ta : q4.question.en}
                isTamil={isTamil}
              >
                <View style={styles.multiWrap}>
                  {q4.options.map((o) => {
                    const active =
                      o.id === 'not_sure'
                        ? selectedSymptoms.length === 0
                        : selectedSymptoms.includes(o.id);
                    return (
                      <Pressable
                        key={o.id}
                        onPress={() => toggleSymptom(o.id)}
                        style={[styles.symChip, active ? styles.symActive : styles.symIdle]}
                      >
                        <Text
                          style={[
                            styles.symText,
                            { fontFamily: fontSemi },
                            active ? styles.symTextActive : styles.symTextIdle,
                          ]}
                        >
                          {isTamil ? o.label.ta : o.label.en}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ToolSectionCard>
            ) : null}

            <ToolSectionCard
              title={isTamil ? 'கூடுதல் குறிப்பு (விருப்பம்)' : 'Additional Notes (Optional)'}
              isTamil={isTamil}
            >
              <ToolInputField
                label=""
                value={notes}
                onChangeText={setNotes}
                placeholder={
                  isTamil ? 'பூச்சி நிறம் அல்லது வயல் நிலை...' : 'Insect colour, count, or stage...'
                }
                multiline
                isTamil={isTamil}
              />
            </ToolSectionCard>
          </>
        )}

        {errMsg ? <ToolErrorState title={errMsg} body="" isTamil={isTamil} /> : null}
        {draftSavedMsg ? (
          <View style={styles.draftBanner}>
            <Text style={[styles.draftText, { fontFamily: fontBody }]}>{draftSavedMsg}</Text>
          </View>
        ) : null}

        <ToolPrimaryButton
          label={
            submitting
              ? isTamil
                ? 'ஆய்வு செய்கிறது...'
                : 'Assessing...'
              : isTamil
                ? 'அறிகுறிகளை ஆய்வு செய்'
                : 'Assess Pest Symptoms'
          }
          onPress={handleSubmit}
          disabled={loadingQ || submitting}
          isTamil={isTamil}
        />

        <ToolSecondaryButton
          label={isTamil ? 'வரைவாக சேமி' : 'Save Assessment Draft'}
          onPress={handleSaveDraft}
          isTamil={isTamil}
        />
      </ScrollView>

      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  content: { padding: 16, paddingBottom: 120, gap: 12 },
  multiWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  symChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  symActive: { backgroundColor: '#194E32', borderColor: '#194E32' },
  symIdle: { backgroundColor: '#EDF6E5', borderColor: '#D6E6CE' },
  symText: { fontSize: 12.5 },
  symTextActive: { color: '#FFFFFF' },
  symTextIdle: { color: '#194E32' },
  draftBanner: {
    backgroundColor: '#EDF6E5',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C3DFB5',
  },
  draftText: { fontSize: 13, color: '#194E32' },
});
