import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth, useLanguage } from '../../hooks';
import { useFarm } from '../../context/FarmContext';
import { getMapTilerStyleUrl } from '../../config/maptiler';
import {
  calculatePolygonAreaAcres,
  fetchFarmPlotsApi,
  validatePolygonVertices,
} from '../../services/plotService';
import {
  PlotBoundaryMap,
  type PlotBoundaryMapRef,
} from '../../components/map/PlotBoundaryMap';
import type { PhysicalPlotRecord } from '../../types/plot';

export default function PlotMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ farmId?: string }>();
  const { session, isAuthenticated } = useAuth();
  const { language, t } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm } = useFarm();

  const targetFarm = useMemo(() => {
    if (params.farmId) return farms.find((f) => f.farmId === params.farmId) || activeFarm;
    return activeFarm;
  }, [activeFarm, farms, params.farmId]);

  const [plots, setPlots] = useState<PhysicalPlotRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mapStyleType, setMapStyleType] = useState<'satellite' | 'streets'>('satellite');
  const [draftVertices, setDraftVertices] = useState<[number, number][]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const mapRef = useRef<PlotBoundaryMapRef | null>(null);
  const validation = useMemo(() => validatePolygonVertices(draftVertices), [draftVertices]);
  const estAcres = useMemo(
    () => (validation.valid ? calculatePolygonAreaAcres(draftVertices) : 0),
    [validation.valid, draftVertices]
  );

  useEffect(() => {
    if (!session || !targetFarm) {
      setIsLoading(false);
      return;
    }
    fetchFarmPlotsApi(session, targetFarm.farmId).then((res) => {
      if (res.ok && res.data) setPlots(res.data);
      setIsLoading(false);
    });
  }, [session, targetFarm]);

  const initialCenter: [number, number] = useMemo(() => {
    if (
      targetFarm &&
      typeof targetFarm.longitude === 'number' &&
      typeof targetFarm.latitude === 'number'
    ) {
      return [targetFarm.longitude, targetFarm.latitude];
    }
    return [78.0766, 10.9601]; // Tamil Nadu default center (Karur)
  }, [targetFarm]);

  const styleUrl = useMemo(
    () => getMapTilerStyleUrl(mapStyleType === 'satellite' ? 'hybrid' : 'streets') || '',
    [mapStyleType]
  );

  if (!isAuthenticated) return null;

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <Pressable onPress={() => router.back()} style={styles.pillBtn}>
          <Text style={[styles.pillBtnText, isTamil && styles.tamilBold]}>
            ← {t.common.back}
          </Text>
        </Pressable>
        <Text style={[styles.title, isTamil && styles.tamilBold]}>
          {t.plots.mapTitle}
        </Text>
        <Pressable
          onPress={() =>
            setMapStyleType((prev) => (prev === 'satellite' ? 'streets' : 'satellite'))
          }
          style={styles.pillBtn}
        >
          <Text style={[styles.pillBtnText, isTamil && styles.tamilBold]}>
            {mapStyleType === 'satellite' ? 'Streets' : 'Satellite'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.mapWrap}>
        {isLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#164521" />
          </View>
        ) : (
          <PlotBoundaryMap
            ref={mapRef}
            styleUrl={styleUrl}
            initialCenter={initialCenter}
            initialZoom={16}
            plots={plots}
            draftVertices={draftVertices}
            isDrawing={isDrawing}
            onAddVertex={(coord) => setDraftVertices((prev) => [...prev, coord])}
            onUpdateVertex={(idx, coord) =>
              setDraftVertices((prev) => prev.map((v, i) => (i === idx ? coord : v)))
            }
          />
        )}
      </View>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom + 12, 18) }]}>
        <Text style={[styles.hintText, isTamil && styles.tamilBody]}>
          {isDrawing ? `${t.plots.tapToDrawHint} (${draftVertices.length})` : t.plots.mapSubtitle}
          {validation.valid
            ? ` • Estimated Boundary Area: ${estAcres.toFixed(2)} ac (${(
                estAcres * 100
              ).toFixed(0)} cents, ${(estAcres * 0.40468564224).toFixed(2)} ha)`
            : ''}
        </Text>
        <View style={styles.bottomActions}>
          <Pressable
            style={[styles.actionBtn, isDrawing && styles.actionBtnActive]}
            onPress={() => setIsDrawing((prev) => !prev)}
          >
            <Text
              style={[
                styles.actionBtnText,
                isDrawing && styles.actionBtnTextActive,
                isTamil && styles.tamilBold,
              ]}
            >
              {isDrawing ? t.plots.editBoundary : t.plots.drawBoundary}
            </Text>
          </Pressable>
          {draftVertices.length > 0 ? (
            <>
              <Pressable
                style={styles.actionBtn}
                onPress={() => setDraftVertices((prev) => prev.slice(0, -1))}
              >
                <Text style={[styles.actionBtnText, isTamil && styles.tamilBold]}>
                  {t.plots.undoPoint}
                </Text>
              </Pressable>
              <Pressable
                style={styles.actionBtn}
                onPress={() => setDraftVertices([])}
              >
                <Text style={[styles.actionBtnText, isTamil && styles.tamilBold]}>
                  {t.plots.clearBoundary}
                </Text>
              </Pressable>
            </>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    backgroundColor: '#EDF6E5',
    borderBottomWidth: 1,
    borderBottomColor: '#D8E4D2',
  },
  pillBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D8E4D2',
  },
  pillBtnText: { fontSize: 12, color: '#142A10', fontFamily: 'Manrope_600SemiBold' },
  title: { fontSize: 16, color: '#142A10', fontFamily: 'Sora_700Bold' },
  mapWrap: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bottomBar: {
    padding: 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#D8E4D2',
    gap: 10,
  },
  hintText: { fontSize: 12, color: '#536052', fontFamily: 'Manrope_500Medium' },
  bottomActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#EDF6E5',
  },
  actionBtnActive: { backgroundColor: '#164521' },
  actionBtnText: { fontSize: 12, color: '#164521', fontFamily: 'Manrope_600SemiBold' },
  actionBtnTextActive: { color: '#FFFFFF' },
  tamilBold: { fontFamily: 'NotoSansTamil_700Bold' },
  tamilBody: { fontFamily: 'NotoSansTamil_500Medium' },
});
