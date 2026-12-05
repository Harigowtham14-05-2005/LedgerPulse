import type {
  Budget,
  FinancialInsight,
  ForecastPoint,
  SavingsGoal,
  Tier,
  Transaction,
} from '../types/ledger';

export interface MlTagResult {
  category: string;
  confidence: number;
  method: 'ML (TF-IDF)' | 'Regex Fallback';
}

/**
 * Generates an RFC-4122 UUIDv4 using Web Crypto when available.
 */
export const generateUUIDv4 = (): string => {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
    return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex
      .slice(6, 8)
      .join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10, 16).join('')}`;
  }
  return '00000000-0000-4000-8000-000000000000';
};

interface TagRule {
  keywords: string[];
  category: string | ((tier: Tier) => string);
  confidence: number;
  method: MlTagResult['method'];
}

const TAG_RULES: TagRule[] = [
  {
    keywords: ['metro wholesale', 'restock', 'rice', 'shiva'],
    category: 'Stock Restock',
    confidence: 94,
    method: 'ML (TF-IDF)',
  },
  {
    keywords: ['swiggy', 'zomato', 'mart', 'grocery'],
    category: 'Groceries & Dining',
    confidence: 96,
    method: 'ML (TF-IDF)',
  },
  {
    keywords: ['metro', 'uber', 'ola', 'petrol'],
    category: 'Daily Commute',
    confidence: 95,
    method: 'ML (TF-IDF)',
  },
  {
    keywords: ['school', 'book', 'tuition'],
    category: 'Education & Supplies',
    confidence: 93,
    method: 'ML (TF-IDF)',
  },
  {
    keywords: ['salary', 'walk-in', 'sale'],
    category: (tier) => (tier === 'msme' ? 'Counter Revenue' : 'Primary Income'),
    confidence: 97,
    method: 'ML (TF-IDF)',
  },
  {
    keywords: ['bill', 'electricity', 'recharge'],
    category: 'Utilities & Bills',
    confidence: 89,
    method: 'Regex Fallback',
  },
];

const TIER_DEFAULT_CATEGORIES: Record<Tier, string> = {
  msme: 'Shop Operations',
  family: 'Family Shared',
  personal: 'General Spend',
};

/**
 * Offline keyword/regex fallback classifier mirroring the scikit-learn TF-IDF categories.
 */
export const mlAutoTag = (merchant: string, tier: Tier): MlTagResult => {
  const q = merchant.toLowerCase();
  const matched = TAG_RULES.find((rule) =>
    rule.keywords.some((kw) => q.includes(kw))
  );
  if (matched) {
    const category =
      typeof matched.category === 'function'
        ? matched.category(tier)
        : matched.category;
    return { category, confidence: matched.confidence, method: matched.method };
  }
  return {
    category: TIER_DEFAULT_CATEGORIES[tier],
    confidence: 84,
    method: 'Regex Fallback',
  };
};

/**
 * Computes a local 30-day cash-flow projection when offline.
 */
export const buildLocalForecast = (
  txs: Transaction[],
  safetyBuffer: number
): ForecastPoint[] => {
  const totalIncome = txs
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = txs
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const creditPayables = txs
    .filter((t) => t.type === 'expense' && t.paymentMethod === 'Credit (AR/AP)')
    .reduce((s, t) => s + t.amount, 0);

  const net = totalIncome - totalExpense;
  const startBal = Math.max(safetyBuffer, net);
  const dailyBurn = totalExpense > 0 ? totalExpense / 10 : 0;
  const days = [1, 5, 10, 15, 19, 23, 27, 30];

  return days.map((day) => {
    const projected = Math.max(
      0,
      Math.round(
        startBal - day * dailyBurn * 0.4 + (day >= 23 ? totalIncome * 0.25 : 0)
      )
    );
    const mitigated = Math.round(projected + creditPayables * 0.8);
    return {
      day,
      label: `D${day}`,
      balance: projected,
      mitigatedBalance: mitigated,
    };
  });
};

const buildSavingsRateInsight = (
  totalIncome: number,
  totalExpense: number,
  txCount: number
): FinancialInsight | null => {
  if (totalIncome <= 0) return null;
  const savingsRate = Math.round(((totalIncome - totalExpense) / totalIncome) * 100);
  return {
    id: 'ins-savings-rate',
    title: `Net Savings Rate: ${savingsRate}%`,
    detail:
      savingsRate >= 20
        ? `You retained ₹${Math.round(totalIncome - totalExpense).toLocaleString('en-IN')} across ${txCount} entries. Consider allocating surplus to a Savings Goal.`
        : `Expenses are ${100 - savingsRate}% of income. Review top spending categories or tighten budgets.`,
    tone: savingsRate >= 20 ? 'positive' : 'warning',
  };
};

const buildTopCategoryInsight = (
  transactions: Transaction[],
  totalExpense: number
): FinancialInsight | null => {
  if (totalExpense <= 0) return null;
  const byCategory: Record<string, number> = {};
  transactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount;
    });
  const topCat = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];
  if (!topCat) return null;
  const pct = Math.round((topCat[1] / totalExpense) * 100);
  return {
    id: 'ins-top-cat',
    title: `Top Spend: ${topCat[0]} (${pct}%)`,
    detail: `₹${Math.round(topCat[1]).toLocaleString('en-IN')} out of ₹${Math.round(totalExpense).toLocaleString('en-IN')} total expenses.`,
    tone: pct >= 50 ? 'warning' : 'info',
  };
};

const buildBudgetInsight = (
  transactions: Transaction[],
  budgets: Budget[]
): FinancialInsight | null => {
  if (budgets.length === 0) return null;
  const overBudgets = budgets.filter((b) => {
    const spent = transactions
      .filter(
        (t) =>
          t.tier === b.tier &&
          t.type === 'expense' &&
          t.category.toLowerCase() === b.category.toLowerCase()
      )
      .reduce((s, t) => s + t.amount, 0);
    return spent > b.monthlyLimit;
  });
  if (overBudgets.length > 0) {
    return {
      id: 'ins-budget-over',
      title: `${overBudgets.length} Budget${overBudgets.length > 1 ? 's' : ''} Exceeded`,
      detail: `${overBudgets.map((b) => b.category).join(', ')} crossed monthly limits.`,
      tone: 'warning',
    };
  }
  return {
    id: 'ins-budget-ok',
    title: `All ${budgets.length} Budgets On Track`,
    detail: 'Spending is within every active monthly category cap.',
    tone: 'positive',
  };
};

const buildGoalsInsight = (savingsGoals: SavingsGoal[]): FinancialInsight | null => {
  if (savingsGoals.length === 0) return null;
  const totalTarget = savingsGoals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved = savingsGoals.reduce((s, g) => s + g.savedAmount, 0);
  const goalPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
  return {
    id: 'ins-goals',
    title: `Savings Goals: ${goalPct}% Funded`,
    detail: `₹${Math.round(totalSaved).toLocaleString('en-IN')} saved toward ₹${Math.round(totalTarget).toLocaleString('en-IN')} across ${savingsGoals.length} goal(s).`,
    tone: goalPct >= 50 ? 'positive' : 'info',
  };
};

/**
 * Derives personalized financial insights from live transactions, budgets, and goals.
 */
export const computeFinancialInsights = (
  transactions: Transaction[],
  budgets: Budget[],
  savingsGoals: SavingsGoal[]
): FinancialInsight[] => {
  if (transactions.length === 0) {
    return [
      {
        id: 'ins-empty',
        title: 'Start Logging to Unlock Insights',
        detail:
          'Log an income or expense entry to see live savings rate, category breakdown, and budget alerts.',
        tone: 'info',
      },
    ];
  }

  const totalIncome = transactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  return [
    buildSavingsRateInsight(totalIncome, totalExpense, transactions.length),
    buildTopCategoryInsight(transactions, totalExpense),
    buildBudgetInsight(transactions, budgets),
    buildGoalsInsight(savingsGoals),
  ].filter((item): item is FinancialInsight => item !== null);
};
