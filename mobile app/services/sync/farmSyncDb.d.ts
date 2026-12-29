import type { FarmRecord } from '../../types/location';
import type { PhysicalPlotRecord } from '../../types/plot';

export type FarmOutboxOpType =
  | 'create_farm'
  | 'update_farm'
  | 'set_default_farm'
  | 'archive_farm'
  | 'restore_farm'
  | 'upload_cover_photo'
  | 'remove_cover_photo'
  | 'create_plot'
  | 'update_plot'
  | 'archive_plot'
  | 'restore_plot'
  | 'module_request';

export type OutboxItemStatus = 'pending' | 'failed' | 'conflict';

export interface FarmOutboxEntry {
  opId: string;
  userId: string;
  farmId: string;
  opType: FarmOutboxOpType;
  payload: string;
  idempotencyKey: string;
  expectedUpdatedAt?: string | null;
  dependsOnFarmId?: string | null;
  createdAt: string;
  retryCount: number;
  nextRetryAt?: string | null;
  status: OutboxItemStatus;
  lastError?: string | null;
}

export function getLocalFarms(userId: string): Promise<FarmRecord[]>;
export function replaceSyncedLocalFarms(
  userId: string,
  serverFarms: FarmRecord[]
): Promise<void>;
export function saveLocalFarmAndEnqueueOp(params: {
  userId: string;
  farm?: FarmRecord | null;
  isPending?: boolean;
  entry: FarmOutboxEntry;
}): Promise<void>;
export function listUserOutboxEntries(userId: string): Promise<FarmOutboxEntry[]>;
export function updateOutboxEntry(entry: FarmOutboxEntry): Promise<void>;
export function removeOutboxEntry(userId: string, opId: string): Promise<void>;
export function reconcileTempFarmIdInDb(params: {
  userId: string;
  tempFarmId: string;
  serverFarm: FarmRecord;
}): Promise<void>;
export function getLocalPlots(
  userId: string,
  farmId: string
): Promise<PhysicalPlotRecord[]>;
export function replaceSyncedLocalPlots(
  userId: string,
  farmId: string,
  serverPlots: PhysicalPlotRecord[]
): Promise<void>;
export function saveLocalPlotAndEnqueueOp(params: {
  userId: string;
  plot?: PhysicalPlotRecord | null;
  isPending?: boolean;
  entry: FarmOutboxEntry;
}): Promise<void>;
export function reconcileTempPlotIdInDb(params: {
  userId: string;
  farmId: string;
  tempPlotId: string;
  serverPlot: PhysicalPlotRecord;
}): Promise<void>;
