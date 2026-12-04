import { Platform } from 'react-native';
import { Budget, OutboxItem, PaymentMethod, SavingsGoal, Tier, Transaction, TransactionType } from '../types/ledger';

export interface LocalSettings {
  safetyBuffer: number;
  teenDailyCap: number;
  offlineEnabled: boolean;
  duplicateGuardEnabled: boolean;
}

type SqlParam = string | number | null;

interface SqliteDatabase {
  execSync: (sql: string) => void;
  runSync: (sql: string, params?: SqlParam[]) => void;
  getFirstSync: <T>(sql: string, params?: SqlParam[]) => T | null;
  getAllSync: <T>(sql: string, params?: SqlParam[]) => T[];
}

type SqlRow = Record<string, unknown>;

const logDbError = (op: string, err: unknown): void => {
  if (process.env.NODE_ENV !== 'test') {
    console.warn(`[sqliteOutbox] ${op} failed:`, err);
  }
};

// Dynamically load expo-sqlite only on native iOS/Android so web preview stays safe
let dbInstance: SqliteDatabase | null = null;

const getDb = (): SqliteDatabase | null => {
  if (Platform.OS === 'web') return null;
  if (dbInstance) return dbInstance;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const SQLite = require('expo-sqlite') as {
      openDatabaseSync?: (name: string) => SqliteDatabase;
    };
    if (typeof SQLite.openDatabaseSync === 'function') {
      dbInstance = SQLite.openDatabaseSync('ledgerpulse_local.db');
      return dbInstance;
    }
  } catch (err: unknown) {
    logDbError('openDatabaseSync', err);
    return null;
  }
  return null;
};

export const initLocalDb = (
  seedTransactions: Transaction[],
  seedOutbox: OutboxItem[],
  defaultSettings: LocalSettings
): void => {
  const db = getDb();
  if (!db) return;

  db.execSync(`
    CREATE TABLE IF NOT EXISTS local_transactions (
      id TEXT PRIMARY KEY NOT NULL,
      uuid TEXT UNIQUE NOT NULL,
      tier TEXT NOT NULL,
      type TEXT NOT NULL,
      merchant TEXT NOT NULL,
      category TEXT NOT NULL,
      mlConfidence INTEGER NOT NULL,
      amount REAL NOT NULL,
      paymentMethod TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS outbox_queue (
      id TEXT PRIMARY KEY NOT NULL,
      uuid TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      tier TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      paymentMethod TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_budgets (
      id TEXT PRIMARY KEY NOT NULL,
      tier TEXT NOT NULL,
      category TEXT NOT NULL,
      monthlyLimit REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS local_savings_goals (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      tier TEXT NOT NULL,
      targetAmount REAL NOT NULL,
      savedAmount REAL NOT NULL
    );
  `);

  const txCountRow = db.getFirstSync('SELECT COUNT(*) as cnt FROM local_transactions') as {
    cnt: number;
  } | null;
  if (!txCountRow || txCountRow.cnt === 0) {
    for (const tx of seedTransactions) {
      db.runSync(
        `INSERT OR IGNORE INTO local_transactions
         (id, uuid, tier, type, merchant, category, mlConfidence, amount, paymentMethod, timestamp, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.uuid,
          tx.tier,
          tx.type,
          tx.merchant,
          tx.category,
          tx.mlConfidence,
          tx.amount,
          tx.paymentMethod,
          tx.timestamp,
          tx.status,
        ]
      );
    }
  }

  const outboxCountRow = db.getFirstSync('SELECT COUNT(*) as cnt FROM outbox_queue') as {
    cnt: number;
  } | null;
  if (!outboxCountRow || outboxCountRow.cnt === 0) {
    for (const item of seedOutbox) {
      db.runSync(
        `INSERT OR IGNORE INTO outbox_queue
         (id, uuid, title, tier, type, amount, paymentMethod, createdAt, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          item.uuid,
          item.title,
          item.tier,
          item.type,
          item.amount,
          item.paymentMethod,
          item.createdAt,
          item.status,
        ]
      );
    }
  }

  const settingsCountRow = db.getFirstSync('SELECT COUNT(*) as cnt FROM app_settings') as {
    cnt: number;
  } | null;
  if (!settingsCountRow || settingsCountRow.cnt === 0) {
    saveLocalSettings(defaultSettings);
  }
};

export const loadLocalTransactions = (): Transaction[] | null => {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = db.getAllSync<SqlRow>(
      'SELECT * FROM local_transactions ORDER BY rowid DESC'
    );
    return rows.map((r) => ({
      id: String(r.id),
      uuid: String(r.uuid),
      tier: r.tier as Tier,
      type: r.type as TransactionType,
      merchant: String(r.merchant),
      category: String(r.category),
      mlConfidence: Number(r.mlConfidence),
      amount: Number(r.amount),
      paymentMethod: r.paymentMethod as PaymentMethod,
      timestamp: String(r.timestamp),
      status: r.status as 'synced' | 'queued' | 'blocked',
    }));
  } catch {
    return null;
  }
};

export const saveLocalTransaction = (tx: Transaction): void => {
  const db = getDb();
  if (!db) return;
  try {
    db.runSync(
      `INSERT OR IGNORE INTO local_transactions
       (id, uuid, tier, type, merchant, category, mlConfidence, amount, paymentMethod, timestamp, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.id,
        tx.uuid,
        tx.tier,
        tx.type,
        tx.merchant,
        tx.category,
        tx.mlConfidence,
        tx.amount,
        tx.paymentMethod,
        tx.timestamp,
        tx.status,
      ]
    );
  } catch {
    // No-op fallback
  }
};

export const replaceLocalTransactions = (txs: Transaction[]): void => {
  const db = getDb();
  if (!db) return;
  try {
    db.runSync('DELETE FROM local_transactions');
    for (const tx of txs) {
      db.runSync(
        `INSERT OR IGNORE INTO local_transactions
         (id, uuid, tier, type, merchant, category, mlConfidence, amount, paymentMethod, timestamp, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.uuid,
          tx.tier,
          tx.type,
          tx.merchant,
          tx.category,
          tx.mlConfidence,
          tx.amount,
          tx.paymentMethod,
          tx.timestamp,
          tx.status,
        ]
      );
    }
  } catch {
    // No-op
  }
};

export const loadLocalOutbox = (): OutboxItem[] | null => {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = db.getAllSync<SqlRow>(
      'SELECT * FROM outbox_queue ORDER BY rowid DESC'
    );
    return rows.map((r) => ({
      id: String(r.id),
      uuid: String(r.uuid),
      title: String(r.title),
      tier: r.tier as Tier,
      type: r.type as TransactionType,
      amount: Number(r.amount),
      paymentMethod: r.paymentMethod as PaymentMethod,
      createdAt: String(r.createdAt),
      status: r.status as 'queued' | 'synced',
    }));
  } catch {
    return null;
  }
};

export const enqueueOutboxItem = (item: OutboxItem): void => {
  const db = getDb();
  if (!db) return;
  try {
    db.runSync(
      `INSERT OR IGNORE INTO outbox_queue
       (id, uuid, title, tier, type, amount, paymentMethod, createdAt, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        item.uuid,
        item.title,
        item.tier,
        item.type,
        item.amount,
        item.paymentMethod,
        item.createdAt,
        item.status,
      ]
    );
  } catch {
    // No-op
  }
};

export const markOutboxItemsSynced = (ids: string[]): void => {
  const db = getDb();
  if (!db || ids.length === 0) return;
  try {
    for (const id of ids) {
      db.runSync(`UPDATE outbox_queue SET status = 'synced' WHERE id = ?`, [id]);
    }
  } catch {
    // No-op
  }
};

export const loadLocalSettings = (): Partial<LocalSettings> | null => {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = db.getAllSync('SELECT key, value FROM app_settings') as {
      key: string;
      value: string;
    }[];
    const result: Partial<LocalSettings> = {};
    for (const row of rows) {
      if (row.key === 'safetyBuffer') result.safetyBuffer = Number(row.value);
      if (row.key === 'teenDailyCap') result.teenDailyCap = Number(row.value);
      if (row.key === 'offlineEnabled') result.offlineEnabled = row.value === 'true';
      if (row.key === 'duplicateGuardEnabled')
        result.duplicateGuardEnabled = row.value === 'true';
    }
    return result;
  } catch {
    return null;
  }
};

export const saveLocalSettings = (settings: LocalSettings): void => {
  const db = getDb();
  if (!db) return;
  try {
    const pairs: [string, string][] = [
      ['safetyBuffer', String(settings.safetyBuffer)],
      ['teenDailyCap', String(settings.teenDailyCap)],
      ['offlineEnabled', String(settings.offlineEnabled)],
      ['duplicateGuardEnabled', String(settings.duplicateGuardEnabled)],
    ];
    for (const [k, v] of pairs) {
      db.runSync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)`, [
        k,
        v,
      ]);
    }
  } catch {
    // No-op
  }
};

export const authStorage = {
  getItem: (key: string): string | null => {
    if (Platform.OS === 'web') {
      try {
        return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
      } catch {
        return null;
      }
    }
    const db = getDb();
    if (!db) return null;
    try {
      const row = db.getFirstSync('SELECT value FROM app_settings WHERE key = ?', [
        `auth:${key}`,
      ]) as { value: string } | null;
      return row ? row.value : null;
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    if (Platform.OS === 'web') {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      } catch {
        // No-op
      }
      return;
    }
    const db = getDb();
    if (!db) return;
    try {
      db.runSync(`INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)`, [
        `auth:${key}`,
        value,
      ]);
    } catch {
      // No-op
    }
  },
  removeItem: (key: string): void => {
    if (Platform.OS === 'web') {
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      } catch {
        // No-op
      }
      return;
    }
    const db = getDb();
    if (!db) return;
    try {
      db.runSync(`DELETE FROM app_settings WHERE key = ?`, [`auth:${key}`]);
    } catch {
      // No-op
    }
  },
};

export const loadLocalBudgets = (): Budget[] | null => {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = db.getAllSync<SqlRow>(
      'SELECT * FROM local_budgets ORDER BY rowid DESC'
    );
    return rows.map((r) => ({
      id: String(r.id),
      tier: r.tier as Tier,
      category: String(r.category),
      monthlyLimit: Number(r.monthlyLimit),
    }));
  } catch {
    return null;
  }
};

export const saveLocalBudget = (b: Budget): void => {
  const db = getDb();
  if (!db) return;
  try {
    db.runSync(
      `INSERT OR REPLACE INTO local_budgets (id, tier, category, monthlyLimit) VALUES (?, ?, ?, ?)`,
      [b.id, b.tier, b.category, b.monthlyLimit]
    );
  } catch {
    // No-op
  }
};

export const deleteLocalBudget = (id: string): void => {
  const db = getDb();
  if (!db) return;
  try {
    db.runSync(`DELETE FROM local_budgets WHERE id = ?`, [id]);
  } catch {
    // No-op
  }
};

export const loadLocalSavingsGoals = (): SavingsGoal[] | null => {
  const db = getDb();
  if (!db) return null;
  try {
    const rows = db.getAllSync<SqlRow>(
      'SELECT * FROM local_savings_goals ORDER BY rowid DESC'
    );
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      tier: r.tier as Tier,
      targetAmount: Number(r.targetAmount),
      savedAmount: Number(r.savedAmount),
    }));
  } catch {
    return null;
  }
};

export const saveLocalSavingsGoal = (g: SavingsGoal): void => {
  const db = getDb();
  if (!db) return;
  try {
    db.runSync(
      `INSERT OR REPLACE INTO local_savings_goals (id, title, tier, targetAmount, savedAmount) VALUES (?, ?, ?, ?, ?)`,
      [g.id, g.title, g.tier, g.targetAmount, g.savedAmount]
    );
  } catch {
    // No-op
  }
};

export const clearAllLocalUserData = (): void => {
  const db = getDb();
  if (!db) return;
  try {
    db.execSync(`
      DELETE FROM local_transactions;
      DELETE FROM outbox_queue;
      DELETE FROM local_budgets;
      DELETE FROM local_savings_goals;
    `);
  } catch {
    // No-op
  }
};
