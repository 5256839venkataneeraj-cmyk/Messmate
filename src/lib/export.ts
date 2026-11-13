/**
 * export.ts – CSV and JSON backup/restore helpers
 */
import { formatINR } from './money';
import type { Expense, Category } from '../db/schema';

export function exportExpensesCSV(expenses: Expense[], categories: Category[]): string {
  const catMap = new Map(categories.map(c => [c.id, c.name]));
  const headers = ['Date', 'Time', 'Category', 'Amount (₹)', 'Note'];
  const rows = expenses.map(e => {
    const dt = new Date(e.createdAt);
    const date = dt.toLocaleDateString('en-IN');
    const time = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const cat = catMap.get(e.categoryId) ?? 'Unknown';
    const amount = (e.amountPaise / 100).toFixed(2);
    const note = e.note ? `"${e.note.replace(/"/g, '""')}"` : '';
    return [date, time, cat, amount, note].join(',');
  });
  return [headers.join(','), ...rows].join('\n');
}

export function downloadFile(content: string, filename: string, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportJSON(data: unknown, filename: string) {
  const json = JSON.stringify(data, null, 2);
  downloadFile(json, filename, 'application/json');
}
