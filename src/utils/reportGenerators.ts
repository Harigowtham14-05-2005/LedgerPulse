import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Transaction, UserProfile } from '../types/ledger';
import { escapeHtml } from './htmlEscape';

/**
 * Escapes a CSV cell value according to RFC 4180 quoting rules.
 */
const escapeCsvCell = (value: string | number): string => {
  const str = String(value);
  return `"${str.replace(/"/g, '""')}"`;
};

/**
 * Builds an RFC-4180 CSV string for the provided ledger transactions.
 */
export const buildLedgerCsv = (transactions: Transaction[]): string => {
  const header = 'id,tier,type,merchant,category,amount,payment_method,timestamp,status';
  const rows = transactions.map((t) =>
    [
      t.id,
      t.tier,
      t.type,
      escapeCsvCell(t.merchant),
      escapeCsvCell(t.category),
      t.amount,
      escapeCsvCell(t.paymentMethod),
      escapeCsvCell(t.timestamp),
      t.status,
    ].join(',')
  );
  return [header, ...rows].join('\n');
};

/**
 * Renders a single HTML table row for a transaction with XSS-safe escaping.
 */
const buildHtmlRow = (t: Transaction): string => {
  const isIncome = t.type === 'income';
  const color = isIncome ? '#059669' : '#0F172A';
  const sign = isIncome ? '+' : '-';
  const formattedAmt = Math.round(t.amount).toLocaleString('en-IN');

  return `<tr>
    <td>${escapeHtml(t.tier.toUpperCase())}</td>
    <td>${isIncome ? 'Credit' : 'Debit'}</td>
    <td>${escapeHtml(t.merchant)}</td>
    <td>${escapeHtml(t.category)}</td>
    <td>${escapeHtml(t.paymentMethod)}</td>
    <td style="text-align:right;font-weight:700;color:${color}">${sign}₹${formattedAmt}</td>
  </tr>`;
};

/**
 * Builds a complete printable HTML ledger statement for PDF generation.
 */
export const buildLedgerReportHtml = (
  transactions: Transaction[],
  userProfile: UserProfile | null
): string => {
  const totalIn = transactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const totalOut = transactions
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const txRowsHtml = transactions.map(buildHtmlRow).join('');
  const ownerLabel = userProfile
    ? `${escapeHtml(userProfile.fullName)} (${escapeHtml(userProfile.email)})`
    : 'LedgerPulse User';

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: -apple-system, Helvetica, Arial, sans-serif; padding: 24px; color: #0F172A; }
      h1 { color: #0B132B; margin-bottom: 4px; }
      .sub { color: #64748B; font-size: 13px; margin-bottom: 18px; }
      .summary { display: flex; gap: 16px; margin-bottom: 20px; }
      .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 16px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th { background: #0B132B; color: #fff; text-align: left; padding: 8px; }
      td { border-bottom: 1px solid #E2E8F0; padding: 8px; }
    </style>
  </head>
  <body>
    <h1>LedgerPulse Verified Statement</h1>
    <div class="sub">${ownerLabel} • ${transactions.length} Entries</div>
    <div class="summary">
      <div class="box"><strong>Total Credit:</strong> +₹${Math.round(totalIn).toLocaleString('en-IN')}</div>
      <div class="box"><strong>Total Debit:</strong> -₹${Math.round(totalOut).toLocaleString('en-IN')}</div>
      <div class="box"><strong>Net Balance:</strong> ₹${Math.round(totalIn - totalOut).toLocaleString('en-IN')}</div>
    </div>
    <table>
      <thead><tr><th>Tier</th><th>Type</th><th>Merchant</th><th>Category</th><th>Method</th><th style="text-align:right">Amount</th></tr></thead>
      <tbody>${txRowsHtml || '<tr><td colspan="6">No transactions recorded yet.</td></tr>'}</tbody>
    </table>
  </body>
</html>`;
};

/**
 * Triggers a browser file download on Web platforms.
 */
const triggerWebCsvDownload = (csv: string, filename: string): void => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Exports or shares the ledger statement in either CSV or PDF format.
 * Returns an optional status message when sharing is unavailable on device.
 */
export const exportLedgerReport = async (
  format: 'PDF' | 'CSV',
  transactions: Transaction[],
  userProfile: UserProfile | null
): Promise<string | null> => {
  if (format === 'CSV') {
    const csv = buildLedgerCsv(transactions);
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      triggerWebCsvDownload(csv, 'LedgerPulse_Statement.csv');
      return null;
    }
    const csvFile = new File(Paths.cache, 'LedgerPulse_Statement.csv');
    csvFile.create({ overwrite: true });
    csvFile.write(csv);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(csvFile.uri, {
        mimeType: 'text/csv',
        dialogTitle: 'Download LedgerPulse CSV',
      });
      return null;
    }
    return `Saved to ${csvFile.uri}`;
  }

  const html = buildLedgerReportHtml(transactions, userProfile);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return null;
  }

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'Download LedgerPulse PDF Statement',
    });
    return null;
  }
  return `Saved to ${uri}`;
};
