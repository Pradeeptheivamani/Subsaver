import type { BillingCycle, Category, PaymentMethod, Subscription } from '../types';

const CSV_HEADERS = [
  'id',
  'name',
  'amount',
  'billingCycle',
  'nextRenewal',
  'category',
  'paymentMethod',
  'notes',
  'rarelyUsed',
  'isFreeTrial',
  'trialEndDate',
  'conversionAmount',
  'yearlyPlanPrice',
  'shareCount',
];

function escapeCsvField(val: unknown): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportCSV(subs: Subscription[]): string {
  const rows: string[] = [CSV_HEADERS.join(',')];

  for (const s of subs) {
    const row = [
      escapeCsvField(s.id),
      escapeCsvField(s.name),
      escapeCsvField(s.amount),
      escapeCsvField(s.billingCycle),
      escapeCsvField(s.nextRenewal),
      escapeCsvField(s.category),
      escapeCsvField(s.paymentMethod),
      escapeCsvField(s.notes),
      escapeCsvField(s.rarelyUsed ? 'true' : 'false'),
      escapeCsvField(s.isFreeTrial ? 'true' : 'false'),
      escapeCsvField(s.trialEndDate),
      escapeCsvField(s.conversionAmount),
      escapeCsvField(s.yearlyPlanPrice),
      escapeCsvField(s.shareCount),
    ];
    rows.push(row.join(','));
  }

  return rows.join('\r\n') + '\r\n';
}

/** RFC 4180 compliant CSV parser that supports multiline fields and quotes. */
function parseRawCsv(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          currentField += '"';
          i += 2;
          continue;
        } else {
          inQuotes = false;
          i++;
          continue;
        }
      } else {
        currentField += c;
        i++;
        continue;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
        i++;
        continue;
      } else if (c === ',') {
        currentRow.push(currentField);
        currentField = '';
        i++;
        continue;
      } else if (c === '\r') {
        if (i + 1 < text.length && text[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField);
        currentField = '';
        if (currentRow.length > 0 && !(currentRow.length === 1 && currentRow[0] === '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        i++;
        continue;
      } else if (c === '\n') {
        currentRow.push(currentField);
        currentField = '';
        if (currentRow.length > 0 && !(currentRow.length === 1 && currentRow[0] === '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        i++;
        continue;
      } else {
        currentField += c;
        i++;
        continue;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export interface CsvImportResult {
  valid: Subscription[];
  skipped: number;
  errors: string[];
}

const VALID_CYCLES: BillingCycle[] = ['monthly', 'quarterly', 'yearly'];
const VALID_CATEGORIES: Category[] = ['OTT', 'Music', 'Cloud', 'Gym', 'Education', 'Other'];
const VALID_METHODS: PaymentMethod[] = ['UPI AutoPay', 'Credit Card', 'Debit Card', 'Direct'];

export function parseCSV(csvText: string): CsvImportResult {
  const rawRows = parseRawCsv(csvText.trim());
  if (rawRows.length === 0) {
    return { valid: [], skipped: 0, errors: ['CSV file is empty'] };
  }

  const header = rawRows[0].map(h => h.trim());
  const colIndex: Record<string, number> = {};
  for (let i = 0; i < header.length; i++) {
    colIndex[header[i]] = i;
  }

  // Required columns
  const required = ['name', 'amount', 'billingCycle', 'nextRenewal'];
  for (const req of required) {
    if (colIndex[req] === undefined) {
      return { valid: [], skipped: rawRows.length - 1, errors: [`Missing required column: ${req}`] };
    }
  }

  const valid: Subscription[] = [];
  const errors: string[] = [];
  let skipped = 0;

  for (let r = 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (row.length === 1 && row[0].trim() === '') continue; // Skip blank line

    const getVal = (col: string): string => {
      const idx = colIndex[col];
      return idx !== undefined && idx < row.length ? row[idx].trim() : '';
    };

    const name = getVal('name');
    if (!name) {
      errors.push(`Row ${r + 1}: Name is required`);
      skipped++;
      continue;
    }

    const amountNum = Number(getVal('amount'));
    if (isNaN(amountNum) || amountNum <= 0) {
      errors.push(`Row ${r + 1} (${name}): Amount must be a positive number`);
      skipped++;
      continue;
    }

    const cycle = getVal('billingCycle') as BillingCycle;
    if (!VALID_CYCLES.includes(cycle)) {
      errors.push(`Row ${r + 1} (${name}): Invalid billing cycle '${cycle}'`);
      skipped++;
      continue;
    }

    const nextRenewal = getVal('nextRenewal');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nextRenewal)) {
      errors.push(`Row ${r + 1} (${name}): Invalid renewal date '${nextRenewal}' (must be YYYY-MM-DD)`);
      skipped++;
      continue;
    }

    const id = getVal('id') || (Date.now().toString(36) + Math.random().toString(36).slice(2, 9));
    const cat = getVal('category') as Category;
    const category: Category = VALID_CATEGORIES.includes(cat) ? cat : 'Other';

    const meth = getVal('paymentMethod') as PaymentMethod;
    const paymentMethod: PaymentMethod = VALID_METHODS.includes(meth) ? meth : 'Direct';

    const notes = getVal('notes');
    const rarelyUsed = getVal('rarelyUsed').toLowerCase() === 'true';
    const isFreeTrial = getVal('isFreeTrial').toLowerCase() === 'true';
    const trialEndDate = getVal('trialEndDate');
    const conversionAmount = Number(getVal('conversionAmount')) || 0;
    const yearlyPlanPrice = Number(getVal('yearlyPlanPrice')) || 0;
    const shareCount = Math.max(1, Number(getVal('shareCount')) || 1);

    valid.push({
      id,
      name,
      amount: amountNum,
      billingCycle: cycle,
      nextRenewal,
      category,
      paymentMethod,
      notes,
      rarelyUsed,
      isFreeTrial,
      trialEndDate,
      conversionAmount,
      yearlyPlanPrice,
      shareCount,
    });
  }

  return { valid, skipped, errors };
}

export function downloadCsvFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

