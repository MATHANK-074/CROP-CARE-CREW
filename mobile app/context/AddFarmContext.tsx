import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { useFarm } from './FarmContext';
import {
  clearAddFarmDraft,
  createInitialAddFarmDraft,
  loadActiveAddFarmDraft,
  saveAddFarmDraft,
  type AddFarmDraft,
  type AddFarmStepNumber,
} from '../services/addFarmDraftStorage';
import { createAdditionalFarm } from '../services/farmService';
import {
  parseLandAreaInput,
  toStandardizedAcres,
} from '../services/location/landAreaService';
import { checkIsOnline } from '../services/sync/syncService';
import { enqueueFarmOperation } from '../services/sync/farmOutboxService';
import type { FarmRecord } from '../types/location';

export interface SaveFinalFarmResult {
  ok: boolean;
  pendingSync?: boolean;
  farmId?: string;
  errorType?: 'offline' | 'missing_location' | 'missing_name' | 'server_error';
}

interface AddFarmContextValue {
  draft: AddFarmDraft | null;
  hasUnfinishedDraft: boolean;
  isHydrated: boolean;
  startNewDraft: () => Promise<AddFarmDraft | null>;
  ensureDraft: () => AddFarmDraft | null;
  updateDraft: (updater: (prev: AddFarmDraft) => AddFarmDraft) => void;
  markStepCompleted: (step: AddFarmStepNumber, nextStep?: AddFarmStepNumber) => void;
  markStepSkipped: (step: AddFarmStepNumber, nextStep?: AddFarmStepNumber) => void;
  discardDraft: () => Promise<void>;
  saveFinalFarm: (options: { setAsActive: boolean }) => Promise<SaveFinalFarmResult>;
}

const AddFarmContext = createContext<AddFarmContextValue | undefined>(undefined);

export function AddFarmProvider({ children }: { children: React.ReactNode }) {
  const { session, isAuthenticated } = useAuth();
  const { refreshFarms, selectFarm, activeFarmId } = useFarm();

  const userId = session?.user?.id || null;
  const [draft, setDraft] = useState<AddFarmDraft | null>(null);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const isSavingRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;
    if (!isAuthenticated || !userId) {
      setDraft(null);
      setIsHydrated(true);
      return;
    }

    setIsHydrated(false);
    loadActiveAddFarmDraft(userId)
      .then((stored) => {
        if (!active) return;
        setDraft(stored);
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated, userId]);

  const startNewDraft = useCallback(async () => {
    if (!userId) return null;
    if (draft?.draftId) {
      await clearAddFarmDraft(userId, draft.draftId);
    }
    const fresh = createInitialAddFarmDraft(userId);
    setDraft(fresh);
    await saveAddFarmDraft(fresh);
    return fresh;
  }, [draft?.draftId, userId]);

  const ensureDraft = useCallback(() => {
    if (draft) return draft;
    if (!userId) return null;
    const fresh = createInitialAddFarmDraft(userId);
    setDraft(fresh);
    saveAddFarmDraft(fresh).catch(() => {});
    return fresh;
  }, [draft, userId]);

  const updateDraft = useCallback(
    (updater: (prev: AddFarmDraft) => AddFarmDraft) => {
      setDraft((prev) => {
        const base =
          prev || (userId ? createInitialAddFarmDraft(userId) : null);
        if (!base) return null;
        const next = updater(base);
        saveAddFarmDraft(next).catch(() => {});
        return next;
      });
    },
    [userId]
  );

  const markStepCompleted = useCallback(
    (step: AddFarmStepNumber, nextStep?: AddFarmStepNumber) => {
      updateDraft((prev) => {
        const completed = Array.from(new Set([...prev.completedSteps, step])).sort(
          (a, b) => a - b
        ) as AddFarmStepNumber[];
        const skipped = prev.skippedSteps.filter((s) => s !== step);
        return {
          ...prev,
          currentStep: nextStep ?? prev.currentStep,
          completedSteps: completed,
          skippedSteps: skipped,
        };
      });
    },
    [updateDraft]
  );

  const markStepSkipped = useCallback(
    (step: AddFarmStepNumber, nextStep?: AddFarmStepNumber) => {
      updateDraft((prev) => {
        const skipped = Array.from(new Set([...prev.skippedSteps, step])).sort(
          (a, b) => a - b
        ) as AddFarmStepNumber[];
        return {
          ...prev,
          currentStep: nextStep ?? prev.currentStep,
          skippedSteps: skipped,
        };
      });
    },
    [updateDraft]
  );

  const discardDraft = useCallback(async () => {
    if (!userId) return;
    await clearAddFarmDraft(userId, draft?.draftId);
    setDraft(null);
  }, [draft?.draftId, userId]);

  const saveFinalFarm = useCallback(
    async (options: { setAsActive: boolean }): Promise<SaveFinalFarmResult> => {
      if (isSavingRef.current) {
        return { ok: false, errorType: 'server_error' };
      }
      if (!session || !draft) {
        return { ok: false, errorType: 'server_error' };
      }

      const trimmedName = draft.farmLocation.farmName.trim();
      if (!trimmedName) {
        return { ok: false, errorType: 'missing_name' };
      }

      const selectedLocation = draft.farmLocation.selectedLocation;
      if (!selectedLocation) {
        return { ok: false, errorType: 'missing_location' };
      }

      const parsedArea = parseLandAreaInput(draft.landDetails.areaInput);
      const standardizedAreaAcres =
        parsedArea !== null
          ? toStandardizedAcres(parsedArea, draft.landDetails.areaUnit)
          : null;

      const farmPayloadParams = {
        farmName: trimmedName,
        selectedLocation,
        idempotencyKey: draft.idempotencyKey,
        area: parsedArea,
        areaUnit: draft.landDetails.areaUnit,
        standardizedAreaAcres,
        landOwnership: draft.landDetails.ownership,
        farmingPreferences:
          draft.farmingPreferences.farmingMethod ||
          draft.farmingPreferences.cultivationPatterns.length > 0
            ? {
                farmingMethod: draft.farmingPreferences.farmingMethod,
                cultivationPatterns: draft.farmingPreferences.cultivationPatterns,
              }
            : undefined,
        waterResources:
          draft.waterResources.waterSources.length > 0 ||
          draft.waterResources.irrigationMethods.length > 0 ||
          draft.waterResources.waterAvailability
            ? {
                waterSources: draft.waterResources.waterSources,
                otherSourceDescription: draft.waterResources.otherSourceDescription,
                irrigationMethods: draft.waterResources.irrigationMethods,
                waterAvailability: draft.waterResources.waterAvailability,
              }
            : undefined,
        cropPreferences:
          draft.cropPreferences.farmingIntent ||
          draft.cropPreferences.preferredCropIds.length > 0 ||
          draft.cropPreferences.needsCropSuggestions
            ? {
                farmingIntent: draft.cropPreferences.farmingIntent,
                preferredCropIds: draft.cropPreferences.preferredCropIds,
                needsCropSuggestions: draft.cropPreferences.needsCropSuggestions,
              }
            : undefined,
        livestockDetails:
          draft.livestockDetails.ownershipStatus ||
          draft.livestockDetails.selectedTypes.length > 0
            ? {
                ownershipStatus: draft.livestockDetails.ownershipStatus,
                selectedTypes: draft.livestockDetails.selectedTypes,
                counts: draft.livestockDetails.counts,
              }
            : undefined,
      };

      const online = await checkIsOnline();
      if (!online) {
        const tempFarmId = `temp-${draft.draftId}`;
        const admin = selectedLocation.administrative;
        const optimisticFarm: FarmRecord = {
          farmId: tempFarmId,
          name: trimmedName,
          isDefaultName: false,
          state: 'Tamil Nadu',
          district: admin?.districtName || null,
          taluk: admin?.talukName || null,
          village: admin?.villageName || admin?.unlistedLocality || null,
          latitude: selectedLocation.coordinates?.latitude ?? null,
          longitude: selectedLocation.coordinates?.longitude ?? null,
          area: parsedArea,
          areaUnit: draft.landDetails.areaUnit,
          standardizedAreaAcres,
          landOwnership: draft.landDetails.ownership,
          farmingPreferences: farmPayloadParams.farmingPreferences ?? null,
          waterResources: farmPayloadParams.waterResources ?? null,
          cropPreferences: farmPayloadParams.cropPreferences ?? null,
          livestockDetails: farmPayloadParams.livestockDetails ?? null,
          cultivationStatus: 'active',
          administrativeLocation: admin,
          updatedAt: new Date().toISOString(),
        };

        await enqueueFarmOperation({
          userId: session.user.id,
          farmId: tempFarmId,
          opType: 'create_farm',
          payload: farmPayloadParams,
          idempotencyKey: draft.idempotencyKey,
          optimisticFarm,
        });

        await refreshFarms();
        if (options.setAsActive || !activeFarmId) {
          selectFarm(tempFarmId);
        }
        await clearAddFarmDraft(session.user.id, draft.draftId);
        setDraft(null);
        return { ok: true, pendingSync: true, farmId: tempFarmId };
      }

      isSavingRef.current = true;
      try {
        const res = await createAdditionalFarm(session, farmPayloadParams);

        if (!res.ok || !res.data) {
          return { ok: false, errorType: 'server_error' };
        }

        const createdFarmId = res.data.farmId;
        await refreshFarms();

        if (options.setAsActive || !activeFarmId) {
          selectFarm(createdFarmId);
        }

        await clearAddFarmDraft(session.user.id, draft.draftId);
        setDraft(null);

        return { ok: true, farmId: createdFarmId };
      } finally {
        isSavingRef.current = false;
      }
    },
    [activeFarmId, draft, refreshFarms, selectFarm, session]
  );

  const value = useMemo<AddFarmContextValue>(
    () => ({
      draft,
      hasUnfinishedDraft: Boolean(draft),
      isHydrated,
      startNewDraft,
      ensureDraft,
      updateDraft,
      markStepCompleted,
      markStepSkipped,
      discardDraft,
      saveFinalFarm,
    }),
    [
      discardDraft,
      draft,
      ensureDraft,
      isHydrated,
      markStepCompleted,
      markStepSkipped,
      saveFinalFarm,
      startNewDraft,
      updateDraft,
    ]
  );

  return (
    <AddFarmContext.Provider value={value}>{children}</AddFarmContext.Provider>
  );
}

export function useAddFarm(): AddFarmContextValue {
  const ctx = useContext(AddFarmContext);
  if (!ctx) {
    throw new Error('useAddFarm must be used within an AddFarmProvider');
  }
  return ctx;
}
