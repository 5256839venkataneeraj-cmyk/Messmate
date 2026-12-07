import { Schema, type ObjectSchema } from 'firebase/ai';
import { getAiFeatureEnabled } from '../../db';
import type { Category } from '../../db/schema';
import {
  AiServiceError,
  GEMINI_MODEL,
  generateStructuredJson,
  hashInputString,
} from './gemini';

export interface ParsedExpenseResult {
  amountPaise: number;
  categoryId: string;
  note: string;
  source: 'ai' | 'cache' | 'offline';
  warning?: string;
}

function formatFallbackWarning(err: unknown, offlineContext: string): string {
  if (err instanceof AiServiceError) {
    if (err.code === 'QUOTA_EXCEEDED' || err.code === 'DAILY_CAP') {
      return 'Free AI limit reached, try again later';
    }
    if (err.code === 'OFFLINE') {
      return `AI needs internet — ${offlineContext}`;
    }
    if (err.code === 'AI_DISABLED') {
      return `AI turned off — ${offlineContext}`;
    }
    return `${err.message} (${offlineContext})`;
  }
  return offlineContext.charAt(0).toUpperCase() + offlineContext.slice(1);
}

const EXPENSE_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    amountRupees: Schema.number({ description: 'Total expense amount in INR rupees' }),
    categoryId: Schema.string({ description: 'Best matching category id from the provided list' }),
    note: Schema.string({ description: 'Short clean description (2-6 words)' }),
  },
});

const KEYWORD_CATEGORY_HINTS: Array<{ keywords: string[]; categoryId: string }> = [
  { keywords: ['maggi', 'canteen', 'noodles', 'omelette', 'egg', 'midnight', 'mess'], categoryId: 'cat-night-canteen' },
  { keywords: ['chai', 'tea', 'coffee', 'juice', 'shake', 'lassi'], categoryId: 'cat-tea-stall' },
  { keywords: ['auto', 'rickshaw', 'e-rickshaw', 'gate'], categoryId: 'cat-auto' },
  { keywords: ['cab', 'uber', 'ola', 'rapido', 'bus', 'train', 'metro'], categoryId: 'cat-cab' },
  { keywords: ['xerox', 'print', 'printout', 'photocopy', 'scan'], categoryId: 'cat-xerox' },
  { keywords: ['laundry', 'wash', 'iron', 'dhobi'], categoryId: 'cat-laundry' },
  { keywords: ['store', 'soap', 'shampoo', 'toothpaste', 'detergent', 'grocery'], categoryId: 'cat-campus-store' },
  { keywords: ['pen', 'notebook', 'register', 'stationery', 'folder', 'highlighter'], categoryId: 'cat-stationery' },
  { keywords: ['samosa', 'snack', 'puff', 'cutlet', 'biscuit', 'chips', 'chowmein', 'momos'], categoryId: 'cat-snacks' },
  { keywords: ['med', 'medicine', 'pharmacy', 'tablet', 'dispensary', 'clinic'], categoryId: 'cat-medical' },
];

/**
 * Deterministic offline regex expense parser used as zero-cost fallback when offline or quota-limited.
 */
export function parseExpenseOfflineRegex(
  input: string,
  categories: Category[]
): ParsedExpenseResult {
  const trimmed = input.trim();
  const amountMatch = trimmed.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)/i);
  const parsedAmount = amountMatch ? parseFloat(amountMatch[1]) : 0;
  const amountPaise = Number.isFinite(parsedAmount) && parsedAmount > 0
    ? Math.round(parsedAmount * 100)
    : 0;

  const lower = trimmed.toLowerCase();
  const availableIds = new Set(categories.map((c) => c.id));
  let matchedCategoryId =
    categories.find((c) => lower.includes(c.name.toLowerCase()))?.id || '';

  if (!matchedCategoryId) {
    for (const hint of KEYWORD_CATEGORY_HINTS) {
      if (
        availableIds.has(hint.categoryId) &&
        hint.keywords.some((kw) => lower.includes(kw))
      ) {
        matchedCategoryId = hint.categoryId;
        break;
      }
    }
  }

  if (!matchedCategoryId) {
    matchedCategoryId = availableIds.has('cat-other')
      ? 'cat-other'
      : categories[0]?.id || 'cat-other';
  }

  const cleanedNote = trimmed
    .replace(/(?:₹|rs\.?|inr)\s*\d+(?:\.\d{1,2})?/gi, '')
    .replace(/\b\d+(?:\.\d{1,2})?\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    amountPaise,
    categoryId: matchedCategoryId,
    note: cleanedNote || trimmed,
    source: 'offline',
  };
}

/**
 * Parses natural-language expense text via Gemini Developer API on explicit user action,
 * caching results by input hash and falling back gracefully to offline regex parsing.
 */
export async function parseNaturalLanguageExpense(
  input: string,
  categories: Category[]
): Promise<ParsedExpenseResult> {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new AiServiceError('INVALID_FILE', 'Enter an expense description first.');
  }

  const featureEnabled = await getAiFeatureEnabled('nlExpense');
  if (!featureEnabled) {
    return parseExpenseOfflineRegex(trimmed, categories);
  }

  const categorySummary = categories
    .map((c) => `${c.id}:${c.name}`)
    .join(', ');

  const cacheKey = await hashInputString(
    `nl-expense:${GEMINI_MODEL}:${trimmed.toLowerCase()}:${categories.map((c) => c.id).join(',')}`
  );

  const prompt = `Parse this hostel expense into JSON. Categories: [${categorySummary}]. Input: "${trimmed}"`;

  try {
    const { data, fromCache } = await generateStructuredJson<{
      amountRupees?: number;
      categoryId?: string;
      note?: string;
    }>({
      cacheKey,
      cacheType: 'nl-expense',
      parts: [{ type: 'text', text: prompt }],
      responseSchema: EXPENSE_SCHEMA,
      maxOutputTokens: 160,
      temperature: 0.1,
      timeoutMs: 20_000,
    });

    const fallback = parseExpenseOfflineRegex(trimmed, categories);
    const amountRupees = Number(data?.amountRupees);
    const amountPaise =
      Number.isFinite(amountRupees) && amountRupees > 0
        ? Math.round(amountRupees * 100)
        : fallback.amountPaise;

    const validIds = new Set(categories.map((c) => c.id));
    const categoryId =
      data?.categoryId && validIds.has(data.categoryId)
        ? data.categoryId
        : fallback.categoryId;

    const note =
      typeof data?.note === 'string' && data.note.trim().length > 0
        ? data.note.trim()
        : fallback.note;

    return {
      amountPaise,
      categoryId,
      note,
      source: fromCache ? 'cache' : 'ai',
    };
  } catch (err) {
    const fallback = parseExpenseOfflineRegex(trimmed, categories);
    return { ...fallback, warning: formatFallbackWarning(err, 'parsed offline') };
  }
}

// ---- Phase 5.2: Weekly Money Coach ----

export interface MoneyCoachInput {
  weeklySpentPaise: number;
  weeklySafeBudgetPaise: number;
  safeDailyPaise: number;
  daysOverSafe: number;
  topCategories: Array<{ name: string; amountPaise: number; pct: number }>;
  lateNightPct: number;
  streakDays: number;
}

export interface MoneyCoachAdvice {
  headline: string;
  diagnosis: string;
  actionTip: string;
  targetSaveRupees: number;
  source: 'ai' | 'cache' | 'offline';
  warning?: string;
}

const MONEY_COACH_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    headline: Schema.string({ description: 'Short punchy 4-8 word coaching headline' }),
    diagnosis: Schema.string({ description: '1-2 sentence insight based on the numbers' }),
    actionTip: Schema.string({ description: 'Concrete hostel-friendly action for this week' }),
    targetSaveRupees: Schema.integer({ description: 'Realistic weekly savings target in INR' }),
  },
});

export function buildLocalMoneyCoach(input: MoneyCoachInput): MoneyCoachAdvice {
  const spentRs = Math.round(input.weeklySpentPaise / 100);
  const budgetRs = Math.round(input.weeklySafeBudgetPaise / 100);
  const top = input.topCategories[0];
  const overBudget = budgetRs > 0 && spentRs > budgetRs;
  const targetSaveRupees = Math.max(
    50,
    Math.round((overBudget ? spentRs - budgetRs : (top?.amountPaise || 0) * 0.2) / 100) || 100
  );

  if (spentRs === 0) {
    return {
      headline: 'Clean slate this week',
      diagnosis: 'No expenses logged in the last 7 days yet.',
      actionTip: 'Log small chai, canteen, or auto rides as you spend to unlock tailored coaching.',
      targetSaveRupees: 0,
      source: 'offline',
    };
  }

  if (overBudget && top) {
    return {
      headline: `Trim ${top.name} to stay on pace`,
      diagnosis: `You spent ₹${spentRs} vs your ₹${budgetRs} 7-day pace. ${top.name} makes up ${Math.round(top.pct)}% of this week's spend.`,
      actionTip:
        input.lateNightPct >= 30
          ? `About ${Math.round(input.lateNightPct)}% happened late night — set a hard cutoff after 9 PM this week.`
          : `Cap ${top.name} outings to save ~₹${targetSaveRupees} over the next 7 days.`,
      targetSaveRupees,
      source: 'offline',
    };
  }

  return {
    headline: `Steady pace · ${input.streakDays}d streak`,
    diagnosis: `You spent ₹${spentRs} in the last 7 days${budgetRs > 0 ? ` against a ₹${budgetRs} weekly pace` : ''}.`,
    actionTip: top
      ? `Watch ${top.name} (${Math.round(top.pct)}% of spend) to protect your daily ₹${Math.round(input.safeDailyPaise / 100)} limit.`
      : 'Keep logging micro-expenses daily to maintain your streak.',
    targetSaveRupees,
    source: 'offline',
  };
}

/**
 * Generates concise weekly spending coaching on explicit user tap using compact local aggregates.
 */
export async function getWeeklyMoneyCoach(
  input: MoneyCoachInput
): Promise<MoneyCoachAdvice> {
  const localFallback = buildLocalMoneyCoach(input);
  const featureEnabled = await getAiFeatureEnabled('moneyCoach');
  if (!featureEnabled) {
    return localFallback;
  }

  const compactSummary = {
    spentRs: Math.round(input.weeklySpentPaise / 100),
    weeklyBudgetRs: Math.round(input.weeklySafeBudgetPaise / 100),
    safeDailyRs: Math.round(input.safeDailyPaise / 100),
    daysOverSafe: input.daysOverSafe,
    lateNightPct: Math.round(input.lateNightPct),
    streakDays: input.streakDays,
    top: input.topCategories.slice(0, 3).map((c) => `${c.name}:${Math.round(c.amountPaise / 100)}`),
  };

  const cacheKey = await hashInputString(
    `money-coach:${GEMINI_MODEL}:${JSON.stringify(compactSummary)}`
  );

  const prompt = `Coach a hostel student on their 7-day spending in INR. Keep advice concise and practical. Stats: ${JSON.stringify(compactSummary)}`;

  try {
    const { data, fromCache } = await generateStructuredJson<{
      headline?: string;
      diagnosis?: string;
      actionTip?: string;
      targetSaveRupees?: number;
    }>({
      cacheKey,
      cacheType: 'money-coach',
      parts: [{ type: 'text', text: prompt }],
      responseSchema: MONEY_COACH_SCHEMA,
      maxOutputTokens: 256,
      temperature: 0.2,
      timeoutMs: 25_000,
    });

    return {
      headline: data.headline?.trim() || localFallback.headline,
      diagnosis: data.diagnosis?.trim() || localFallback.diagnosis,
      actionTip: data.actionTip?.trim() || localFallback.actionTip,
      targetSaveRupees:
        typeof data.targetSaveRupees === 'number' && Number.isFinite(data.targetSaveRupees)
          ? Math.max(0, Math.round(data.targetSaveRupees))
          : localFallback.targetSaveRupees,
      source: fromCache ? 'cache' : 'ai',
    };
  } catch (err) {
    return { ...localFallback, warning: formatFallbackWarning(err, 'showing local summary') };
  }
}

// ---- Phase 5.3: Bunk Advisor (Today Dashboard) ----

export interface BunkAdvisorCourseInput {
  courseCode: string;
  courseName: string;
  hasClassToday: boolean;
  attendancePct: number;
  requiredPct: number;
  canSkip: number;
  mustAttend: number;
  urgentDeadlineSoon: boolean;
}

export interface BunkAdvisorResult {
  recommendation: string;
  safeToSkipCourses: string[];
  mustAttendCourses: string[];
  reasoning: string;
  source: 'ai' | 'cache' | 'offline';
  warning?: string;
}

const BUNK_ADVISOR_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    recommendation: Schema.string({ description: 'Clear 1-sentence recommendation for today' }),
    safeToSkipCourses: Schema.array({ items: Schema.string() }),
    mustAttendCourses: Schema.array({ items: Schema.string() }),
    reasoning: Schema.string({ description: 'Brief 1-2 sentence explanation referencing % buffers' }),
  },
});

export function buildLocalBunkAdvice(
  courses: BunkAdvisorCourseInput[]
): BunkAdvisorResult {
  if (courses.length === 0) {
    return {
      recommendation: 'Add your timetable and mark attendance to unlock bunk safety advice.',
      safeToSkipCourses: [],
      mustAttendCourses: [],
      reasoning: 'No courses or attendance records found yet.',
      source: 'offline',
    };
  }

  const mustAttendCourses: string[] = [];
  const safeToSkipCourses: string[] = [];

  for (const c of courses) {
    const label = c.courseCode || c.courseName;
    if (c.mustAttend > 0 || c.canSkip === 0 || c.urgentDeadlineSoon) {
      mustAttendCourses.push(label);
    } else if (c.canSkip >= 1) {
      safeToSkipCourses.push(`${label} (${c.canSkip} buffer)`);
    }
  }

  const todayPriority = courses.filter((c) => c.hasClassToday && (c.mustAttend > 0 || c.canSkip === 0));
  const recommendation =
    todayPriority.length > 0
      ? `Prioritize attending ${todayPriority.map((c) => c.courseCode || c.courseName).join(', ')} today.`
      : safeToSkipCourses.length > 0
      ? 'Attendance buffers look healthy today — protect borderline courses first.'
      : 'Stay steady on classes today to build your attendance buffer.';

  const reasoning =
    mustAttendCourses.length > 0
      ? `${mustAttendCourses.length} course(s) are at or below cutoff or have a deadline within 48h.`
      : 'All tracked courses meet your target attendance threshold.';

  return {
    recommendation,
    safeToSkipCourses,
    mustAttendCourses,
    reasoning,
    source: 'offline',
  };
}

/**
 * Generates concise Today bunk safety guidance on explicit user action,
 * caching results by compact attendance snapshot hash and falling back locally on offline/quota.
 */
export async function getBunkAdvice(
  courses: BunkAdvisorCourseInput[]
): Promise<BunkAdvisorResult> {
  const localFallback = buildLocalBunkAdvice(courses);
  if (courses.length === 0) {
    return localFallback;
  }

  const featureEnabled = await getAiFeatureEnabled('bunkAdvisor');
  if (!featureEnabled) {
    return localFallback;
  }

  const compact = courses.map((c) => ({
    code: c.courseCode || c.courseName,
    today: c.hasClassToday,
    pct: c.attendancePct,
    req: c.requiredPct,
    skip: c.canSkip,
    need: c.mustAttend,
    due48h: c.urgentDeadlineSoon,
  }));

  const cacheKey = await hashInputString(
    `bunk-advisor:${GEMINI_MODEL}:${JSON.stringify(compact)}`
  );

  const prompt = `Advise a college student on which classes are must-attend vs safe-to-skip today. Keep it concise. Courses: ${JSON.stringify(compact)}`;

  try {
    const { data, fromCache } = await generateStructuredJson<{
      recommendation?: string;
      safeToSkipCourses?: string[];
      mustAttendCourses?: string[];
      reasoning?: string;
    }>({
      cacheKey,
      cacheType: 'bunk-advisor',
      parts: [{ type: 'text', text: prompt }],
      responseSchema: BUNK_ADVISOR_SCHEMA,
      maxOutputTokens: 220,
      temperature: 0.15,
      timeoutMs: 25_000,
    });

    return {
      recommendation: data.recommendation?.trim() || localFallback.recommendation,
      safeToSkipCourses: Array.isArray(data.safeToSkipCourses)
        ? data.safeToSkipCourses.map((s) => String(s).trim()).filter(Boolean)
        : localFallback.safeToSkipCourses,
      mustAttendCourses: Array.isArray(data.mustAttendCourses)
        ? data.mustAttendCourses.map((s) => String(s).trim()).filter(Boolean)
        : localFallback.mustAttendCourses,
      reasoning: data.reasoning?.trim() || localFallback.reasoning,
      source: fromCache ? 'cache' : 'ai',
    };
  } catch (err) {
    return { ...localFallback, warning: formatFallbackWarning(err, 'showing local bunk math') };
  }
}
