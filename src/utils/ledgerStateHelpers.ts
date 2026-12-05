import {
  AnomalyAlert,
  OutboxItem,
  PaymentMethod,
  StartingMode,
  Tier,
  Transaction,
  TransactionType,
} from '../types/ledger';
import { MlTagResult } from './ledgerAnalytics';

export interface LedgerSummaries {
  personalNetBalance: number;
  personalIncome: number;
  personalExpense: number;
  familyNetBalance: number;
  familyIncome: number;
  familyExpense: number;
  msmeNetBalance: number;
  msmeDailySales: number;
  msmeStockRestock: number;
  msmeReceivables: number;
  msmePayables: number;
}

/**
 * Maps a user's preferred starting mode to the initial active ledger tier.
 */
export const resolveTierForMode = (mode: StartingMode): Tier => {
  if (mode === 'family_gate') return 'family';
  if (mode === 'msme_only') return 'msme';
  return 'personal';
};

/**
 * Finds an existing transaction matching the 5-minute duplicate guard signature.
 */
export const findDuplicateTransaction = (
  transactions: Transaction[],
  merchant: string,
  amount: number,
  tier: Tier
): boolean => {
  const normalized = merchant.toLowerCase();
  return transactions.some(
    (tx) =>
      tx.merchant.toLowerCase() === normalized &&
      tx.amount === amount &&
      tx.tier === tier
  );
};

/**
 * Constructs a pending AnomalyAlert object for duplicate or isolation-forest flags.
 */
export const buildAnomalyAlert = (
  kind: AnomalyAlert['kind'],
  title: string,
  merchant: string,
  amount: number,
  reason: string
): AnomalyAlert => ({
  id: `anom-${Date.now()}`,
  kind,
  title,
  amount,
  merchant,
  reason,
  timestamp: 'Just now',
  status: 'pending',
});

/**
 * Constructs an offline OutboxItem queued for later synchronization.
 */
export const buildOutboxItem = (
  uuid: string,
  title: string,
  tier: Tier,
  type: TransactionType,
  amount: number,
  paymentMethod: PaymentMethod
): OutboxItem => ({
  id: `out-${Date.now()}`,
  uuid,
  title,
  tier,
  type,
  amount,
  paymentMethod,
  createdAt: 'Offline • Just now',
  status: 'queued',
});

/**
 * Constructs a synced or pending Transaction record ready for local/remote storage.
 */
export const buildTransactionRecord = (
  uuid: string,
  tier: Tier,
  type: TransactionType,
  merchant: string,
  amount: number,
  paymentMethod: PaymentMethod,
  tag: MlTagResult
): Transaction => ({
  id: `tx-${Date.now()}`,
  uuid,
  tier,
  type,
  merchant,
  category: tag.category,
  mlConfidence: tag.confidence,
  amount,
  paymentMethod,
  timestamp: 'Just now',
  status: 'synced',
});

/**
 * Sums transaction amounts matching a given tier and transaction type.
 */
const sumTierAmount = (
  transactions: Transaction[],
  tier: Tier,
  type: TransactionType
): number =>
  transactions
    .filter((t) => t.tier === tier && t.type === type)
    .reduce((sum, t) => sum + t.amount, 0);

/**
 * Computes live Personal, Family, and MSME financial totals from transactions.
 */
export const computeLedgerSummaries = (
  transactions: Transaction[]
): LedgerSummaries => {
  const personalIncome = sumTierAmount(transactions, 'personal', 'income');
  const personalExpense = sumTierAmount(transactions, 'personal', 'expense');
  const familyIncome = sumTierAmount(transactions, 'family', 'income');
  const familyExpense = sumTierAmount(transactions, 'family', 'expense');
  const msmeDailySales = sumTierAmount(transactions, 'msme', 'income');
  const msmeTotalExpense = sumTierAmount(transactions, 'msme', 'expense');
  const msmeStockRestock = transactions
    .filter(
      (t) =>
        t.tier === 'msme' &&
        t.type === 'expense' &&
        t.paymentMethod !== 'Credit (AR/AP)'
    )
    .reduce((sum, t) => sum + t.amount, 0);

  const msmeReceivables = transactions
    .filter(
      (t) =>
        t.tier === 'msme' &&
        t.type === 'income' &&
        t.paymentMethod === 'Credit (AR/AP)'
    )
    .reduce((sum, t) => sum + t.amount, 0);

  const msmePayables = transactions
    .filter(
      (t) =>
        t.tier === 'msme' &&
        t.type === 'expense' &&
        t.paymentMethod === 'Credit (AR/AP)'
    )
    .reduce((sum, t) => sum + t.amount, 0);

  return {
    personalIncome,
    personalExpense,
    personalNetBalance: personalIncome - personalExpense,
    familyIncome,
    familyExpense,
    familyNetBalance: familyIncome - familyExpense,
    msmeDailySales,
    msmeStockRestock,
    msmeNetBalance: msmeDailySales - msmeTotalExpense,
    msmeReceivables,
    msmePayables,
  };
};
