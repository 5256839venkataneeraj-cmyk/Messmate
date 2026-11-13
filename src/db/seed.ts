/**
 * db/seed.ts – Realistic demo data for 30 days of hostel expenses
 */
import type { Expense, Category } from './schema';
import { db, setSetting } from './index';

const uuid = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 9);
};

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-night-canteen',  name: 'Night Canteen',       icon: 'UtensilsCrossed', color: '#FFB020', presetAmountPaise: 6000,  sortOrder: 0, archived: false },
  { id: 'cat-tea-stall',      name: 'Tea & Juice',          icon: 'Coffee',          color: '#FFC857', presetAmountPaise: 2000,  sortOrder: 1, archived: false },
  { id: 'cat-auto',           name: 'Main Gate Auto',       icon: 'Car',             color: '#6AA9FF', presetAmountPaise: 4000,  sortOrder: 2, archived: false },
  { id: 'cat-cab',            name: 'Cab / Bus',            icon: 'Bus',             color: '#3DDC97', presetAmountPaise: 10000, sortOrder: 3, archived: false },
  { id: 'cat-xerox',          name: 'Xerox & Print',        icon: 'Printer',         color: '#B388FF', presetAmountPaise: 1500,  sortOrder: 4, archived: false },
  { id: 'cat-laundry',        name: 'Laundry',              icon: 'Shirt',           color: '#80DEEA', presetAmountPaise: 10000, sortOrder: 5, archived: false },
  { id: 'cat-campus-store',   name: 'Campus Store',         icon: 'ShoppingBag',     color: '#FF8A65', presetAmountPaise: 5000,  sortOrder: 6, archived: false },
  { id: 'cat-stationery',     name: 'Stationery',           icon: 'PenTool',         color: '#A5D6A7', presetAmountPaise: 3000,  sortOrder: 7, archived: false },
  { id: 'cat-snacks',         name: 'Evening Snacks',       icon: 'Utensils',        color: '#FFB020', presetAmountPaise: 3000,  sortOrder: 8, archived: false },
  { id: 'cat-medical',        name: 'Medical',              icon: 'Pill',            color: '#FF5D5D', presetAmountPaise: 5000,  sortOrder: 9, archived: false },
  { id: 'cat-other',          name: 'Other',                icon: 'MoreHorizontal',  color: '#8A93A0', presetAmountPaise: 5000,  sortOrder: 10, archived: false },
];

/** Generate 30 days of realistic demo expenses */
function generateDemoExpenses(): Expense[] {
  const expenses: Expense[] = [];
  const now = Date.now();
  const msPerDay = 24 * 60 * 60 * 1000;

  const templates = [
    { catId: 'cat-tea-stall',    minAmt: 1500, maxAmt: 4000, freq: 0.9 },
    { catId: 'cat-night-canteen',minAmt: 4000, maxAmt: 15000,freq: 0.7 },
    { catId: 'cat-auto',         minAmt: 3000, maxAmt: 8000, freq: 0.5 },
    { catId: 'cat-xerox',        minAmt: 500,  maxAmt: 3000, freq: 0.2 },
    { catId: 'cat-campus-store', minAmt: 2000, maxAmt: 8000, freq: 0.3 },
    { catId: 'cat-stationery',   minAmt: 1000, maxAmt: 5000, freq: 0.15 },
    { catId: 'cat-snacks',       minAmt: 2000, maxAmt: 5000, freq: 0.4 },
    { catId: 'cat-cab',          minAmt: 8000, maxAmt: 20000,freq: 0.15 },
    { catId: 'cat-laundry',      minAmt: 8000, maxAmt: 15000,freq: 0.07 },
    { catId: 'cat-medical',      minAmt: 3000, maxAmt: 20000,freq: 0.05 },
    { catId: 'cat-other',        minAmt: 2000, maxAmt: 10000,freq: 0.1 },
  ];

  const notes: Record<string, string[]> = {
    'cat-night-canteen': ['Maggi', 'Egg sandwich', 'Cold coffee', 'Noodles', 'Omelette'],
    'cat-tea-stall':     ['Chai + biscuits', 'Lemon juice', 'Sugarcane juice', 'Double chai'],
    'cat-auto':          ['To station', 'City market', 'Airport road', 'Mall'],
    'cat-xerox':         ['Lab notes', 'Assignment', 'Admit card'],
    'cat-campus-store':  ['Shampoo', 'Soap', 'Snacks', 'Energy drink'],
    'cat-stationery':    ['Pen + notebook', 'Highlighters', 'File folders'],
    'cat-snacks':        ['Samosa', 'Puffs', 'Cutlet', 'Chowmein'],
    'cat-cab':           ['Uber to airport', 'Rapido to mall', 'Ola to market'],
    'cat-laundry':       ['Weekly wash', 'Ironing', 'Express laundry'],
    'cat-medical':       ['Paracetamol', 'Dispensary', 'Pharmacy'],
    'cat-other':         ['Birthday gift', 'Phone recharge', 'Movie ticket'],
  };

  const rng = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    const dayBase = now - daysAgo * msPerDay;

    for (const tmpl of templates) {
      if (Math.random() > tmpl.freq) continue;

      const count = tmpl.freq > 0.5 ? rng(1, 2) : 1;

      for (let i = 0; i < count; i++) {
        const hourMin = tmpl.catId === 'cat-night-canteen' ? 20 : 8;
        const hourMax = tmpl.catId === 'cat-night-canteen' ? 23 : 20;
        const hour = rng(hourMin, hourMax);
        const minute = rng(0, 59);
        const ts = dayBase + (hour * 3600 + minute * 60) * 1000;
        const noteArr = notes[tmpl.catId] ?? [];
        const note = noteArr[Math.floor(Math.random() * noteArr.length)];
        const amountPaise = rng(tmpl.minAmt, tmpl.maxAmt);

        expenses.push({
          id: uuid(),
          amountPaise,
          categoryId: tmpl.catId,
          note,
          createdAt: ts,
          updatedAt: ts,
        });
      }
    }
  }

  return expenses.sort((a, b) => b.createdAt - a.createdAt);
}

export async function seedDemoData(): Promise<void> {
  await db.transaction('rw', [db.expenses, db.categories, db.settings], async () => {
    // Categories
    await db.categories.bulkPut(DEFAULT_CATEGORIES);

    // Expenses
    await db.expenses.clear();
    const expenses = generateDemoExpenses();
    await db.expenses.bulkPut(expenses);

    // Settings
    await setSetting('budgetPaise', 400000); // ₹4,000
    await setSetting('cycleStartDay', 1);
    await setSetting('theme', 'system');
    await setSetting('haptics', true);
    await setSetting('currency', 'INR');
    await setSetting('onboarded', true);
  });
}

export async function seedDefaultsIfEmpty(): Promise<void> {
  const catCount = await db.categories.count();
  if (catCount === 0) {
    await db.categories.bulkPut(DEFAULT_CATEGORIES);
  }
}
