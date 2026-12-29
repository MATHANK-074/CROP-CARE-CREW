import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { useFarm } from './FarmContext';
import {
  clearEditFarmDraft,
  computeGenuineChangedSections,
  createEditFarmDraftFromFarm,
  loadEditFarmDraft,
  reconcileEditFarmDraft,
  saveEditFarmDraft,
  type EditFarmDraft,
  type EditFarmEditableFields,
  type EditFarmSectionKey,
  type EditFieldConflict,
} from '../services/editFarmDraftStorage';
import {
  buildFarmPayload,
  getUserFarmById,
  updateFarmPartial,
} from '../services/farmService';
import { invalidateFarmPassportCache } from '../services/farmModulesService';
import {
  parseLandAreaInput,
  toStandardizedAcres,
} from '../services/location/landAreaService';
import { clearCachedFarmWeather } from '../services/weather/weatherCache';
import { checkIsOnline } from '../services/sync/syncService';
import { enqueueFarmOperation } from '../services/sync/farmOutboxService';
import type { FarmRecord } from '../types/location';

export interface SaveEditResult {
  ok: boolean;
  pendingSync?: boolean;
  errorType?:
    | 'offline'
    | 'conflict'
    | 'allocation_conflict'
    | 'archived_farm'
    | 'no_changes'
    | 'invalid_area'
    | 'server_error';
  latestFarm?: FarmRecord;
}

export interface ReloadLatestResult {
  ok: boolean;
  conflicts: EditFieldConflict[];
  autoMergedCount: number;
}

interface EditFarmContextValue {
  draft: EditFarmDraft | null;
  hasUnsavedChanges: boolean;
  hasRestoredDraft: boolean;
  pendingConflicts: EditFieldConflict[];
  beginEditFarm: (farm: FarmRecord) => Promise<EditFarmDraft | null>;
  updateEditSection: <K extends EditFarmSectionKey>(
    section: K,
    value: EditFarmEditableFields[K]
  ) => void;
  discardEditDraft: () => Promise<void>;
  reloadLatestFromServer: () => Promise<ReloadLatestResult>;
  resolveFieldConflict: (
    section: EditFarmSectionKey,
    choice: 'local' | 'server'
  ) => void;
  saveEditChanges: () => Promise<SaveEditResult>;
}

const EditFarmContext = createContext<EditFarmContextValue | undefined>(undefined);

export function EditFarmProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const { updateFarmInState, refreshFarms } = useFarm();

  const [draft, setDraft] = useState<EditFarmDraft | null>(null);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);
  const [pendingConflicts, setPendingConflicts] = useState<EditFieldConflict[]>([]);
  const isSavingRef = useRef(false);

  const userId = session?.user?.id || null;

  const beginEditFarm = useCallback(
    async (farm: FarmRecord): Promise<EditFarmDraft | null> => {
      if (!userId || !farm?.farmId) return null;
      setPendingConflicts([]);
      const stored = await loadEditFarmDraft(userId, farm.farmId);
      if (stored) {
        const baseForDiff = stored.originalFarm || farm;
        const genuine = computeGenuineChangedSections(
          userId,
          baseForDiff,
          stored.editable
        );
        if (genuine.length > 0) {
          const serverVer = farm.profileVersion ?? 1;
          const storedVer = stored.expectedProfileVersion ?? stored.originalFarm?.profileVersion ?? 1;
          if (serverVer === storedVer) {
            const synced: EditFarmDraft = {
              ...stored,
              originalFarm: farm,
              expectedProfileVersion: serverVer,
              expectedUpdatedAt: farm.updatedAt,
              changedSections: genuine,
            };
            setDraft(synced);
            setHasRestoredDraft(true);
            return synced;
          }
          // Three-way merge if server advanced while draft was stored locally
          const { mergedDraft, conflicts } = reconcileEditFarmDraft(
            userId,
            baseForDiff,
            stored.editable,
            farm
          );
          await saveEditFarmDraft(mergedDraft);
          setDraft(mergedDraft);
          setPendingConflicts(conflicts);
          setHasRestoredDraft(mergedDraft.changedSections.length > 0);
          return mergedDraft;
        }
        await clearEditFarmDraft(userId, farm.farmId);
      }
      const fresh = createEditFarmDraftFromFarm(userId, farm);
      setDraft(fresh);
      setHasRestoredDraft(false);
      return fresh;
    },
    [userId]
  );

  const updateEditSection = useCallback(
    <K extends EditFarmSectionKey>(section: K, value: EditFarmEditableFields[K]) => {
      setDraft((prev) => {
        if (!prev) return null;
        const nextEditable: EditFarmEditableFields = {
          ...prev.editable,
          [section]: value,
        };
        const changedSections = computeGenuineChangedSections(
          prev.userId,
          prev.originalFarm,
          nextEditable
        );
        const next: EditFarmDraft = {
          ...prev,
          changedSections,
          editable: nextEditable,
        };
        if (changedSections.length > 0) {
          saveEditFarmDraft(next).catch(() => {});
        } else {
          clearEditFarmDraft(prev.userId, prev.farmId).catch(() => {});
          setHasRestoredDraft(false);
        }
        return next;
      });
    },
    []
  );

  const discardEditDraft = useCallback(async () => {
    if (userId && draft?.farmId) {
      await clearEditFarmDraft(userId, draft.farmId);
    }
    setDraft(null);
    setHasRestoredDraft(false);
    setPendingConflicts([]);
  }, [draft?.farmId, userId]);

  const reloadLatestFromServer = useCallback(async (): Promise<ReloadLatestResult> => {
    if (!session || !draft?.farmId) {
      return { ok: false, conflicts: [], autoMergedCount: 0 };
    }
    const res = await getUserFarmById(session, draft.farmId);
    if (!res.ok || !res.data) {
      return { ok: false, conflicts: [], autoMergedCount: 0 };
    }
    updateFarmInState(res.data);

    const { mergedDraft, conflicts, autoMergedCount } = reconcileEditFarmDraft(
      session.user.id,
      draft.originalFarm,
      draft.editable,
      res.data
    );

    if (mergedDraft.changedSections.length > 0 || conflicts.length > 0) {
      await saveEditFarmDraft(mergedDraft);
    } else {
      await clearEditFarmDraft(session.user.id, draft.farmId);
    }

    setDraft(mergedDraft);
    setPendingConflicts(conflicts);
    setHasRestoredDraft(mergedDraft.changedSections.length > 0);
    return { ok: true, conflicts, autoMergedCount };
  }, [draft, session, updateFarmInState]);

  const resolveFieldConflict = useCallback(
    (section: EditFarmSectionKey, choice: 'local' | 'server') => {
      const conflictItem = pendingConflicts.find((c) => c.section === section);
      if (!conflictItem) return;

      setDraft((prev) => {
        if (!prev) return null;
        const chosenValue =
          choice === 'local'
            ? conflictItem.localSectionValue
            : conflictItem.serverSectionValue;
        const nextEditable: EditFarmEditableFields = {
          ...prev.editable,
          [section]: chosenValue,
        };
        const changedSections = computeGenuineChangedSections(
          prev.userId,
          prev.originalFarm,
          nextEditable
        );
        const next: EditFarmDraft = {
          ...prev,
          editable: nextEditable,
          changedSections,
        };
        if (changedSections.length > 0) {
          saveEditFarmDraft(next).catch(() => {});
        } else {
          clearEditFarmDraft(prev.userId, prev.farmId).catch(() => {});
        }
        return next;
      });

      setPendingConflicts((prev) => prev.filter((c) => c.section !== section));
    },
    [pendingConflicts]
  );

  const saveEditChanges = useCallback(async (): Promise<SaveEditResult> => {
    if (isSavingRef.current) return { ok: false, errorType: 'server_error' };
    if (!session || !draft) return { ok: false, errorType: 'server_error' };
    if (pendingConflicts.length > 0) {
      return { ok: false, errorType: 'conflict', latestFarm: draft.originalFarm };
    }
    if (draft.changedSections.length === 0) {
      return { ok: false, errorType: 'no_changes' };
    }

    const payload: Record<string, unknown> = {};
    if (
      typeof draft.expectedProfileVersion === 'number' &&
      Number.isInteger(draft.expectedProfileVersion) &&
      draft.expectedProfileVersion >= 1
    ) {
      payload.expectedProfileVersion = draft.expectedProfileVersion;
    } else if (draft.originalFarm?.profileVersion) {
      payload.expectedProfileVersion = draft.originalFarm.profileVersion;
    }
    if (draft.expectedUpdatedAt) {
      payload.expectedUpdatedAt = draft.expectedUpdatedAt;
    }

    if (draft.changedSections.includes('farmLocation')) {
      const { farmName, selectedLocation } = draft.editable.farmLocation;
      const trimmedName = farmName.trim() || draft.originalFarm.name;
      if (selectedLocation) {
        Object.assign(
          payload,
          buildFarmPayload(trimmedName, false, selectedLocation)
        );
      } else {
        payload.name = trimmedName;
        payload.isDefaultName = false;
      }
    }

    if (draft.changedSections.includes('landDetails')) {
      const { areaInput, areaUnit, ownership } = draft.editable.landDetails;
      const hasText = areaInput.trim().length > 0;
      const parsed = parseLandAreaInput(areaInput);
      if (hasText && parsed === null) {
        return { ok: false, errorType: 'invalid_area' };
      }
      // Integration point for Phase 7.3 plot allocation floor check when plot records exist.
      payload.area = parsed;
      payload.areaUnit = areaUnit;
      payload.standardizedAreaAcres =
        parsed !== null ? toStandardizedAcres(parsed, areaUnit) : null;
      payload.landOwnership = ownership;
    }

    if (draft.changedSections.includes('farmingPreferences')) {
      payload.farmingPreferences = draft.editable.farmingPreferences;
    }

    if (draft.changedSections.includes('waterResources')) {
      payload.waterResources = draft.editable.waterResources;
    }

    if (draft.changedSections.includes('cropPreferences')) {
      payload.cropPreferences = draft.editable.cropPreferences;
    }

    if (draft.changedSections.includes('livestockDetails')) {
      payload.livestockDetails = draft.editable.livestockDetails;
    }

    const online = await checkIsOnline();
    if (!online) {
      const optimisticFarm: FarmRecord = {
        ...draft.originalFarm,
        name: draft.editable.farmLocation.farmName.trim() || draft.originalFarm.name,
        ...(draft.changedSections.includes('landDetails')
          ? {
              area: (payload.area as number | null) ?? null,
              areaUnit: draft.editable.landDetails.areaUnit,
              standardizedAreaAcres:
                (payload.standardizedAreaAcres as number | null) ?? null,
              landOwnership: draft.editable.landDetails.ownership,
            }
          : {}),
        ...(draft.changedSections.includes('farmingPreferences')
          ? { farmingPreferences: draft.editable.farmingPreferences }
          : {}),
        ...(draft.changedSections.includes('waterResources')
          ? { waterResources: draft.editable.waterResources }
          : {}),
        ...(draft.changedSections.includes('cropPreferences')
          ? { cropPreferences: draft.editable.cropPreferences }
          : {}),
        ...(draft.changedSections.includes('livestockDetails')
          ? { livestockDetails: draft.editable.livestockDetails }
          : {}),
        updatedAt: new Date().toISOString(),
      };

      await enqueueFarmOperation({
        userId: session.user.id,
        farmId: draft.farmId,
        opType: 'update_farm',
        payload,
        expectedUpdatedAt: draft.expectedUpdatedAt,
        dependsOnFarmId: draft.farmId.startsWith('temp-') ? draft.farmId : null,
        optimisticFarm,
      });

      if (draft.changedSections.includes('farmLocation')) {
        await clearCachedFarmWeather(draft.farmId);
      }

      await invalidateFarmPassportCache(session.user.id, draft.farmId);
      updateFarmInState(optimisticFarm);
      await refreshFarms();
      await clearEditFarmDraft(session.user.id, draft.farmId);
      setDraft(null);
      setHasRestoredDraft(false);
      setPendingConflicts([]);
      return { ok: true, pendingSync: true };
    }

    isSavingRef.current = true;
    try {
      const res = await updateFarmPartial(session, draft.farmId, payload);
      if (!res.ok) {
        if (res.allocationConflict) {
          return { ok: false, errorType: 'allocation_conflict' };
        }
        if (res.archivedConflict) {
          return {
            ok: false,
            errorType: 'archived_farm',
            latestFarm: res.latestFarm,
          };
        }
        if (res.conflict) {
          return {
            ok: false,
            errorType: 'conflict',
            latestFarm: res.latestFarm,
          };
        }
        return { ok: false, errorType: 'server_error' };
      }

      if (draft.changedSections.includes('farmLocation')) {
        await clearCachedFarmWeather(draft.farmId);
      }
      await invalidateFarmPassportCache(session.user.id, draft.farmId);

      if (res.data) {
        updateFarmInState(res.data);
      }
      await refreshFarms();
      await clearEditFarmDraft(session.user.id, draft.farmId);
      setDraft(null);
      setHasRestoredDraft(false);
      setPendingConflicts([]);

      return { ok: true };
    } finally {
      isSavingRef.current = false;
    }
  }, [draft, pendingConflicts.length, refreshFarms, session, updateFarmInState]);

  const value = useMemo<EditFarmContextValue>(
    () => ({
      draft,
      hasUnsavedChanges: Boolean(draft && draft.changedSections.length > 0),
      hasRestoredDraft,
      pendingConflicts,
      beginEditFarm,
      updateEditSection,
      discardEditDraft,
      reloadLatestFromServer,
      resolveFieldConflict,
      saveEditChanges,
    }),
    [
      beginEditFarm,
      discardEditDraft,
      draft,
      hasRestoredDraft,
      pendingConflicts,
      reloadLatestFromServer,
      resolveFieldConflict,
      saveEditChanges,
      updateEditSection,
    ]
  );

  return (
    <EditFarmContext.Provider value={value}>{children}</EditFarmContext.Provider>
  );
}

export function useEditFarm(): EditFarmContextValue {
  const ctx = useContext(EditFarmContext);
  if (!ctx) {
    throw new Error('useEditFarm must be used within an EditFarmProvider');
  }
  return ctx;
}
