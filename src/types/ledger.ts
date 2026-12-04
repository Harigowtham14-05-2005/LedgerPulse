export type Tier = 'personal' | 'family' | 'msme';

export type StartingMode = 'all' | 'family_gate' | 'msme_only';

export type PaymentMethod = 'UPI' | 'Cash' | 'Credit (AR/AP)';

export type TransactionType = 'expense' | 'income';

export interface Transaction {
  id: string;
  uuid: string;
  tier: Tier;
  type: TransactionType;
  merchant: string;
  category: string;
  mlConfidence: number;
  amount: number;
  paymentMethod: PaymentMethod;
  timestamp: string;
  status: 'synced' | 'queued' | 'blocked';
  note?: string;
}

export interface TeenApprovalRequest {
  id: string;
  teenName: string;
  merchant: string;
  amount: number;
  dailyCap: number;
  spentToday: number;
  timestamp: string;
  status: 'pending' | 'approved' | 'denied';
}

export interface AnomalyAlert {
  id: string;
  kind: 'duplicate_hash' | 'isolation_forest';
  title: string;
  amount: number;
  merchant: string;
  reason: string;
  timestamp: string;
  status: 'pending' | 'blocked' | 'overridden' | 'confirmed' | 'flagged';
}

export interface OutboxItem {
  id: string;
  uuid: string;
  title: string;
  tier: Tier;
  type: TransactionType;
  amount: number;
  paymentMethod: PaymentMethod;
  createdAt: string;
  status: 'queued' | 'synced';
}

export interface ForecastPoint {
  day: number;
  label: string;
  balance: number;
  mitigatedBalance: number;
}

export interface Budget {
  id: string;
  tier: Tier;
  category: string;
  monthlyLimit: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  tier: Tier;
  targetAmount: number;
  savedAmount: number;
}

export interface FinancialInsight {
  id: string;
  title: string;
  detail: string;
  tone: 'positive' | 'warning' | 'info';
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  businessName?: string;
  startingMode: StartingMode;
  safetyBuffer: number;
  teenDailyCap: number;
  offlineEnabled: boolean;
  duplicateGuardEnabled: boolean;
}

export type RootStackParamList = {
  Welcome: undefined;
  Auth: { initialMode?: 'signin' | 'signup' } | undefined;
  WorkspaceSetup: undefined;
  MainTabs:
    | { screen?: keyof MainTabParamList; params?: { presetTier?: Tier } }
    | undefined;
  FamilyGate: undefined;
  MsmeCashFlow: undefined;
  Forecast: undefined;
  Profile: undefined;
  MlPipeline: undefined;
  BudgetsGoals: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Log: { presetTier?: Tier } | undefined;
  Guard: undefined;
  Offline: undefined;
  Reports: undefined;
};
