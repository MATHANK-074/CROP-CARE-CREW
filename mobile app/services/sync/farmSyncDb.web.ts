import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FarmRecord } from '../../types/location';
import type { PhysicalPlotRecord } from '../../types/plot';
import type { FarmOutboxEntry } from './farmSyncDb.native';

const RECORDS_PREFIX = '@krishiguard/farm_records_v1:';
const PLOTS_PREFIX = '@krishiguard/plot_records_v1:';
const OUTBOX_PREFIX = '@krishiguard/farm_outbox_v1:';

export async function getLocalFarms(userId: string): Promise<FarmRecord[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${RECORDS_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as FarmRecord[]) : [];
  } catch {
    return [];
  }
}

export async function replaceSyncedLocalFarms(
  userId: string,
  serverFarms: FarmRecord[]
): Promise<void> {
  if (!userId) return;
  try {
    const existing = await getLocalFarms(userId);
    const pendingTemp = existing.filter((f) => f.farmId.startsWith('temp-'));
    await AsyncStorage.setItem(
      `${RECORDS_PREFIX}${userId}`,
      JSON.stringify([...pendingTemp, ...serverFarms])
    );
  } catch {
    // Non-fatal
  }
}

export async function listUserOutboxEntries(userId: string): Promise<FarmOutboxEntry[]> {
  if (!userId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${OUTBOX_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as FarmOutboxEntry[]) : [];
  } catch {
    return [];
  }
}

export async function saveLocalFarmAndEnqueueOp(params: {
  userId: string;
  farm?: FarmRecord | null;
  isPending?: boolean;
  entry: FarmOutboxEntry;
}): Promise<void> {
  if (params.farm) {
    const existing = await getLocalFarms(params.userId);
    const filtered = existing.filter((f) => f.farmId !== params.farm!.farmId);
    await AsyncStorage.setItem(
      `${RECORDS_PREFIX}${params.userId}`,
      JSON.stringify([params.farm, ...filtered])
    );
  }
  const outbox = await listUserOutboxEntries(params.userId);
  await AsyncStorage.setItem(
    `${OUTBOX_PREFIX}${params.userId}`,
    JSON.stringify([...outbox, params.entry])
  );
}

export async function updateOutboxEntry(entry: FarmOutboxEntry): Promise<void> {
  const outbox = await listUserOutboxEntries(entry.userId);
  const next = outbox.map((item) => (item.opId === entry.opId ? entry : item));
  await AsyncStorage.setItem(`${OUTBOX_PREFIX}${entry.userId}`, JSON.stringify(next));
}

export async function removeOutboxEntry(userId: string, opId: string): Promise<void> {
  const outbox = await listUserOutboxEntries(userId);
  const next = outbox.filter((item) => item.opId !== opId);
  await AsyncStorage.setItem(`${OUTBOX_PREFIX}${userId}`, JSON.stringify(next));
}

export async function reconcileTempFarmIdInDb(params: {
  userId: string;
  tempFarmId: string;
  serverFarm: FarmRecord;
}): Promise<void> {
  const existing = await getLocalFarms(params.userId);
  const nextFarms = [
    params.serverFarm,
    ...existing.filter(
      (f) => f.farmId !== params.tempFarmId && f.farmId !== params.serverFarm.farmId
    ),
  ];
  await AsyncStorage.setItem(
    `${RECORDS_PREFIX}${params.userId}`,
    JSON.stringify(nextFarms)
  );

  const outbox = await listUserOutboxEntries(params.userId);
  const nextOutbox = outbox.map((item) => ({
    ...item,
    farmId: item.farmId === params.tempFarmId ? params.serverFarm.farmId : item.farmId,
    dependsOnFarmId:
      item.dependsOnFarmId === params.tempFarmId
        ? params.serverFarm.farmId
        : item.dependsOnFarmId,
  }));
  await AsyncStorage.setItem(
    `${OUTBOX_PREFIX}${params.userId}`,
    JSON.stringify(nextOutbox)
  );
}

export async function getLocalPlots(
  userId: string,
  farmId: string
): Promise<PhysicalPlotRecord[]> {
  if (!userId || !farmId) return [];
  try {
    const raw = await AsyncStorage.getItem(`${PLOTS_PREFIX}${userId}:${farmId}`);
    return raw ? (JSON.parse(raw) as PhysicalPlotRecord[]) : [];
  } catch {
    return [];
  }
}

export async function replaceSyncedLocalPlots(
  userId: string,
  farmId: string,
  serverPlots: PhysicalPlotRecord[]
): Promise<void> {
  if (!userId || !farmId) return;
  try {
    const existing = await getLocalPlots(userId, farmId);
    const pendingTemp = existing.filter((p) => p.plotId.startsWith('temp-'));
    await AsyncStorage.setItem(
      `${PLOTS_PREFIX}${userId}:${farmId}`,
      JSON.stringify([...pendingTemp, ...serverPlots])
    );
  } catch {
    // Non-fatal
  }
}

export async function saveLocalPlotAndEnqueueOp(params: {
  userId: string;
  plot?: PhysicalPlotRecord | null;
  isPending?: boolean;
  entry: FarmOutboxEntry;
}): Promise<void> {
  if (params.plot) {
    const existing = await getLocalPlots(params.userId, params.plot.farmId);
    const filtered = existing.filter((p) => p.plotId !== params.plot!.plotId);
    await AsyncStorage.setItem(
      `${PLOTS_PREFIX}${params.userId}:${params.plot.farmId}`,
      JSON.stringify([params.plot, ...filtered])
    );
  }
  const outbox = await listUserOutboxEntries(params.userId);
  await AsyncStorage.setItem(
    `${OUTBOX_PREFIX}${params.userId}`,
    JSON.stringify([...outbox, params.entry])
  );
}

export async function reconcileTempPlotIdInDb(params: {
  userId: string;
  farmId: string;
  tempPlotId: string;
  serverPlot: PhysicalPlotRecord;
}): Promise<void> {
  const existing = await getLocalPlots(params.userId, params.farmId);
  const nextPlots = [
    params.serverPlot,
    ...existing.filter(
      (p) => p.plotId !== params.tempPlotId && p.plotId !== params.serverPlot.plotId
    ),
  ];
  await AsyncStorage.setItem(
    `${PLOTS_PREFIX}${params.userId}:${params.farmId}`,
    JSON.stringify(nextPlots)
  );
}
