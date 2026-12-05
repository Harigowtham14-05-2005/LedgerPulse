import { ForecastPoint, OutboxItem, PaymentMethod, Tier, TransactionType } from '../types/ledger';

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/$/, '');

const fetchWithTimeout = async (
  path: string,
  options: RequestInit = {},
  timeoutMs = 2000
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
};

/**
 * HTTP client for the LedgerPulse FastAPI + scikit-learn ML backend.
 * All requests use a bounded AbortController timeout so the app stays responsive offline.
 */
export const backendClient = {
  baseUrl: API_BASE_URL,

  async checkHealth(): Promise<boolean> {
    try {
      const res = await fetchWithTimeout('/health', { method: 'GET' }, 1500);
      return res.ok;
    } catch {
      return false;
    }
  },

  async createTransaction(payload: {
    uuid: string;
    user_id?: string;
    tier: Tier;
    type: TransactionType;
    merchant: string;
    amount: number;
    payment_method: PaymentMethod;
    duplicate_guard_enabled: boolean;
  }): Promise<{
    status: string;
    tag?: { category: string; confidence: number };
  } | null> {
    try {
      const res = await fetchWithTimeout('/transactions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async syncOutboxBatch(
    items: OutboxItem[],
    userId?: string
  ): Promise<{
    synced_count: number;
    skipped_idempotent: number;
  } | null> {
    try {
      const res = await fetchWithTimeout('/sync/outbox', {
        method: 'POST',
        body: JSON.stringify({
          user_id: userId ?? null,
          items: items.map((i) => ({
            id: i.id,
            uuid: i.uuid,
            title: i.title,
            tier: i.tier,
            type: i.type,
            amount: i.amount,
            payment_method: i.paymentMethod,
            created_at: i.createdAt,
          })),
        }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async decideTeenRequest(
    id: string,
    decision: 'approved' | 'denied'
  ): Promise<boolean> {
    try {
      const res = await fetchWithTimeout(`/teen-requests/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async decideAnomaly(
    id: string,
    decision: 'blocked' | 'overridden' | 'confirmed' | 'flagged'
  ): Promise<boolean> {
    try {
      const res = await fetchWithTimeout(`/anomalies/${id}/decision`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async autotag(
    merchant: string,
    tier: Tier
  ): Promise<{
    category: string;
    confidence: number;
    method: 'ML (TF-IDF)' | 'Regex Fallback';
    matched_tokens?: string[];
    top_predictions?: { category: string; probability: number }[];
  } | null> {
    try {
      const res = await fetchWithTimeout('/ml/autotag', {
        method: 'POST',
        body: JSON.stringify({ merchant, tier }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async anomalyCheck(
    amount: number,
    hourOfDay = new Date().getHours(),
    type: TransactionType = 'expense'
  ): Promise<{
    is_anomaly: boolean;
    z_score: number;
    decision_score?: number;
    baseline_mean?: number;
    baseline_std?: number;
    sample_count?: number;
    reason: string;
  } | null> {
    try {
      const res = await fetchWithTimeout('/ml/anomaly-check', {
        method: 'POST',
        body: JSON.stringify({ amount, hour_of_day: hourOfDay, type }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async getForecast(safetyBuffer: number): Promise<{
    model?: string;
    r2_score?: number;
    daily_burn?: number;
    starting_balance?: number;
    transaction_count?: number;
    crunch_flagged?: boolean;
    lowest_day?: number;
    lowest_balance?: number;
    shortfall?: number;
    points: ForecastPoint[];
  } | null> {
    try {
      const res = await fetchWithTimeout(
        `/forecast/30d?safety_buffer=${encodeURIComponent(safetyBuffer)}`,
        { method: 'GET' }
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async ingestSms(
    rawSms: string,
    tier: Tier,
    autoSave = false
  ): Promise<{
    parsed: {
      amount: number;
      type: TransactionType;
      merchant: string;
      payment_method: PaymentMethod;
    };
  } | null> {
    try {
      const res = await fetchWithTimeout('/ingest/sms', {
        method: 'POST',
        body: JSON.stringify({ raw_sms: rawSms, tier, auto_save: autoSave }),
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async ocrReceipt(
    imageBase64: string,
    mimeType: string,
    tier: Tier
  ): Promise<{
    status: 'ok' | 'needs_api_key';
    message?: string;
    merchant?: string;
    amount?: number;
    type?: TransactionType;
    payment_method?: PaymentMethod;
  } | null> {
    try {
      const res = await fetchWithTimeout(
        '/ml/ocr-receipt',
        {
          method: 'POST',
          body: JSON.stringify({
            image_base64: imageBase64,
            mime_type: mimeType,
            tier,
          }),
        },
        15000
      );
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },
};
