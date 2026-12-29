import * as SQLite from 'expo-sqlite';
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

let dbInstance: SQLite.SQLiteDatabase | null = null;

function getDb(): SQLite.SQLiteDatabase {
  if (dbInstance) return dbInstance;
  const db = SQLite.openDatabaseSync('krishiguard_cache.db');
  db.execSync(`
    CREATE TABLE IF NOT EXISTS farm_records (
      userId TEXT NOT NULL,
      farmId TEXT NOT NULL,
      payload TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      isPending INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (userId, farmId)
    );
    CREATE TABLE IF NOT EXISTS plot_records (
      userId TEXT NOT NULL,
      farmId TEXT NOT NULL,
      plotId TEXT NOT NULL,
      payload TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      isPending INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (userId, plotId)
    );
    CREATE INDEX IF NOT EXISTS idx_plot_records_farm ON plot_records (userId, farmId);
    CREATE TABLE IF NOT EXISTS farm_outbox (
      opId TEXT PRIMARY KEY NOT NULL,
      userId TEXT NOT NULL,
      farmId TEXT NOT NULL,
      opType TEXT NOT NULL,
      payload TEXT NOT NULL,
      idempotencyKey TEXT NOT NULL,
      expectedUpdatedAt TEXT,
      dependsOnFarmId TEXT,
      createdAt TEXT NOT NULL,
      retryCount INTEGER NOT NULL DEFAULT 0,
      nextRetryAt TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      lastError TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_farm_outbox_user_status ON farm_outbox (userId, status, createdAt);
  `);
  dbInstance = db;
  return db;
}

export async function getLocalFarms(userId: string): Promise<FarmRecord[]> {
  if (!userId) return [];
  const db = getDb();
  const rows = db.getAllSync<{ payload: string }>(
    'SELECT payload FROM farm_records WHERE userId = ? ORDER BY updatedAt DESC;',
    [userId]
  );
  const out: FarmRecord[] = [];
  for (const r of rows) {
    try {
      out.push(JSON.parse(r.payload) as FarmRecord);
    } catch {
      // Skip malformed row
    }
  }
  return out;
}

export async function replaceSyncedLocalFarms(
  userId: string,
  serverFarms: FarmRecord[]
): Promise<void> {
  if (!userId) return;
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM farm_records WHERE userId = ? AND isPending = 0;', [userId]);
    for (const farm of serverFarms) {
      db.runSync(
        'INSERT OR REPLACE INTO farm_records (userId, farmId, payload, updatedAt, isPending) VALUES (?, ?, ?, ?, 0);',
        [userId, farm.farmId, JSON.stringify(farm), farm.updatedAt || new Date().toISOString()]
      );
    }
  });
}

export async function saveLocalFarmAndEnqueueOp(params: {
  userId: string;
  farm?: FarmRecord | null;
  isPending?: boolean;
  entry: FarmOutboxEntry;
}): Promise<void> {
  const db = getDb();
  db.withTransactionSync(() => {
    if (params.farm) {
      db.runSync(
        'INSERT OR REPLACE INTO farm_records (userId, farmId, payload, updatedAt, isPending) VALUES (?, ?, ?, ?, ?);',
        [
          params.userId,
          params.farm.farmId,
          JSON.stringify(params.farm),
          params.farm.updatedAt || new Date().toISOString(),
          params.isPending ? 1 : 0,
        ]
      );
    }
    db.runSync(
      `INSERT INTO farm_outbox (opId, userId, farmId, opType, payload, idempotencyKey, expectedUpdatedAt, dependsOnFarmId, createdAt, retryCount, nextRetryAt, status, lastError)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        params.entry.opId,
        params.entry.userId,
        params.entry.farmId,
        params.entry.opType,
        params.entry.payload,
        params.entry.idempotencyKey,
        params.entry.expectedUpdatedAt ?? null,
        params.entry.dependsOnFarmId ?? null,
        params.entry.createdAt,
        params.entry.retryCount,
        params.entry.nextRetryAt ?? null,
        params.entry.status,
        params.entry.lastError ?? null,
      ]
    );
  });
}

export async function listUserOutboxEntries(userId: string): Promise<FarmOutboxEntry[]> {
  if (!userId) return [];
  const db = getDb();
  return db.getAllSync<FarmOutboxEntry>(
    'SELECT * FROM farm_outbox WHERE userId = ? ORDER BY createdAt ASC;',
    [userId]
  );
}

export async function updateOutboxEntry(entry: FarmOutboxEntry): Promise<void> {
  const db = getDb();
  db.runSync(
    'UPDATE farm_outbox SET retryCount = ?, nextRetryAt = ?, status = ?, lastError = ? WHERE opId = ? AND userId = ?;',
    [
      entry.retryCount,
      entry.nextRetryAt ?? null,
      entry.status,
      entry.lastError ?? null,
      entry.opId,
      entry.userId,
    ]
  );
}

export async function removeOutboxEntry(userId: string, opId: string): Promise<void> {
  const db = getDb();
  db.runSync('DELETE FROM farm_outbox WHERE opId = ? AND userId = ?;', [opId, userId]);
}

export async function reconcileTempFarmIdInDb(params: {
  userId: string;
  tempFarmId: string;
  serverFarm: FarmRecord;
}): Promise<void> {
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM farm_records WHERE userId = ? AND farmId = ?;', [
      params.userId,
      params.tempFarmId,
    ]);
    db.runSync(
      'INSERT OR REPLACE INTO farm_records (userId, farmId, payload, updatedAt, isPending) VALUES (?, ?, ?, ?, 0);',
      [
        params.userId,
        params.serverFarm.farmId,
        JSON.stringify(params.serverFarm),
        params.serverFarm.updatedAt || new Date().toISOString(),
      ]
    );
    db.runSync(
      'UPDATE farm_outbox SET farmId = ? WHERE userId = ? AND farmId = ?;',
      [params.serverFarm.farmId, params.userId, params.tempFarmId]
    );
    db.runSync(
      'UPDATE farm_outbox SET dependsOnFarmId = ? WHERE userId = ? AND dependsOnFarmId = ?;',
      [params.serverFarm.farmId, params.userId, params.tempFarmId]
    );
  });
}

export async function getLocalPlots(
  userId: string,
  farmId: string
): Promise<PhysicalPlotRecord[]> {
  if (!userId || !farmId) return [];
  const db = getDb();
  const rows = db.getAllSync<{ payload: string }>(
    'SELECT payload FROM plot_records WHERE userId = ? AND farmId = ? ORDER BY updatedAt DESC;',
    [userId, farmId]
  );
  const out: PhysicalPlotRecord[] = [];
  for (const r of rows) {
    try {
      out.push(JSON.parse(r.payload) as PhysicalPlotRecord);
    } catch {
      // Skip malformed row
    }
  }
  return out;
}

export async function replaceSyncedLocalPlots(
  userId: string,
  farmId: string,
  serverPlots: PhysicalPlotRecord[]
): Promise<void> {
  if (!userId || !farmId) return;
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync(
      'DELETE FROM plot_records WHERE userId = ? AND farmId = ? AND isPending = 0;',
      [userId, farmId]
    );
    for (const plot of serverPlots) {
      db.runSync(
        'INSERT OR REPLACE INTO plot_records (userId, farmId, plotId, payload, updatedAt, isPending) VALUES (?, ?, ?, ?, ?, 0);',
        [
          userId,
          farmId,
          plot.plotId,
          JSON.stringify(plot),
          plot.updatedAt || new Date().toISOString(),
        ]
      );
    }
  });
}

export async function saveLocalPlotAndEnqueueOp(params: {
  userId: string;
  plot?: PhysicalPlotRecord | null;
  isPending?: boolean;
  entry: FarmOutboxEntry;
}): Promise<void> {
  const db = getDb();
  db.withTransactionSync(() => {
    if (params.plot) {
      db.runSync(
        'INSERT OR REPLACE INTO plot_records (userId, farmId, plotId, payload, updatedAt, isPending) VALUES (?, ?, ?, ?, ?, ?);',
        [
          params.userId,
          params.plot.farmId,
          params.plot.plotId,
          JSON.stringify(params.plot),
          params.plot.updatedAt || new Date().toISOString(),
          params.isPending ? 1 : 0,
        ]
      );
    }
    db.runSync(
      `INSERT INTO farm_outbox (opId, userId, farmId, opType, payload, idempotencyKey, expectedUpdatedAt, dependsOnFarmId, createdAt, retryCount, nextRetryAt, status, lastError)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        params.entry.opId,
        params.entry.userId,
        params.entry.farmId,
        params.entry.opType,
        params.entry.payload,
        params.entry.idempotencyKey,
        params.entry.expectedUpdatedAt ?? null,
        params.entry.dependsOnFarmId ?? null,
        params.entry.createdAt,
        params.entry.retryCount,
        params.entry.nextRetryAt ?? null,
        params.entry.status,
        params.entry.lastError ?? null,
      ]
    );
  });
}

export async function reconcileTempPlotIdInDb(params: {
  userId: string;
  farmId: string;
  tempPlotId: string;
  serverPlot: PhysicalPlotRecord;
}): Promise<void> {
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM plot_records WHERE userId = ? AND plotId = ?;', [
      params.userId,
      params.tempPlotId,
    ]);
    db.runSync(
      'INSERT OR REPLACE INTO plot_records (userId, farmId, plotId, payload, updatedAt, isPending) VALUES (?, ?, ?, ?, ?, 0);',
      [
        params.userId,
        params.farmId,
        params.serverPlot.plotId,
        JSON.stringify(params.serverPlot),
        params.serverPlot.updatedAt || new Date().toISOString(),
      ]
    );
  });
}
