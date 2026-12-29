import { apiRequest } from './api/client';
import { checkIsOnline } from './sync/syncService';
import { saveAdvisoryItem } from './toolsStorageService';

export type TreatmentAdvisoryType =
  | 'DISEASE_RECOVERY'
  | 'CHEMICAL_FERTILIZER'
  | 'ORGANIC_FERTILIZER'
  | 'CROP_PROTECTION';

export interface TreatmentAdvisoryResponse {
  knowledgeVersion: string;
  advisoryType: TreatmentAdvisoryType;
  cropId: string | null;
  verificationStatus: string;
  planAvailable?: boolean;
  recommendations: Record<string, unknown>;
  reasoning: string[];
  evidenceSources: string[];
  missingInformation: string[];
  safetyLimitations: string[];
  suggestedFollowUpTasks: Array<{ title: string; category: string }>;
}

export async function fetchTreatmentAdvisory(params: {
  token: string | null;
  advisoryType: TreatmentAdvisoryType;
  farmId?: string | null;
  cropId?: string | null;
  diseaseId?: string | null;
  pestId?: string | null;
  confidence?: number | null;
}): Promise<{
  ok: boolean;
  advisory?: TreatmentAdvisoryResponse;
  offlineFallback?: boolean;
  message?: string;
}> {
  const online = await checkIsOnline().catch(() => false);
  if (!online || !params.token) {
    return {
      ok: false,
      offlineFallback: true,
      message: 'Offline mode: showing locally bundled verified agricultural directory.',
    };
  }

  const res = await apiRequest<{
    success: boolean;
    advisory?: TreatmentAdvisoryResponse;
    message?: string;
  }>('/api/tools/treatment-recovery/advisory', {
    method: 'POST',
    token: params.token,
    body: {
      advisoryType: params.advisoryType,
      farmId: params.farmId || undefined,
      cropId: params.cropId || undefined,
      diseaseId: params.diseaseId || undefined,
      pestId: params.pestId || undefined,
      confidence: params.confidence ?? undefined,
    },
  });

  if (!res.ok || !res.data?.success || !res.data.advisory) {
    return {
      ok: false,
      message: res.data?.message || res.message || 'Unable to load treatment advisory.',
    };
  }

  return { ok: true, advisory: res.data.advisory };
}

export async function createConfirmedFollowUpTask(params: {
  token: string | null;
  farmId: string;
  cropName?: string;
  title: string;
  confirmed: boolean;
}) {
  if (!params.token || !params.confirmed) {
    return { ok: false, message: 'Confirmation and authentication required.' };
  }
  return apiRequest<{ success: boolean; deduplicated?: boolean; message?: string }>(
    '/api/tools/treatment-recovery/follow-up-task',
    {
      method: 'POST',
      token: params.token,
      body: {
        farmId: params.farmId,
        cropName: params.cropName || '',
        title: params.title,
        confirmed: true,
      },
    }
  );
}

export { saveAdvisoryItem };
