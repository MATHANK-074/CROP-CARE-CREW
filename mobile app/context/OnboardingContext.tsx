import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import {
  loadOnboardingDraft,
  saveOnboardingDraft,
} from '../services/onboardingStorage';
import {
  updateUserFarmingExperience,
  updateUserOnboardingProgress,
  updateUserPersonalDetails,
} from '../services/profileService';
import {
  generateDefaultFarmName,
  listUserFarms,
  saveFarmLandDetails,
  saveFarmLocation,
  saveFarmPreferences,
  saveFarmWaterResources,
  updateFarmPartial,
} from '../services/farmService';
import { invalidateFarmPassportCache } from '../services/farmModulesService';
import {
  parseLandAreaInput,
  toStandardizedAcres,
  type LandAreaUnit,
} from '../services/location/landAreaService';
import {
  createInitialOnboardingDraft,
  isValidFarmingExperienceId,
  type CropPreferencesDraft,
  type CultivationPatternId,
  type FarmLocationDraft,
  type LivestockDetailsDraft,
  type LivestockOwnershipStatus,
  type LivestockTypeId,
  type FarmingExperienceId,
  type FarmingIntentId,
  type FarmingMethodId,
  type FarmingPreferencesDraft,
  type IrrigationMethodId,
  type LandDetailsDraft,
  type LandOwnershipId,
  type OnboardingDraft,
  type OnboardingStepNumber,
  type PersonalDetailsDraft,
  type WaterAvailabilityId,
  type WaterResourcesDraft,
  type WaterSourceId,
} from '../types/onboarding';
import type { SelectedFarmLocation } from '../types/location';
import type { AuthErrorCode } from '../types';

export interface SavePersonalDetailsResult {
  ok: boolean;
  errorCode?: AuthErrorCode;
  farmId?: string;
}

interface OnboardingContextValue {
  draft: OnboardingDraft | null;
  isHydrated: boolean;
  currentStep: OnboardingStepNumber;
  completedSteps: OnboardingStepNumber[];
  skippedSteps: OnboardingStepNumber[];
  activeFarmId: string | null;
  updatePersonalDetails: (patch: Partial<PersonalDetailsDraft>) => void;
  savePersonalDetailsAndContinue: (
    values: PersonalDetailsDraft
  ) => Promise<SavePersonalDetailsResult>;
  updateFarmingExperienceDraft: (experience: FarmingExperienceId) => void;
  saveFarmingExperienceAndContinue: (
    experience: FarmingExperienceId
  ) => Promise<SavePersonalDetailsResult>;
  updateFarmLocationDraft: (patch: Partial<FarmLocationDraft>) => void;
  saveFarmLocationAndContinue: (params: {
    farmName: string;
    selectedLocation: SelectedFarmLocation;
  }) => Promise<SavePersonalDetailsResult>;
  skipFarmLocationAndContinue: () => Promise<SavePersonalDetailsResult>;
  updateLandDetailsDraft: (patch: Partial<LandDetailsDraft>) => void;
  saveLandDetailsAndContinue: (params: {
    areaInput: string;
    areaUnit: LandAreaUnit;
    ownership: LandOwnershipId | null;
  }) => Promise<SavePersonalDetailsResult>;
  skipLandDetailsAndContinue: () => Promise<SavePersonalDetailsResult>;
  updateFarmingPreferencesDraft: (patch: Partial<FarmingPreferencesDraft>) => void;
  saveFarmingPreferencesAndContinue: (params: {
    farmingMethod: FarmingMethodId;
    cultivationPatterns: CultivationPatternId[];
  }) => Promise<SavePersonalDetailsResult>;
  skipFarmingPreferencesAndContinue: () => Promise<SavePersonalDetailsResult>;
  updateWaterResourcesDraft: (patch: Partial<WaterResourcesDraft>) => void;
  saveWaterResourcesAndContinue: (params: {
    waterSources: WaterSourceId[];
    otherSourceDescription: string;
    irrigationMethods: IrrigationMethodId[];
    waterAvailability: WaterAvailabilityId;
  }) => Promise<SavePersonalDetailsResult>;
  skipWaterResourcesAndContinue: () => Promise<SavePersonalDetailsResult>;
  updateCropPreferencesDraft: (patch: Partial<CropPreferencesDraft>) => void;
  saveCropPreferencesAndContinue: (params: {
    farmingIntent: FarmingIntentId | null;
    preferredCropIds: string[];
    needsCropSuggestions: boolean;
  }) => Promise<SavePersonalDetailsResult>;
  skipCropPreferencesAndContinue: () => Promise<SavePersonalDetailsResult>;
  updateLivestockDetailsDraft: (patch: Partial<LivestockDetailsDraft>) => void;
  saveLivestockDetailsAndComplete: (params: {
    ownershipStatus: LivestockOwnershipStatus;
    selectedTypes: LivestockTypeId[];
    counts: Partial<Record<LivestockTypeId, number | null>>;
  }) => Promise<SavePersonalDetailsResult>;
  skipLivestockDetailsAndComplete: () => Promise<SavePersonalDetailsResult>;
  goToStep: (step: OnboardingStepNumber) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | undefined>(undefined);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { session, refreshProfile } = useAuth();
  const userId = session?.user?.id ?? '';

  const [draft, setDraft] = useState<OnboardingDraft | null>(null);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate draft strictly scoped to the current authenticated user
  useEffect(() => {
    let active = true;

    if (!userId) {
      setDraft(null);
      setIsHydrated(true);
      return;
    }

    setIsHydrated(false);
    loadOnboardingDraft(userId)
      .then((stored) => {
        if (!active) return;
        if (stored) {
          // Ensure auth-provided full name prefills when draft field is empty
          const merged: OnboardingDraft = {
            ...stored,
            personalDetails: {
              ...stored.personalDetails,
              fullName:
                stored.personalDetails.fullName || session?.user?.name || '',
              profilePhotoUri:
                stored.personalDetails.profilePhotoUri ||
                session?.user?.profile_img ||
                '',
            },
          };
          setDraft(merged);
        } else {
          setDraft(
            createInitialOnboardingDraft(
              userId,
              session?.user?.name || '',
              session?.user?.profile_img || ''
            )
          );
        }
      })
      .finally(() => {
        if (active) setIsHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [userId, session?.user?.name, session?.user?.profile_img]);

  const updatePersonalDetails = useCallback(
    (patch: Partial<PersonalDetailsDraft>) => {
      if (!userId) return;
      setDraft((prev) => {
        const base =
          prev && prev.userId === userId
            ? prev
            : createInitialOnboardingDraft(
                userId,
                session?.user?.name || '',
                session?.user?.profile_img || ''
              );
        const next: OnboardingDraft = {
          ...base,
          personalDetails: {
            ...base.personalDetails,
            ...patch,
          },
          draftStatus: 'local_draft',
          lastSavedAt: Date.now(),
        };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId, session?.user?.name, session?.user?.profile_img]
  );

  const savePersonalDetailsAndContinue = useCallback(
    async (values: PersonalDetailsDraft): Promise<SavePersonalDetailsResult> => {
      if (!session?.user?.id) {
        return { ok: false, errorCode: 'session_expired' };
      }

      const trimmedFullName = values.fullName.trim();
      const trimmedPreferredName = values.preferredName.trim();
      if (!trimmedFullName) {
        return { ok: false, errorCode: 'missing_fields' };
      }

      // Persist local draft immediately so user input is never lost on network failure
      const localDraft: OnboardingDraft = {
        ...(draft && draft.userId === session.user.id
          ? draft
          : createInitialOnboardingDraft(session.user.id)),
        personalDetails: {
          fullName: trimmedFullName,
          preferredName: trimmedPreferredName,
          profilePhotoUri: values.profilePhotoUri,
        },
        draftStatus: 'saving',
        lastSavedAt: Date.now(),
      };
      setDraft(localDraft);
      await saveOnboardingDraft(localDraft);

      // Save permitted profile fields to existing Express backend PUT /api/auth/user/:id
      const result = await updateUserPersonalDetails(session, {
        name: trimmedFullName,
      });

      if (!result.ok) {
        const errored: OnboardingDraft = {
          ...localDraft,
          draftStatus: 'error',
          lastSavedAt: Date.now(),
        };
        setDraft(errored);
        await saveOnboardingDraft(errored);
        return { ok: false, errorCode: result.errorCode ?? 'unknown' };
      }

      const completed = Array.from(new Set([...localDraft.completedSteps, 1 as OnboardingStepNumber])).sort(
        (a, b) => a - b
      );
      const savedDraft: OnboardingDraft = {
        ...localDraft,
        personalDetails: {
          ...localDraft.personalDetails,
          fullName: result.data?.name || trimmedFullName,
        },
        currentStep: 2,
        completedSteps: completed,
        draftStatus: 'saved',
        lastSavedAt: Date.now(),
        serverSyncedAt: Date.now(),
      };
      setDraft(savedDraft);
      await saveOnboardingDraft(savedDraft);
      refreshProfile().catch(() => {});

      return { ok: true };
    },
    [session, draft, refreshProfile]
  );

  const updateFarmingExperienceDraft = useCallback(
    (experience: FarmingExperienceId) => {
      if (!userId) return;
      setDraft((prev) => {
        const base =
          prev && prev.userId === userId
            ? prev
            : createInitialOnboardingDraft(
                userId,
                session?.user?.name || '',
                session?.user?.profile_img || ''
              );
        const next: OnboardingDraft = {
          ...base,
          farmingExperience: experience,
          draftStatus: 'local_draft',
          lastSavedAt: Date.now(),
        };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId, session?.user?.name, session?.user?.profile_img]
  );

  const saveFarmingExperienceAndContinue = useCallback(
    async (experience: FarmingExperienceId): Promise<SavePersonalDetailsResult> => {
      if (!session?.user?.id) {
        return { ok: false, errorCode: 'session_expired' };
      }
      if (!isValidFarmingExperienceId(experience)) {
        return { ok: false, errorCode: 'missing_fields' };
      }

      const localDraft: OnboardingDraft = {
        ...(draft && draft.userId === session.user.id
          ? draft
          : createInitialOnboardingDraft(
              session.user.id,
              session.user.name || '',
              session.user.profile_img || ''
            )),
        farmingExperience: experience,
        draftStatus: 'saving',
        lastSavedAt: Date.now(),
      };
      setDraft(localDraft);
      await saveOnboardingDraft(localDraft);

      const result = await updateUserFarmingExperience(session, experience);
      if (!result.ok) {
        const errored: OnboardingDraft = {
          ...localDraft,
          draftStatus: 'error',
          lastSavedAt: Date.now(),
        };
        setDraft(errored);
        await saveOnboardingDraft(errored);
        return { ok: false, errorCode: result.errorCode ?? 'unknown' };
      }

      const completed = Array.from(
        new Set([...localDraft.completedSteps, 2 as OnboardingStepNumber])
      ).sort((a, b) => a - b);
      const savedDraft: OnboardingDraft = {
        ...localDraft,
        farmingExperience: experience,
        currentStep: 3,
        completedSteps: completed,
        draftStatus: 'saved',
        lastSavedAt: Date.now(),
        serverSyncedAt: Date.now(),
      };
      setDraft(savedDraft);
      await saveOnboardingDraft(savedDraft);
      refreshProfile().catch(() => {});

      return { ok: true };
    },
    [session, draft, refreshProfile]
  );

  const updateFarmLocationDraft = useCallback(
    (patch: Partial<FarmLocationDraft>) => {
      if (!userId) return;
      setDraft((prev) => {
        const base =
          prev && prev.userId === userId
            ? prev
            : createInitialOnboardingDraft(
                userId,
                session?.user?.name || '',
                session?.user?.profile_img || ''
              );
        const currentLoc: FarmLocationDraft = base.farmLocation ?? {
          farmId: base.activeFarmId ?? null,
          farmName: '',
          selectedLocation: null,
        };
        const next: OnboardingDraft = {
          ...base,
          farmLocation: {
            ...currentLoc,
            ...patch,
          },
          draftStatus: 'local_draft',
          lastSavedAt: Date.now(),
        };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId, session?.user?.name, session?.user?.profile_img]
  );

  const saveFarmLocationAndContinue = useCallback(
    async (params: {
      farmName: string;
      selectedLocation: SelectedFarmLocation;
    }): Promise<SavePersonalDetailsResult> => {
      if (!session?.user?.id) {
        return { ok: false, errorCode: 'session_expired' };
      }

      const base =
        draft && draft.userId === session.user.id
          ? draft
          : createInitialOnboardingDraft(
              session.user.id,
              session.user.name || '',
              session.user.profile_img || ''
            );

      const trimmedName = params.farmName.trim();
      const existingFarmId = base.farmLocation?.farmId || base.activeFarmId || null;
      const idempotencyKey =
        base.farmLocation?.idempotencyKey ||
        `onb-${session.user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      let resolvedName = trimmedName;
      let isDefaultName = false;
      if (!resolvedName) {
        isDefaultName = true;
        const farmsRes = await listUserFarms(session);
        resolvedName = generateDefaultFarmName(farmsRes.ok && farmsRes.data ? farmsRes.data : []);
      }

      const localDraft: OnboardingDraft = {
        ...base,
        farmLocation: {
          farmId: existingFarmId,
          farmName: trimmedName,
          selectedLocation: params.selectedLocation,
          idempotencyKey,
        },
        draftStatus: 'saving',
        lastSavedAt: Date.now(),
      };
      setDraft(localDraft);
      await saveOnboardingDraft(localDraft);

      const saveRes = await saveFarmLocation(session, {
        existingFarmId,
        farmName: resolvedName,
        isDefaultName,
        selectedLocation: params.selectedLocation,
        idempotencyKey,
      });

      if (!saveRes.ok || !saveRes.data) {
        const errored: OnboardingDraft = {
          ...localDraft,
          draftStatus: 'error',
          lastSavedAt: Date.now(),
        };
        setDraft(errored);
        await saveOnboardingDraft(errored);
        return { ok: false, errorCode: saveRes.errorCode ?? 'unknown' };
      }

      const savedFarmId = saveRes.data.farmId;
      const completed = Array.from(
        new Set([...localDraft.completedSteps, 3 as OnboardingStepNumber])
      ).sort((a, b) => a - b);
      const skipped = (localDraft.skippedSteps ?? []).filter((s) => s !== 3);

      const savedDraft: OnboardingDraft = {
        ...localDraft,
        activeFarmId: savedFarmId,
        farmLocation: {
          farmId: savedFarmId,
          farmName: saveRes.data.isDefaultName ? '' : saveRes.data.name,
          selectedLocation: params.selectedLocation,
          idempotencyKey,
        },
        currentStep: 4,
        completedSteps: completed,
        skippedSteps: skipped,
        draftStatus: 'saved',
        lastSavedAt: Date.now(),
        serverSyncedAt: Date.now(),
      };
      setDraft(savedDraft);
      await saveOnboardingDraft(savedDraft);

      await updateUserOnboardingProgress(session, {
        completed: false,
        currentStep: 4,
        completedSteps: completed,
        skippedSteps: skipped,
        activeFarmId: savedFarmId,
      }).catch(() => {});

      refreshProfile().catch(() => {});
      return { ok: true, farmId: savedFarmId };
    },
    [session, draft, refreshProfile]
  );

  const skipFarmLocationAndContinue = useCallback(async (): Promise<SavePersonalDetailsResult> => {
    if (!session?.user?.id) {
      return { ok: false, errorCode: 'session_expired' };
    }

    const base =
      draft && draft.userId === session.user.id
        ? draft
        : createInitialOnboardingDraft(
            session.user.id,
            session.user.name || '',
            session.user.profile_img || ''
          );

    const skipped = Array.from(
      new Set([...(base.skippedSteps ?? []), 3 as OnboardingStepNumber])
    ).sort((a, b) => a - b);
    const completed = base.completedSteps.filter((s) => s !== 3);

    const nextDraft: OnboardingDraft = {
      ...base,
      currentStep: 4,
      completedSteps: completed,
      skippedSteps: skipped,
      draftStatus: 'saved',
      lastSavedAt: Date.now(),
    };
    setDraft(nextDraft);
    await saveOnboardingDraft(nextDraft);

    await updateUserOnboardingProgress(session, {
      completed: false,
      currentStep: 4,
      completedSteps: completed,
      skippedSteps: skipped,
      activeFarmId: base.activeFarmId ?? null,
    }).catch(() => {});

    return { ok: true };
  }, [session, draft]);

  const updateLandDetailsDraft = useCallback(
    (patch: Partial<LandDetailsDraft>) => {
      if (!userId) return;
      setDraft((prev) => {
        const base =
          prev && prev.userId === userId
            ? prev
            : createInitialOnboardingDraft(
                userId,
                session?.user?.name || '',
                session?.user?.profile_img || ''
              );
        const currentLand: LandDetailsDraft = base.landDetails ?? {
          farmId: base.activeFarmId ?? null,
          areaInput: '',
          areaUnit: 'acres',
          ownership: null,
        };
        const next: OnboardingDraft = {
          ...base,
          landDetails: {
            ...currentLand,
            ...patch,
          },
          draftStatus: 'local_draft',
          lastSavedAt: Date.now(),
        };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId, session?.user?.name, session?.user?.profile_img]
  );

  const saveLandDetailsAndContinue = useCallback(
    async (params: {
      areaInput: string;
      areaUnit: LandAreaUnit;
      ownership: LandOwnershipId | null;
    }): Promise<SavePersonalDetailsResult> => {
      if (!session?.user?.id) {
        return { ok: false, errorCode: 'session_expired' };
      }

      const base =
        draft && draft.userId === session.user.id
          ? draft
          : createInitialOnboardingDraft(
              session.user.id,
              session.user.name || '',
              session.user.profile_img || ''
            );

      const targetFarmId = base.activeFarmId || base.farmLocation?.farmId || null;
      const parsedArea = parseLandAreaInput(params.areaInput);
      const standardizedAcres =
        parsedArea !== null ? toStandardizedAcres(parsedArea, params.areaUnit) : null;

      const localDraft: OnboardingDraft = {
        ...base,
        landDetails: {
          farmId: targetFarmId,
          areaInput: params.areaInput,
          areaUnit: params.areaUnit,
          ownership: params.ownership,
        },
        draftStatus: 'saving',
        lastSavedAt: Date.now(),
      };
      setDraft(localDraft);
      await saveOnboardingDraft(localDraft);

      // Persist to the exact onboarding farm if one exists (never create a fake farm!)
      if (targetFarmId) {
        const res = await saveFarmLandDetails(session, targetFarmId, {
          area: parsedArea,
          areaUnit: params.areaUnit,
          standardizedAreaAcres: standardizedAcres,
          landOwnership: params.ownership,
        });

        if (!res.ok) {
          const errored: OnboardingDraft = {
            ...localDraft,
            draftStatus: 'error',
            lastSavedAt: Date.now(),
          };
          setDraft(errored);
          await saveOnboardingDraft(errored);
          return { ok: false, errorCode: res.errorCode ?? 'unknown' };
        }
      }

      const completed = Array.from(
        new Set([...localDraft.completedSteps, 4 as OnboardingStepNumber])
      ).sort((a, b) => a - b);
      const skipped = (localDraft.skippedSteps ?? []).filter((s) => s !== 4);

      const savedDraft: OnboardingDraft = {
        ...localDraft,
        currentStep: 5,
        completedSteps: completed,
        skippedSteps: skipped,
        draftStatus: 'saved',
        lastSavedAt: Date.now(),
        serverSyncedAt: Date.now(),
      };
      setDraft(savedDraft);
      await saveOnboardingDraft(savedDraft);

      await updateUserOnboardingProgress(session, {
        completed: false,
        currentStep: 5,
        completedSteps: completed,
        skippedSteps: skipped,
        activeFarmId: targetFarmId,
      }).catch(() => {});

      refreshProfile().catch(() => {});
      return { ok: true, farmId: targetFarmId ?? undefined };
    },
    [session, draft, refreshProfile]
  );

  const skipLandDetailsAndContinue = useCallback(async (): Promise<SavePersonalDetailsResult> => {
    if (!session?.user?.id) {
      return { ok: false, errorCode: 'session_expired' };
    }

    const base =
      draft && draft.userId === session.user.id
        ? draft
        : createInitialOnboardingDraft(
            session.user.id,
            session.user.name || '',
            session.user.profile_img || ''
          );

    const skipped = Array.from(
      new Set([...(base.skippedSteps ?? []), 4 as OnboardingStepNumber])
    ).sort((a, b) => a - b);
    const completed = base.completedSteps.filter((s) => s !== 4);

    const nextDraft: OnboardingDraft = {
      ...base,
      currentStep: 5,
      completedSteps: completed,
      skippedSteps: skipped,
      draftStatus: 'saved',
      lastSavedAt: Date.now(),
    };
    setDraft(nextDraft);
    await saveOnboardingDraft(nextDraft);

    await updateUserOnboardingProgress(session, {
      completed: false,
      currentStep: 5,
      completedSteps: completed,
      skippedSteps: skipped,
      activeFarmId: base.activeFarmId ?? null,
    }).catch(() => {});

    return { ok: true };
  }, [session, draft]);

  const updateFarmingPreferencesDraft = useCallback(
    (patch: Partial<FarmingPreferencesDraft>) => {
      if (!userId) return;
      setDraft((prev) => {
        const base =
          prev && prev.userId === userId
            ? prev
            : createInitialOnboardingDraft(
                userId,
                session?.user?.name || '',
                session?.user?.profile_img || ''
              );
        const currentPrefs: FarmingPreferencesDraft = base.farmingPreferences ?? {
          farmId: base.activeFarmId ?? null,
          farmingMethod: null,
          cultivationPatterns: [],
        };
        const next: OnboardingDraft = {
          ...base,
          farmingPreferences: {
            ...currentPrefs,
            ...patch,
          },
          draftStatus: 'local_draft',
          lastSavedAt: Date.now(),
        };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId, session?.user?.name, session?.user?.profile_img]
  );

  const saveFarmingPreferencesAndContinue = useCallback(
    async (params: {
      farmingMethod: FarmingMethodId;
      cultivationPatterns: CultivationPatternId[];
    }): Promise<SavePersonalDetailsResult> => {
      if (!session?.user?.id) {
        return { ok: false, errorCode: 'session_expired' };
      }

      const base =
        draft && draft.userId === session.user.id
          ? draft
          : createInitialOnboardingDraft(
              session.user.id,
              session.user.name || '',
              session.user.profile_img || ''
            );

      const targetFarmId = base.activeFarmId || base.farmLocation?.farmId || null;

      const localDraft: OnboardingDraft = {
        ...base,
        farmingPreferences: {
          farmId: targetFarmId,
          farmingMethod: params.farmingMethod,
          cultivationPatterns: params.cultivationPatterns,
        },
        draftStatus: 'saving',
        lastSavedAt: Date.now(),
      };
      setDraft(localDraft);
      await saveOnboardingDraft(localDraft);

      if (targetFarmId) {
        const res = await saveFarmPreferences(session, targetFarmId, {
          farmingMethod: params.farmingMethod,
          cultivationPatterns: params.cultivationPatterns,
        });

        if (!res.ok) {
          const errored: OnboardingDraft = {
            ...localDraft,
            draftStatus: 'error',
            lastSavedAt: Date.now(),
          };
          setDraft(errored);
          await saveOnboardingDraft(errored);
          return { ok: false, errorCode: res.errorCode ?? 'unknown' };
        }
      }

      const completed = Array.from(
        new Set([...localDraft.completedSteps, 5 as OnboardingStepNumber])
      ).sort((a, b) => a - b);
      const skipped = (localDraft.skippedSteps ?? []).filter((s) => s !== 5);

      const savedDraft: OnboardingDraft = {
        ...localDraft,
        currentStep: 6,
        completedSteps: completed,
        skippedSteps: skipped,
        draftStatus: 'saved',
        lastSavedAt: Date.now(),
        serverSyncedAt: Date.now(),
      };
      setDraft(savedDraft);
      await saveOnboardingDraft(savedDraft);

      await updateUserOnboardingProgress(session, {
        completed: false,
        currentStep: 6,
        completedSteps: completed,
        skippedSteps: skipped,
        activeFarmId: targetFarmId,
      }).catch(() => {});

      refreshProfile().catch(() => {});
      return { ok: true, farmId: targetFarmId ?? undefined };
    },
    [session, draft, refreshProfile]
  );

  const skipFarmingPreferencesAndContinue = useCallback(async (): Promise<SavePersonalDetailsResult> => {
    if (!session?.user?.id) {
      return { ok: false, errorCode: 'session_expired' };
    }

    const base =
      draft && draft.userId === session.user.id
        ? draft
        : createInitialOnboardingDraft(
            session.user.id,
            session.user.name || '',
            session.user.profile_img || ''
          );

    const skipped = Array.from(
      new Set([...(base.skippedSteps ?? []), 5 as OnboardingStepNumber])
    ).sort((a, b) => a - b);
    const completed = base.completedSteps.filter((s) => s !== 5);

    const nextDraft: OnboardingDraft = {
      ...base,
      currentStep: 6,
      completedSteps: completed,
      skippedSteps: skipped,
      draftStatus: 'saved',
      lastSavedAt: Date.now(),
    };
    setDraft(nextDraft);
    await saveOnboardingDraft(nextDraft);

    await updateUserOnboardingProgress(session, {
      completed: false,
      currentStep: 6,
      completedSteps: completed,
      skippedSteps: skipped,
      activeFarmId: base.activeFarmId ?? null,
    }).catch(() => {});

    return { ok: true };
  }, [session, draft]);

  const updateWaterResourcesDraft = useCallback(
    (patch: Partial<WaterResourcesDraft>) => {
      if (!userId) return;
      setDraft((prev) => {
        const base =
          prev && prev.userId === userId
            ? prev
            : createInitialOnboardingDraft(
                userId,
                session?.user?.name || '',
                session?.user?.profile_img || ''
              );
        const currentWr: WaterResourcesDraft = base.waterResources ?? {
          farmId: base.activeFarmId ?? null,
          waterSources: [],
          otherSourceDescription: '',
          irrigationMethods: [],
          waterAvailability: null,
        };
        const next: OnboardingDraft = {
          ...base,
          waterResources: {
            ...currentWr,
            ...patch,
          },
          draftStatus: 'local_draft',
          lastSavedAt: Date.now(),
        };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId, session?.user?.name, session?.user?.profile_img]
  );

  const saveWaterResourcesAndContinue = useCallback(
    async (params: {
      waterSources: WaterSourceId[];
      otherSourceDescription: string;
      irrigationMethods: IrrigationMethodId[];
      waterAvailability: WaterAvailabilityId;
    }): Promise<SavePersonalDetailsResult> => {
      if (!session?.user?.id) {
        return { ok: false, errorCode: 'session_expired' };
      }

      const base =
        draft && draft.userId === session.user.id
          ? draft
          : createInitialOnboardingDraft(
              session.user.id,
              session.user.name || '',
              session.user.profile_img || ''
            );

      const targetFarmId = base.activeFarmId || base.farmLocation?.farmId || null;
      const trimmedOther = params.otherSourceDescription.trim().slice(0, 140);

      const localDraft: OnboardingDraft = {
        ...base,
        waterResources: {
          farmId: targetFarmId,
          waterSources: params.waterSources,
          otherSourceDescription: trimmedOther,
          irrigationMethods: params.irrigationMethods,
          waterAvailability: params.waterAvailability,
        },
        draftStatus: 'saving',
        lastSavedAt: Date.now(),
      };
      setDraft(localDraft);
      await saveOnboardingDraft(localDraft);

      if (targetFarmId) {
        const res = await saveFarmWaterResources(session, targetFarmId, {
          waterSources: params.waterSources,
          otherSourceDescription: trimmedOther,
          irrigationMethods: params.irrigationMethods,
          waterAvailability: params.waterAvailability,
        });

        if (!res.ok) {
          const errored: OnboardingDraft = {
            ...localDraft,
            draftStatus: 'error',
            lastSavedAt: Date.now(),
          };
          setDraft(errored);
          await saveOnboardingDraft(errored);
          return { ok: false, errorCode: res.errorCode ?? 'unknown' };
        }
      }

      const completed = Array.from(
        new Set([...localDraft.completedSteps, 6 as OnboardingStepNumber])
      ).sort((a, b) => a - b);
      const skipped = (localDraft.skippedSteps ?? []).filter((s) => s !== 6);

      const savedDraft: OnboardingDraft = {
        ...localDraft,
        currentStep: 7,
        completedSteps: completed,
        skippedSteps: skipped,
        draftStatus: 'saved',
        lastSavedAt: Date.now(),
        serverSyncedAt: Date.now(),
      };
      setDraft(savedDraft);
      await saveOnboardingDraft(savedDraft);

      await updateUserOnboardingProgress(session, {
        completed: false,
        currentStep: 7,
        completedSteps: completed,
        skippedSteps: skipped,
        activeFarmId: targetFarmId,
      }).catch(() => {});

      refreshProfile().catch(() => {});
      return { ok: true, farmId: targetFarmId ?? undefined };
    },
    [session, draft, refreshProfile]
  );

  const skipWaterResourcesAndContinue = useCallback(async (): Promise<SavePersonalDetailsResult> => {
    if (!session?.user?.id) {
      return { ok: false, errorCode: 'session_expired' };
    }

    const base =
      draft && draft.userId === session.user.id
        ? draft
        : createInitialOnboardingDraft(
            session.user.id,
            session.user.name || '',
            session.user.profile_img || ''
          );

    const skipped = Array.from(
      new Set([...(base.skippedSteps ?? []), 6 as OnboardingStepNumber])
    ).sort((a, b) => a - b);
    const completed = base.completedSteps.filter((s) => s !== 6);

    const nextDraft: OnboardingDraft = {
      ...base,
      currentStep: 7,
      completedSteps: completed,
      skippedSteps: skipped,
      draftStatus: 'saved',
      lastSavedAt: Date.now(),
    };
    setDraft(nextDraft);
    await saveOnboardingDraft(nextDraft);

    await updateUserOnboardingProgress(session, {
      completed: false,
      currentStep: 7,
      completedSteps: completed,
      skippedSteps: skipped,
      activeFarmId: base.activeFarmId ?? null,
    }).catch(() => {});

    return { ok: true };
  }, [session, draft]);

  const updateCropPreferencesDraft = useCallback(
    (patch: Partial<CropPreferencesDraft>) => {
      if (!userId) return;
      setDraft((prev) => {
        const base =
          prev && prev.userId === userId
            ? prev
            : createInitialOnboardingDraft(
                userId,
                session?.user?.name || '',
                session?.user?.profile_img || ''
              );
        const currentCp: CropPreferencesDraft = base.cropPreferences ?? {
          farmId: base.activeFarmId ?? null,
          farmingIntent: null,
          preferredCropIds: [],
          needsCropSuggestions: false,
        };
        const next: OnboardingDraft = {
          ...base,
          cropPreferences: {
            ...currentCp,
            ...patch,
          },
          draftStatus: 'local_draft',
          lastSavedAt: Date.now(),
        };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId, session?.user?.name, session?.user?.profile_img]
  );

  const saveCropPreferencesAndContinue = useCallback(
    async (params: {
      farmingIntent: FarmingIntentId | null;
      preferredCropIds: string[];
      needsCropSuggestions: boolean;
    }): Promise<SavePersonalDetailsResult> => {
      if (!session?.user?.id) {
        return { ok: false, errorCode: 'session_expired' };
      }

      const base =
        draft && draft.userId === session.user.id
          ? draft
          : createInitialOnboardingDraft(
              session.user.id,
              session.user.name || '',
              session.user.profile_img || ''
            );

      const targetFarmId = base.activeFarmId || base.farmLocation?.farmId || null;
      const completed = Array.from(
        new Set([...base.completedSteps, 7 as OnboardingStepNumber])
      ).sort((a, b) => a - b);
      const skipped = (base.skippedSteps ?? []).filter((s) => s !== 7);

      const savedDraft: OnboardingDraft = {
        ...base,
        cropPreferences: {
          farmId: targetFarmId,
          farmingIntent: params.farmingIntent,
          preferredCropIds: Array.from(new Set(params.preferredCropIds)),
          needsCropSuggestions: params.needsCropSuggestions,
        },
        currentStep: 8,
        completedSteps: completed,
        skippedSteps: skipped,
        draftStatus: 'saved',
        lastSavedAt: Date.now(),
      };
      setDraft(savedDraft);
      await saveOnboardingDraft(savedDraft);

      if (targetFarmId) {
        const res = await updateFarmPartial(session, targetFarmId, {
          cropPreferences: {
            farmingIntent: params.farmingIntent,
            preferredCropIds: Array.from(new Set(params.preferredCropIds)),
            needsCropSuggestions: params.needsCropSuggestions,
          },
        }).catch(() => ({ ok: false as const }));
        if (res.ok) {
          await invalidateFarmPassportCache(session.user.id, targetFarmId);
        }
      }

      await updateUserOnboardingProgress(session, {
        completed: false,
        currentStep: 8,
        completedSteps: completed,
        skippedSteps: skipped,
        activeFarmId: targetFarmId,
      }).catch(() => {});

      refreshProfile().catch(() => {});
      return { ok: true, farmId: targetFarmId ?? undefined };
    },
    [session, draft, refreshProfile]
  );

  const skipCropPreferencesAndContinue = useCallback(async (): Promise<SavePersonalDetailsResult> => {
    if (!session?.user?.id) {
      return { ok: false, errorCode: 'session_expired' };
    }

    const base =
      draft && draft.userId === session.user.id
        ? draft
        : createInitialOnboardingDraft(
            session.user.id,
            session.user.name || '',
            session.user.profile_img || ''
          );

    const skipped = Array.from(
      new Set([...(base.skippedSteps ?? []), 7 as OnboardingStepNumber])
    ).sort((a, b) => a - b);
    const completed = base.completedSteps.filter((s) => s !== 7);

    const nextDraft: OnboardingDraft = {
      ...base,
      currentStep: 8,
      completedSteps: completed,
      skippedSteps: skipped,
      draftStatus: 'saved',
      lastSavedAt: Date.now(),
    };
    setDraft(nextDraft);
    await saveOnboardingDraft(nextDraft);

    await updateUserOnboardingProgress(session, {
      completed: false,
      currentStep: 8,
      completedSteps: completed,
      skippedSteps: skipped,
      activeFarmId: base.activeFarmId ?? null,
    }).catch(() => {});

    return { ok: true };
  }, [session, draft]);

  const updateLivestockDetailsDraft = useCallback(
    (patch: Partial<LivestockDetailsDraft>) => {
      if (!userId) return;
      setDraft((prev) => {
        const base =
          prev && prev.userId === userId
            ? prev
            : createInitialOnboardingDraft(
                userId,
                session?.user?.name || '',
                session?.user?.profile_img || ''
              );
        const current = base.livestockDetails ?? {
          farmId: base.activeFarmId || base.farmLocation?.farmId || null,
          ownershipStatus: null,
          selectedTypes: [],
          counts: {},
        };
        const next: OnboardingDraft = {
          ...base,
          livestockDetails: {
            ...current,
            ...patch,
          },
          lastSavedAt: Date.now(),
        };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId, session?.user?.name, session?.user?.profile_img]
  );

  const saveLivestockDetailsAndComplete = useCallback(
    async (params: {
      ownershipStatus: LivestockOwnershipStatus;
      selectedTypes: LivestockTypeId[];
      counts: Partial<Record<LivestockTypeId, number | null>>;
    }): Promise<SavePersonalDetailsResult> => {
      if (!session?.user?.id) {
        return { ok: false, errorCode: 'session_expired' };
      }

      const base =
        draft && draft.userId === session.user.id
          ? draft
          : createInitialOnboardingDraft(
              session.user.id,
              session.user.name || '',
              session.user.profile_img || ''
            );

      const targetFarmId = base.activeFarmId || base.farmLocation?.farmId || null;
      const completed = Array.from(
        new Set([...base.completedSteps, 8 as OnboardingStepNumber])
      ).sort((a, b) => a - b);
      const skipped = (base.skippedSteps ?? []).filter((s) => s !== 8);

      const cleanTypes: LivestockTypeId[] =
        params.ownershipStatus === 'no_livestock'
          ? []
          : Array.from(new Set(params.selectedTypes));

      const cleanCounts: Partial<Record<LivestockTypeId, number | null>> = {};
      if (params.ownershipStatus === 'currently_raising') {
        for (const tId of cleanTypes) {
          const val = params.counts[tId];
          if (typeof val === 'number' && Number.isInteger(val) && val >= 0) {
            cleanCounts[tId] = val;
          }
        }
      }

      const savedDraft: OnboardingDraft = {
        ...base,
        livestockDetails: {
          farmId: targetFarmId,
          ownershipStatus: params.ownershipStatus,
          selectedTypes: cleanTypes,
          counts: cleanCounts,
        },
        currentStep: 8,
        completedSteps: completed,
        skippedSteps: skipped,
        draftStatus: 'saved',
        lastSavedAt: Date.now(),
      };
      setDraft(savedDraft);
      await saveOnboardingDraft(savedDraft);

      if (targetFarmId) {
        const res = await updateFarmPartial(session, targetFarmId, {
          livestockDetails: {
            ownershipStatus: params.ownershipStatus,
            selectedTypes: cleanTypes,
            counts: cleanCounts,
          },
        }).catch(() => ({ ok: false as const }));
        if (res.ok) {
          await invalidateFarmPassportCache(session.user.id, targetFarmId);
        }
      }

      const syncRes = await updateUserOnboardingProgress(session, {
        completed: true,
        currentStep: 8,
        completedSteps: completed,
        skippedSteps: skipped,
        activeFarmId: targetFarmId,
      }).catch(() => ({ ok: false as const, errorCode: 'server_error' as const }));

      if (!syncRes.ok) {
        return { ok: false, errorCode: syncRes.errorCode ?? 'server_error' };
      }

      const syncedDraft: OnboardingDraft = {
        ...savedDraft,
        serverSyncedAt: Date.now(),
      };
      setDraft(syncedDraft);
      await saveOnboardingDraft(syncedDraft);
      await refreshProfile().catch(() => {});
      return { ok: true, farmId: targetFarmId ?? undefined };
    },
    [session, draft, refreshProfile]
  );

  const skipLivestockDetailsAndComplete = useCallback(async (): Promise<SavePersonalDetailsResult> => {
    if (!session?.user?.id) {
      return { ok: false, errorCode: 'session_expired' };
    }

    const base =
      draft && draft.userId === session.user.id
        ? draft
        : createInitialOnboardingDraft(
            session.user.id,
            session.user.name || '',
            session.user.profile_img || ''
          );

    const targetFarmId = base.activeFarmId || base.farmLocation?.farmId || null;
    const skipped = Array.from(
      new Set([...(base.skippedSteps ?? []), 8 as OnboardingStepNumber])
    ).sort((a, b) => a - b);
    const completed = base.completedSteps.filter((s) => s !== 8);

    const nextDraft: OnboardingDraft = {
      ...base,
      currentStep: 8,
      completedSteps: completed,
      skippedSteps: skipped,
      draftStatus: 'saved',
      lastSavedAt: Date.now(),
    };
    setDraft(nextDraft);
    await saveOnboardingDraft(nextDraft);

    const syncRes = await updateUserOnboardingProgress(session, {
      completed: true,
      currentStep: 8,
      completedSteps: completed,
      skippedSteps: skipped,
      activeFarmId: targetFarmId,
    }).catch(() => ({ ok: false as const, errorCode: 'server_error' as const }));

    if (!syncRes.ok) {
      return { ok: false, errorCode: syncRes.errorCode ?? 'server_error' };
    }

    const syncedDraft: OnboardingDraft = {
      ...nextDraft,
      serverSyncedAt: Date.now(),
    };
    setDraft(syncedDraft);
    await saveOnboardingDraft(syncedDraft);
    await refreshProfile().catch(() => {});
    return { ok: true };
  }, [session, draft, refreshProfile]);

  const goToStep = useCallback(
    (step: OnboardingStepNumber) => {
      if (!userId) return;
      setDraft((prev) => {
        if (!prev || prev.userId !== userId) return prev;
        const next = { ...prev, currentStep: step, lastSavedAt: Date.now() };
        saveOnboardingDraft(next).catch(() => {});
        return next;
      });
    },
    [userId]
  );

  const value = useMemo<OnboardingContextValue>(
    () => ({
      draft,
      isHydrated,
      currentStep: draft?.currentStep ?? 1,
      completedSteps: draft?.completedSteps ?? [],
      skippedSteps: draft?.skippedSteps ?? [],
      activeFarmId: draft?.activeFarmId ?? null,
      updatePersonalDetails,
      savePersonalDetailsAndContinue,
      updateFarmingExperienceDraft,
      saveFarmingExperienceAndContinue,
      updateFarmLocationDraft,
      saveFarmLocationAndContinue,
      skipFarmLocationAndContinue,
      updateLandDetailsDraft,
      saveLandDetailsAndContinue,
      skipLandDetailsAndContinue,
      updateFarmingPreferencesDraft,
      saveFarmingPreferencesAndContinue,
      skipFarmingPreferencesAndContinue,
      updateWaterResourcesDraft,
      saveWaterResourcesAndContinue,
      skipWaterResourcesAndContinue,
      updateCropPreferencesDraft,
      saveCropPreferencesAndContinue,
      skipCropPreferencesAndContinue,
      updateLivestockDetailsDraft,
      saveLivestockDetailsAndComplete,
      skipLivestockDetailsAndComplete,
      goToStep,
    }),
    [
      draft,
      isHydrated,
      updatePersonalDetails,
      savePersonalDetailsAndContinue,
      updateFarmingExperienceDraft,
      saveFarmingExperienceAndContinue,
      updateFarmLocationDraft,
      saveFarmLocationAndContinue,
      skipFarmLocationAndContinue,
      updateLandDetailsDraft,
      saveLandDetailsAndContinue,
      skipLandDetailsAndContinue,
      updateFarmingPreferencesDraft,
      saveFarmingPreferencesAndContinue,
      skipFarmingPreferencesAndContinue,
      updateWaterResourcesDraft,
      saveWaterResourcesAndContinue,
      skipWaterResourcesAndContinue,
      updateCropPreferencesDraft,
      saveCropPreferencesAndContinue,
      skipCropPreferencesAndContinue,
      updateLivestockDetailsDraft,
      saveLivestockDetailsAndComplete,
      skipLivestockDetailsAndComplete,
      goToStep,
    ]
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return ctx;
}
