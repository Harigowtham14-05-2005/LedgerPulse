import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AnomalyAlert,
  Budget,
  PaymentMethod,
  SavingsGoal,
  StartingMode,
  TeenApprovalRequest,
  Tier,
  Transaction,
  TransactionType,
  UserProfile,
} from '../types/ledger';
import { authStorage } from './sqliteOutbox';

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

export const isSupabaseConfigured = (): boolean =>
  Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('your-project-ref') &&
      !SUPABASE_ANON_KEY.includes('your-anon-key')
  );

let client: SupabaseClient | null = null;

export const getSupabaseClient = (): SupabaseClient | null => {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
};

type SupabaseRow = Record<string, unknown>;

const mapTxRow = (row: SupabaseRow): Transaction => ({
  id: String(row.id),
  uuid: String(row.uuid),
  tier: row.tier as Tier,
  type: row.type as TransactionType,
  merchant: String(row.merchant),
  category: String(row.category),
  mlConfidence: Number(row.ml_confidence ?? 90),
  amount: Number(row.amount),
  paymentMethod: row.payment_method as PaymentMethod,
  timestamp: String(row.timestamp_label ?? 'Just now'),
  status: (row.status ?? 'synced') as Transaction['status'],
});

const toTxRow = (tx: Transaction, userId?: string) => ({
  id: tx.id,
  user_id: userId ?? null,
  uuid: tx.uuid,
  tier: tx.tier,
  type: tx.type,
  merchant: tx.merchant,
  category: tx.category,
  ml_confidence: tx.mlConfidence,
  amount: tx.amount,
  payment_method: tx.paymentMethod,
  dedupe_hash: `${tx.tier}-${tx.merchant.toLowerCase()}-${tx.amount}`,
  timestamp_label: tx.timestamp,
  status: tx.status,
});

/**
 * User-scoped Supabase Auth & PostgreSQL service layer.
 */
export const supabaseService = {
  async fetchTransactions(userId?: string): Promise<Transaction[] | null> {
    const sb = getSupabaseClient();
    if (!sb || !userId) return [];
    try {
      const { data, error } = await sb
        .from('ledger_transactions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error || !data) return null;
      return data.map(mapTxRow);
    } catch {
      return null;
    }
  },

  async upsertTransaction(tx: Transaction, userId?: string): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb) return false;
    try {
      const { error } = await sb
        .from('ledger_transactions')
        .upsert(toTxRow(tx, userId), { onConflict: 'uuid', ignoreDuplicates: true });
      return !error;
    } catch {
      return false;
    }
  },

  async upsertTransactionsBatch(txs: Transaction[], userId?: string): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb || txs.length === 0) return false;
    try {
      const { error } = await sb
        .from('ledger_transactions')
        .upsert(txs.map((t) => toTxRow(t, userId)), {
          onConflict: 'uuid',
          ignoreDuplicates: true,
        });
      return !error;
    } catch {
      return false;
    }
  },

  async fetchTeenRequests(userId?: string): Promise<TeenApprovalRequest[] | null> {
    const sb = getSupabaseClient();
    if (!sb || !userId) return [];
    try {
      const { data, error } = await sb
        .from('teen_approval_requests')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error || !data) return null;
      return data.map((r: SupabaseRow) => ({
        id: String(r.id),
        teenName: String(r.teen_name),
        merchant: String(r.merchant),
        amount: Number(r.amount),
        dailyCap: Number(r.daily_cap),
        spentToday: Number(r.spent_today),
        timestamp: String(r.timestamp_label ?? 'Just now'),
        status: r.status as TeenApprovalRequest['status'],
      }));
    } catch {
      return null;
    }
  },

  async upsertTeenRequest(
    req: TeenApprovalRequest,
    userId?: string
  ): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb || !userId) return false;
    try {
      const { error } = await sb.from('teen_approval_requests').upsert(
        {
          id: req.id,
          user_id: userId,
          teen_name: req.teenName,
          merchant: req.merchant,
          amount: req.amount,
          daily_cap: req.dailyCap,
          spent_today: req.spentToday,
          timestamp_label: req.timestamp,
          status: req.status,
        },
        { onConflict: 'id' }
      );
      return !error;
    } catch {
      return false;
    }
  },

  async updateTeenRequestStatus(
    id: string,
    status: 'approved' | 'denied'
  ): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb) return false;
    try {
      const { error } = await sb
        .from('teen_approval_requests')
        .update({ status })
        .eq('id', id);
      return !error;
    } catch {
      return false;
    }
  },

  async fetchAnomalies(userId?: string): Promise<AnomalyAlert[] | null> {
    const sb = getSupabaseClient();
    if (!sb || !userId) return [];
    try {
      const { data, error } = await sb
        .from('anomaly_alerts')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error || !data) return null;
      return data.map((a: SupabaseRow) => ({
        id: String(a.id),
        kind: a.kind as AnomalyAlert['kind'],
        title: String(a.title),
        amount: Number(a.amount),
        merchant: String(a.merchant),
        reason: String(a.reason),
        timestamp: String(a.timestamp_label ?? 'Just now'),
        status: a.status as AnomalyAlert['status'],
      }));
    } catch {
      return null;
    }
  },

  async upsertAnomaly(alert: AnomalyAlert, userId?: string): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb || !userId) return false;
    try {
      const { error } = await sb.from('anomaly_alerts').upsert(
        {
          id: alert.id,
          user_id: userId,
          kind: alert.kind,
          title: alert.title,
          amount: alert.amount,
          merchant: alert.merchant,
          reason: alert.reason,
          timestamp_label: alert.timestamp,
          status: alert.status,
        },
        { onConflict: 'id' }
      );
      return !error;
    } catch {
      return false;
    }
  },

  async updateAnomalyStatus(
    id: string,
    status: AnomalyAlert['status']
  ): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb) return false;
    try {
      const { error } = await sb
        .from('anomaly_alerts')
        .update({ status })
        .eq('id', id);
      return !error;
    } catch {
      return false;
    }
  },

  async signUp(params: {
    email: string;
    password: string;
    fullName: string;
    businessName?: string;
  }): Promise<{ user: UserProfile | null; error?: string; needsEmailConfirm?: boolean }> {
    const sb = getSupabaseClient();
    if (!sb) return { user: null, error: 'Supabase is not configured.' };
    try {
      const { data, error } = await sb.auth.signUp({
        email: params.email.trim(),
        password: params.password,
        options: {
          data: {
            full_name: params.fullName.trim(),
            business_name: params.businessName?.trim() || null,
          },
        },
      });
      if (error || !data.user) {
        return { user: null, error: error?.message ?? 'Sign up failed.' };
      }

      const profile: UserProfile = {
        id: data.user.id,
        fullName: params.fullName.trim(),
        email: params.email.trim().toLowerCase(),
        businessName: params.businessName?.trim() || undefined,
        startingMode: 'all',
        safetyBuffer: 10000,
        teenDailyCap: 500,
        offlineEnabled: true,
        duplicateGuardEnabled: true,
      };
      await this.upsertUserProfile(profile);

      return {
        user: profile,
        needsEmailConfirm: !data.session,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected sign up error.';
      return { user: null, error: message };
    }
  },

  async signIn(params: {
    email: string;
    password: string;
  }): Promise<{ user: UserProfile | null; error?: string }> {
    const sb = getSupabaseClient();
    if (!sb) return { user: null, error: 'Supabase is not configured.' };
    try {
      const { data, error } = await sb.auth.signInWithPassword({
        email: params.email.trim(),
        password: params.password,
      });
      if (error || !data.user) {
        return { user: null, error: error?.message ?? 'Invalid email or password.' };
      }
      const existing = await this.fetchUserProfile(data.user.id);
      if (existing) {
        return { user: existing };
      }
      const fallbackProfile: UserProfile = {
        id: data.user.id,
        fullName: String(data.user.user_metadata?.full_name ?? data.user.email ?? 'User'),
        email: String(data.user.email ?? params.email),
        businessName: data.user.user_metadata?.business_name ?? undefined,
        startingMode: 'all',
        safetyBuffer: 10000,
        teenDailyCap: 500,
        offlineEnabled: true,
        duplicateGuardEnabled: true,
      };
      await this.upsertUserProfile(fallbackProfile);
      return { user: fallbackProfile };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected sign in error.';
      return { user: null, error: message };
    }
  },

  async signOut(): Promise<void> {
    const sb = getSupabaseClient();
    if (!sb) return;
    try {
      await sb.auth.signOut();
    } catch {
      // No-op
    }
  },

  async resendVerificationEmail(email: string): Promise<{ error?: string }> {
    const sb = getSupabaseClient();
    if (!sb) return { error: 'Supabase is not configured.' };
    try {
      const { error } = await sb.auth.resend({
        type: 'signup',
        email: email.trim(),
      });
      if (error) return { error: error.message };
      return {};
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not resend verification email.';
      return { error: message };
    }
  },

  async getCurrentSessionProfile(): Promise<UserProfile | null> {
    const sb = getSupabaseClient();
    if (!sb) return null;
    try {
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return null;
      return (
        (await this.fetchUserProfile(user.id)) ?? {
          id: user.id,
          fullName: String(user.user_metadata?.full_name ?? user.email ?? 'User'),
          email: String(user.email ?? ''),
          businessName: user.user_metadata?.business_name ?? undefined,
          startingMode: 'all',
          safetyBuffer: 10000,
          teenDailyCap: 500,
          offlineEnabled: true,
          duplicateGuardEnabled: true,
        }
      );
    } catch {
      return null;
    }
  },

  async fetchUserProfile(userId: string): Promise<UserProfile | null> {
    const sb = getSupabaseClient();
    if (!sb) return null;
    try {
      const { data, error } = await sb
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error || !data) return null;
      return {
        id: String(data.id),
        fullName: String(data.full_name),
        email: String(data.email),
        businessName: data.business_name ? String(data.business_name) : undefined,
        startingMode: (data.starting_mode ?? 'all') as StartingMode,
        safetyBuffer: Number(data.safety_buffer ?? 10000),
        teenDailyCap: Number(data.teen_daily_cap ?? 500),
        offlineEnabled: Boolean(data.offline_enabled ?? true),
        duplicateGuardEnabled: Boolean(data.duplicate_guard_enabled ?? true),
      };
    } catch {
      return null;
    }
  },

  async upsertUserProfile(profile: UserProfile): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb) return false;
    try {
      const { error } = await sb.from('user_profiles').upsert(
        {
          id: profile.id,
          full_name: profile.fullName,
          email: profile.email,
          business_name: profile.businessName ?? null,
          starting_mode: profile.startingMode,
          safety_buffer: profile.safetyBuffer,
          teen_daily_cap: profile.teenDailyCap,
          offline_enabled: profile.offlineEnabled,
          duplicate_guard_enabled: profile.duplicateGuardEnabled,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      return !error;
    } catch {
      return false;
    }
  },

  async fetchBudgets(userId?: string): Promise<Budget[] | null> {
    const sb = getSupabaseClient();
    if (!sb || !userId) return [];
    try {
      const { data, error } = await sb
        .from('budgets')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error || !data) return null;
      return data.map((b: SupabaseRow) => ({
        id: String(b.id),
        tier: b.tier as Tier,
        category: String(b.category),
        monthlyLimit: Number(b.monthly_limit),
      }));
    } catch {
      return null;
    }
  },

  async upsertBudget(budget: Budget, userId?: string): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb) return false;
    try {
      const { error } = await sb.from('budgets').upsert(
        {
          id: budget.id,
          user_id: userId ?? null,
          tier: budget.tier,
          category: budget.category,
          monthly_limit: budget.monthlyLimit,
        },
        { onConflict: 'id' }
      );
      return !error;
    } catch {
      return false;
    }
  },

  async deleteBudget(id: string): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb) return false;
    try {
      const { error } = await sb.from('budgets').delete().eq('id', id);
      return !error;
    } catch {
      return false;
    }
  },

  async fetchSavingsGoals(userId?: string): Promise<SavingsGoal[] | null> {
    const sb = getSupabaseClient();
    if (!sb || !userId) return [];
    try {
      const { data, error } = await sb
        .from('savings_goals')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error || !data) return null;
      return data.map((g: SupabaseRow) => ({
        id: String(g.id),
        title: String(g.title),
        tier: g.tier as Tier,
        targetAmount: Number(g.target_amount),
        savedAmount: Number(g.saved_amount),
      }));
    } catch {
      return null;
    }
  },

  async upsertSavingsGoal(goal: SavingsGoal, userId?: string): Promise<boolean> {
    const sb = getSupabaseClient();
    if (!sb) return false;
    try {
      const { error } = await sb.from('savings_goals').upsert(
        {
          id: goal.id,
          user_id: userId ?? null,
          title: goal.title,
          tier: goal.tier,
          target_amount: goal.targetAmount,
          saved_amount: goal.savedAmount,
        },
        { onConflict: 'id' }
      );
      return !error;
    } catch {
      return false;
    }
  },
};
