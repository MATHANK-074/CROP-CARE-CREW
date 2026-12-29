import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { KrishiBottomNav } from '../../components/navigation/KrishiBottomNav';
import {
  TOOLS_COLORS,
  ToolAvailabilityNotice,
  ToolDisclaimer,
  ToolEmptyState,
  ToolOfflineNotice,
  ToolPrimaryButton,
  ToolScreenHeader,
  ToolSecondaryButton,
  ToolSectionCard,
} from '../../components/tools/ToolsShared';
import { useAuth, useLanguage } from '../../hooks';
import { useFarmWeather } from '../../hooks/useFarmWeather';
import { saveAdvisoryItem } from '../../services/toolsStorageService';

interface FieldAdvisoryItem {
  id: string;
  titleEn: string;
  titleTa: string;
  detailEn: string;
  detailTa: string;
  tone: 'info' | 'warning' | 'good';
}

export default function WeatherAdvisoryScreen() {
  const router = useRouter();
  const { language } = useLanguage();
  const { session } = useAuth();
  const isTamil = language === 'ta';
  const {
    farms,
    activeFarm,
    selectFarm,
    weather,
    isOnline,
    isRefreshing,
    errorType,
    refreshWeather,
  } = useFarmWeather();
  const [savedSuccess, setSavedSuccess] = useState(false);

  const advisories = useMemo<FieldAdvisoryItem[]>(() => {
    if (!weather) return [];
    const items: FieldAdvisoryItem[] = [];
    const rainChance = weather.todayForecast.rainChancePct ?? 0;
    const windKph = weather.current.windKph ?? 0;
    const humidity = weather.current.humidity ?? 0;
    const tempC = weather.current.tempC;

    if (rainChance >= 60) {
      items.push({
        id: 'spray-rain',
        titleEn: 'Delay Foliar Spraying & Fertilizer Top-Dressing',
        titleTa: 'இலை வழி தெளிப்பு மற்றும் மேலுரமிடுதலை தள்ளிவைக்கவும்',
        detailEn: `Rain probability is ${rainChance}%. Avoid spraying or broadcasting soluble fertilizers before rain to prevent runoff loss.`,
        detailTa: `மழை வாய்ப்பு ${rainChance}% உள்ளது. மழைக்கு முன் மருந்து தெளிப்பதோ கரையும் உரம் இடுவதோ வீணாகும்.`,
        tone: 'warning',
      });
    } else {
      items.push({
        id: 'spray-window',
        titleEn: 'Low Rain Probability Window',
        titleTa: 'குறைந்த மழை வாய்ப்பு நேரம்',
        detailEn: `Rain probability is ${rainChance}%. Morning or late afternoon is suitable for scheduled field work if wind stays calm.`,
        detailTa: `மழை வாய்ப்பு ${rainChance}% மட்டுமே. காற்று அமைதியாக இருந்தால் காலை அல்லது மாலையில் வயல் பணிகளை செய்யலாம்.`,
        tone: 'good',
      });
    }

    if (windKph >= 20) {
      items.push({
        id: 'wind-drift',
        titleEn: 'High Wind Drift Caution',
        titleTa: 'அதிக காற்று - தெளிப்பு எச்சரிக்கை',
        detailEn: `Current wind speed is ${windKph.toFixed(0)} km/h. Avoid spraying to prevent chemical drift onto nearby crops or water channels.`,
        detailTa: `தற்போதைய காற்று வேகம் ${windKph.toFixed(0)} கி.மீ/மணி. அருகிலுள்ள பயிர்களுக்கு காற்றில் மருந்து பரவாமல் இருக்க தெளிப்பை தவிர்க்கவும்.`,
        tone: 'warning',
      });
    }

    if (humidity >= 80) {
      items.push({
        id: 'humidity-fungal',
        titleEn: 'Monitor Foliage for Fungal Symptoms',
        titleTa: 'பூஞ்சை நோய் அறிகுறிகளை கண்காணிக்கவும்',
        detailEn: `Relative humidity is ${humidity}%. Inspect lower leaves of tomato, potato, onion, and turmeric for early blight or mildew.`,
        detailTa: `ஈரப்பதம் ${humidity}% உள்ளது. தக்காளி, உருளைக்கிழங்கு, வெங்காயம், மஞ்சள் பயிர்களின் கீழ் இலைகளை பரிசோதிக்கவும்.`,
        tone: 'info',
      });
    }

    if (tempC !== null && tempC >= 35) {
      items.push({
        id: 'heat-irrigation',
        titleEn: 'Heat Stress Irrigation Timing',
        titleTa: 'அதிக வெப்பம் - பாசன நேரம்',
        detailEn: `Temperature is ${tempC.toFixed(1)}°C. Schedule drip or furrow irrigation during early morning or evening to reduce evaporation.`,
        detailTa: `வெப்பநிலை ${tempC.toFixed(1)}°C உள்ளது. ஆவியாதலை குறைக்க அதிகாலை அல்லது மாலையில் பாசனம் செய்யவும்.`,
        tone: 'info',
      });
    }

    return items;
  }, [weather]);

  const handleSaveSnapshot = async () => {
    if (!weather || !session?.user?.id) return;
    await saveAdvisoryItem(session.user.id, {
      id: `weather-${activeFarm?.farmId || 'farm'}-${weather.fetchedAt}`,
      category: 'calculation',
      title: isTamil
        ? `வானிலை ஆலோசனை — ${activeFarm?.name || 'செயலில் உள்ள பண்ணை'}`
        : `Weather Advisory — ${activeFarm?.name || 'Active Farm'}`,
      subtitle: new Date(weather.fetchedAt).toLocaleString(),
      summary: isTamil
        ? `${weather.current.tempC ?? '--'}°C · ஈரப்பதம் ${weather.current.humidity ?? '--'}% · மழை ${weather.todayForecast.rainChancePct ?? '--'}%`
        : `${weather.current.tempC ?? '--'}°C · Humidity ${weather.current.humidity ?? '--'}% · Rain ${weather.todayForecast.rainChancePct ?? '--'}%`,
      route: '/tools/weather-advisory',
    });
    setSavedSuccess(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ToolScreenHeader
        title={isTamil ? 'வானிலை மற்றும் பண்ணை ஆலோசனை' : 'Weather & Farm Advisory'}
        subtitle={
          isTamil
            ? 'பண்ணை வானிலை அடிப்படையிலான கள ஆலோசனை'
            : 'Farm weather snapshot & operational field guidance'
        }
        isTamil={isTamil}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!isOnline ? (
          <ToolOfflineNotice
            title={isTamil ? 'ஆஃப்லைன் நிலை' : 'Offline Mode'}
            body={
              isTamil
                ? 'இணைய இணைப்பு இல்லை. கடைசியாக சேமிக்கப்பட்ட பண்ணை வானிலை தகவல் காட்டப்படுகிறது.'
                : 'Showing the latest cached weather snapshot for your farm.'
            }
            isTamil={isTamil}
          />
        ) : null}

        {farms.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.farmChips}
          >
            {farms.map((farm) => {
              const selected = farm.farmId === activeFarm?.farmId;
              return (
                <TouchableOpacity
                  key={farm.farmId}
                  onPress={() => selectFarm(farm.farmId)}
                  style={[styles.farmChip, selected && styles.farmChipSelected]}
                >
                  <Text
                    style={[
                      styles.farmChipText,
                      selected && styles.farmChipTextSelected,
                    ]}
                  >
                    {farm.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {!weather ? (
          <ToolEmptyState
            title={
              errorType === 'no_farm'
                ? isTamil
                  ? 'பண்ணை தேர்ந்தெடுக்கப்படவில்லை'
                  : 'No farm selected'
                : errorType === 'no_coords'
                  ? isTamil
                    ? 'பண்ணை இருப்பிட ஆயத்தொலைவுகள் இல்லை'
                    : 'Farm location coordinates missing'
                  : isTamil
                    ? 'வானிலை தகவல் இல்லை'
                    : 'Weather data unavailable'
            }
            body={
              isTamil
                ? 'உண்மையான வானிலை தரவு இல்லாதபோது கற்பனையான வானிலை எண்கள் காட்டப்படாது. பண்ணை இருப்பிடத்தைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.'
                : 'No synthetic weather values are shown when live or cached weather is unavailable. Verify farm coordinates and refresh when online.'
            }
            isTamil={isTamil}
          />
        ) : (
          <>
            <ToolSectionCard
              title={
                activeFarm?.name
                  ? `${activeFarm.name}${activeFarm.district ? ` · ${activeFarm.district}` : ''}`
                  : isTamil
                    ? 'தற்போதைய வானிலை'
                    : 'Current Farm Weather'
              }
              isTamil={isTamil}
            >
              <Text style={styles.updatedMeta}>
                {weather.isOfflineCache
                  ? isTamil
                    ? `சேமிக்கப்பட்ட தரவு (${new Date(weather.fetchedAt).toLocaleString()})`
                    : `Cached snapshot (${new Date(weather.fetchedAt).toLocaleString()})`
                  : isTamil
                    ? `புதுப்பிக்கப்பட்டது: ${new Date(weather.fetchedAt).toLocaleString()}`
                    : `Updated: ${new Date(weather.fetchedAt).toLocaleString()}`}
              </Text>

              <View style={styles.metricsGrid}>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>
                    {isTamil ? 'வெப்பநிலை' : 'Temperature'}
                  </Text>
                  <Text style={styles.metricValue}>
                    {weather.current.tempC !== null
                      ? `${weather.current.tempC.toFixed(1)}°C`
                      : '--'}
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>
                    {isTamil ? 'ஈரப்பதம்' : 'Humidity'}
                  </Text>
                  <Text style={styles.metricValue}>
                    {weather.current.humidity !== null
                      ? `${weather.current.humidity}%`
                      : '--'}
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>
                    {isTamil ? 'மழை வாய்ப்பு' : 'Rain Chance'}
                  </Text>
                  <Text style={styles.metricValue}>
                    {weather.todayForecast.rainChancePct !== null
                      ? `${weather.todayForecast.rainChancePct}%`
                      : '--'}
                  </Text>
                </View>
                <View style={styles.metricBox}>
                  <Text style={styles.metricLabel}>
                    {isTamil ? 'காற்று வேகம்' : 'Wind Speed'}
                  </Text>
                  <Text style={styles.metricValue}>
                    {weather.current.windKph !== null
                      ? `${weather.current.windKph.toFixed(0)} km/h`
                      : '--'}
                  </Text>
                </View>
              </View>

              <ToolSecondaryButton
                label={
                  isRefreshing
                    ? isTamil
                      ? 'புதுப்பிக்கிறது...'
                      : 'Refreshing...'
                    : isTamil
                      ? 'வானிலையை புதுப்பி'
                      : 'Refresh Weather'
                }
                onPress={refreshWeather}
                isTamil={isTamil}
              />
            </ToolSectionCard>

            <ToolSectionCard
              title={isTamil ? 'கள செயல்பாட்டு வழிகாட்டுதல்' : 'Field Operation Guidance'}
              isTamil={isTamil}
            >
              {advisories.map((item) => (
                <View
                  key={item.id}
                  style={[
                    styles.advisoryRow,
                    item.tone === 'warning' && styles.advisoryWarning,
                    item.tone === 'good' && styles.advisoryGood,
                  ]}
                >
                  <Text style={styles.advisoryTitle}>
                    {isTamil ? item.titleTa : item.titleEn}
                  </Text>
                  <Text style={styles.advisoryDetail}>
                    {isTamil ? item.detailTa : item.detailEn}
                  </Text>
                </View>
              ))}
            </ToolSectionCard>

            {savedSuccess ? (
              <ToolAvailabilityNotice
                title={isTamil ? 'ஆலோசனை சேமிக்கப்பட்டது' : 'Advisory Saved'}
                body={
                  isTamil
                    ? 'சேமிக்கப்பட்ட ஆலோசனைகளில் இதை நீங்கள் பார்க்கலாம்.'
                    : 'This weather snapshot advisory is saved in your Saved Advisories.'
                }
                isTamil={isTamil}
              />
            ) : null}

            <ToolPrimaryButton
              label={
                isTamil
                  ? 'வானிலை ஆலோசனையைச் சேமி'
                  : 'Save Weather Advisory'
              }
              onPress={handleSaveSnapshot}
              isTamil={isTamil}
            />
            <ToolSecondaryButton
              label={isTamil ? 'சேமித்த ஆலோசனைகள்' : 'View Saved Advisories'}
              onPress={() => router.push('/tools/saved-advisories' as never)}
              isTamil={isTamil}
            />
          </>
        )}

        <ToolDisclaimer
          text={
            isTamil
              ? 'உள்ளூர் வயல் நிலை மற்றும் தெளிப்புக்கு முன் காற்றின் வேகத்தை நேரில் சரிபார்க்கவும்.'
              : 'Always verify local field moisture and wind conditions before spraying or irrigating.'
          }
          isTamil={isTamil}
        />
      </ScrollView>
      <KrishiBottomNav activeTab="tools" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: TOOLS_COLORS.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14, paddingBottom: 100 },
  farmChips: { gap: 8, paddingVertical: 2 },
  farmChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: TOOLS_COLORS.border,
    backgroundColor: TOOLS_COLORS.white,
  },
  farmChipSelected: {
    backgroundColor: TOOLS_COLORS.primary,
    borderColor: TOOLS_COLORS.primary,
  },
  farmChipText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    color: TOOLS_COLORS.textPrimary,
  },
  farmChipTextSelected: { color: TOOLS_COLORS.white },
  updatedMeta: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: TOOLS_COLORS.textSecondary,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricBox: {
    width: '48%',
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D3E6CA',
  },
  metricLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12,
    color: TOOLS_COLORS.textSecondary,
  },
  metricValue: {
    fontFamily: 'Sora_700Bold',
    fontSize: 18,
    color: TOOLS_COLORS.textPrimary,
    marginTop: 4,
  },
  advisoryRow: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderWidth: 1,
    borderColor: '#D3E6CA',
    gap: 4,
  },
  advisoryWarning: {
    backgroundColor: TOOLS_COLORS.warningBg,
    borderColor: '#F3D6A4',
  },
  advisoryGood: {
    backgroundColor: TOOLS_COLORS.lightGreen,
    borderColor: '#CFE6C4',
  },
  advisoryTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    color: TOOLS_COLORS.textPrimary,
  },
  advisoryDetail: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
    color: TOOLS_COLORS.textSecondary,
    lineHeight: 18,
  },
});
