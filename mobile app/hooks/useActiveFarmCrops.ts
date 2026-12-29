import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ImageProps } from 'expo-image';
import { useAuth, useLanguage } from '.';
import { useFarm } from '../context/FarmContext';
import { CROP_CATALOGUE, getCropImageSource } from '../data/cropCatalogue';
import { getLifecycleForCrop, getStageDisplayLabel } from '../data/cropLifecycle';
import {
  fetchCultivations,
  fetchFarmMemory,
  getCachedCultivations,
  getCachedFarmMemory,
  type CultivationCycle,
  type FarmMemoryPlot,
} from '../services/farmModulesService';

export interface ActiveFarmCropItem {
  cycleId: string;
  farmId: string;
  cropId: string;
  cropName: string;
  cropNameTa: string;
  fieldName: string | null;
  variety: string | null;
  stageKey: string;
  stageLabel: string;
  status: 'active' | 'harvesting';
  plantingDate: string;
  imageSource: ImageProps['source'];
  cycle: CultivationCycle;
}

function isActiveCultivationStatus(
  status: CultivationCycle['status']
): status is 'active' | 'harvesting' {
  return status === 'active' || status === 'harvesting';
}

function resolveCatalogueMatch(cropName: string) {
  const q = cropName.trim().toLowerCase();
  return CROP_CATALOGUE.find(
    (item) =>
      item.cropId.toLowerCase() === q ||
      item.englishName.toLowerCase() === q ||
      item.tamilName.toLowerCase() === q ||
      item.aliases.some((a) => a.toLowerCase() === q)
  );
}

export function useActiveFarmCrops() {
  const { session } = useAuth();
  const { language } = useLanguage();
  const isTamil = language === 'ta';
  const { farms, activeFarm, activeFarmId, isLoadingFarms, selectFarm } = useFarm();

  const [cycles, setCycles] = useState<CultivationCycle[]>([]);
  const [plotMemories, setPlotMemories] = useState<FarmMemoryPlot[]>([]);
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isFromCache, setIsFromCache] = useState<boolean>(false);

  const loadFarmCrops = useCallback(async () => {
    const userId = session?.user?.id;
    const farmId = activeFarm?.farmId || activeFarmId;

    if (!userId || !farmId) {
      setCycles([]);
      setPlotMemories([]);
      setSelectedCycleId(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    let hadCache = false;

    try {
      const [cachedCycles, cachedMemory] = await Promise.all([
        getCachedCultivations(userId, farmId),
        getCachedFarmMemory(userId, farmId),
      ]);

      if (cachedCycles?.cycles) {
        setCycles(cachedCycles.cycles);
        setIsFromCache(true);
        hadCache = true;
      } else {
        setCycles([]);
      }

      if (cachedMemory?.memory?.plotMemories) {
        setPlotMemories(cachedMemory.memory.plotMemories);
      } else {
        setPlotMemories([]);
      }

      if (session) {
        const [cyclesRes, memoryRes] = await Promise.all([
          fetchCultivations(session, farmId),
          fetchFarmMemory(session, farmId),
        ]);

        if (cyclesRes.ok && cyclesRes.data?.cycles) {
          setCycles(cyclesRes.data.cycles);
          setIsFromCache(false);
        } else if (!hadCache) {
          setError(
            cyclesRes.message ||
              (isTamil
                ? 'பண்ணை பயிர் விவரங்களை ஏற்ற முடியவில்லை.'
                : 'Unable to load active crops for this farm.')
          );
        }

        if (memoryRes.ok && memoryRes.data?.memory?.plotMemories) {
          setPlotMemories(memoryRes.data.memory.plotMemories);
        }
      }
    } catch {
      if (!hadCache) {
        setError(
          isTamil
            ? 'பண்ணை பயிர் விவரங்களை ஏற்ற முடியவில்லை.'
            : 'Unable to load active crops for this farm.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [activeFarm?.farmId, activeFarmId, isTamil, session]);

  useEffect(() => {
    loadFarmCrops();
  }, [loadFarmCrops]);

  const plotMap = useMemo(() => {
    const map = new Map<string, string>();
    plotMemories.forEach((plot) => {
      if (plot.plotId && plot.plotName) {
        map.set(plot.plotId, plot.plotName);
      }
    });
    return map;
  }, [plotMemories]);

  const activeCrops = useMemo<ActiveFarmCropItem[]>(() => {
    return cycles
      .filter((c) => isActiveCultivationStatus(c.status))
      .map((cycle) => {
        const match = resolveCatalogueMatch(cycle.cropName);
        const lifecycle = getLifecycleForCrop(cycle.cropName);
        const stageLabel = getStageDisplayLabel(lifecycle, cycle.stage, isTamil);
        const fieldName = cycle.plotId ? plotMap.get(cycle.plotId) || null : null;

        return {
          cycleId: cycle.cycleId,
          farmId: cycle.farmId,
          cropId: match?.cropId || cycle.cropName.trim().toLowerCase().replace(/\s+/g, '_'),
          cropName: match?.englishName || cycle.cropName,
          cropNameTa: match?.tamilName || cycle.cropName,
          fieldName,
          variety: cycle.variety || null,
          stageKey: cycle.stage,
          stageLabel,
          status: cycle.status as 'active' | 'harvesting',
          plantingDate: cycle.plantingDate,
          imageSource: getCropImageSource(cycle.cropName),
          cycle,
        };
      });
  }, [cycles, isTamil, plotMap]);

  useEffect(() => {
    if (activeCrops.length === 1) {
      setSelectedCycleId(activeCrops[0].cycleId);
      return;
    }
    if (activeCrops.length === 0) {
      setSelectedCycleId(null);
      return;
    }
    setSelectedCycleId((prev) => {
      if (prev && activeCrops.some((c) => c.cycleId === prev)) {
        return prev;
      }
      return null;
    });
  }, [activeCrops]);

  const selectedCrop = useMemo(
    () => activeCrops.find((c) => c.cycleId === selectedCycleId) || null,
    [activeCrops, selectedCycleId]
  );

  return {
    farms,
    activeFarm,
    activeFarmId: activeFarm?.farmId || activeFarmId,
    selectFarm,
    activeCrops,
    selectedCycleId,
    setSelectedCycleId,
    selectedCrop,
    isLoading: isLoading || isLoadingFarms,
    error,
    isFromCache,
    refresh: loadFarmCrops,
  };
}
