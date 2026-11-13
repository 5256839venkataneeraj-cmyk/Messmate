/**
 * taskParser.ts – Natural-language task parser for hostel life OS
 * Parses:
 * - date and time from natural text ("fri 5pm", "tomorrow at 10am", "in 3 hours", "today 9pm")
 * - priority tags: !high, !med, !low, !urgent, !none
 * - list/tags: #college, #personal, #exam
 * - clean title with tags and parsed date stripped out
 */
import type { TaskPriority } from '../../../db/schema';

export interface ParsedTask {
  cleanTitle: string;
  dueAt?: number;       // Unix timestamp ms
  hasTime: boolean;
  priority: TaskPriority;
  tags: string[];
}

const WEEKDAY_MAP: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};

export function parseNaturalLanguageTask(input: string, referenceDate: Date = new Date()): ParsedTask {
  let working = input.trim();
  let priority: TaskPriority = 'none';
  const tags: string[] = [];

  // 1. Extract priority (!high, !med, !low, !urgent, !none)
  const priorityRegex = /!(high|med|medium|low|none|urgent)\b/i;
  const pMatch = working.match(priorityRegex);
  if (pMatch) {
    const rawP = pMatch[1].toLowerCase();
    if (rawP === 'high' || rawP === 'urgent') priority = 'high';
    else if (rawP === 'med' || rawP === 'medium') priority = 'med';
    else if (rawP === 'low') priority = 'low';
    working = working.replace(pMatch[0], ' ').trim();
  }

  // 2. Extract tags (#tag)
  const tagMatches = working.match(/#([\w-]+)/g);
  if (tagMatches) {
    tagMatches.forEach(t => {
      tags.push(t.substring(1).toLowerCase());
      working = working.replace(t, ' ').trim();
    });
  }

  // 3. Extract Time (e.g., 5pm, 10:30am, 17:00, at 5pm)
  let parsedHour: number | null = null;
  let parsedMinute: number | null = null;
  let hasTime = false;

  const timeRegex = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i;
  const tMatch = working.match(timeRegex);
  if (tMatch) {
    let h = parseInt(tMatch[1], 10);
    const m = tMatch[2] ? parseInt(tMatch[2], 10) : 0;
    const meridiem = tMatch[3].toLowerCase();

    if (meridiem === 'pm' && h < 12) h += 12;
    if (meridiem === 'am' && h === 12) h = 0;

    parsedHour = h;
    parsedMinute = m;
    hasTime = true;
    working = working.replace(tMatch[0], ' ').trim();
  } else {
    // Check 24-hr time like 17:00
    const time24Regex = /\b(?:at\s+)?(\d{1,2}):(\d{2})\b/;
    const t24Match = working.match(time24Regex);
    if (t24Match) {
      parsedHour = parseInt(t24Match[1], 10);
      parsedMinute = parseInt(t24Match[2], 10);
      hasTime = true;
      working = working.replace(t24Match[0], ' ').trim();
    }
  }

  // 4. Extract Date
  let targetDate = new Date(referenceDate.getTime());
  let dateFound = false;

  // 4a. Check "tomorrow"
  const tomorrowRegex = /\btomorrow\b/i;
  if (tomorrowRegex.test(working)) {
    targetDate.setDate(targetDate.getDate() + 1);
    dateFound = true;
    working = working.replace(tomorrowRegex, ' ').trim();
  }

  // 4b. Check "today"
  const todayRegex = /\btoday\b/i;
  if (!dateFound && todayRegex.test(working)) {
    dateFound = true;
    working = working.replace(todayRegex, ' ').trim();
  }

  // 4c. Check relative "in N days" or "in N hours"
  const relativeDays = /\bin\s+(\d+)\s+days?\b/i;
  const relDMatch = working.match(relativeDays);
  if (!dateFound && relDMatch) {
    const days = parseInt(relDMatch[1], 10);
    targetDate.setDate(targetDate.getDate() + days);
    dateFound = true;
    working = working.replace(relDMatch[0], ' ').trim();
  }

  const relativeHours = /\bin\s+(\d+)\s+hours?\b/i;
  const relHMatch = working.match(relativeHours);
  if (!dateFound && relHMatch) {
    const hours = parseInt(relHMatch[1], 10);
    targetDate.setHours(targetDate.getHours() + hours);
    dateFound = true;
    hasTime = true;
    working = working.replace(relHMatch[0], ' ').trim();
  }

  // 4d. Check weekdays ("fri", "friday", etc.)
  if (!dateFound) {
    const weekdayRegex = /\b(mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b/i;
    const wMatch = working.match(weekdayRegex);
    if (wMatch) {
      const dayTarget = WEEKDAY_MAP[wMatch[1].toLowerCase()];
      if (dayTarget !== undefined) {
        const currentDay = referenceDate.getDay();
        let daysAhead = dayTarget - currentDay;
        if (daysAhead <= 0) {
          daysAhead += 7; // Next occurrence
        }
        targetDate.setDate(referenceDate.getDate() + daysAhead);
        dateFound = true;
        working = working.replace(wMatch[0], ' ').trim();
      }
    }
  }

  // Apply parsed hours/minutes
  if (parsedHour !== null && parsedMinute !== null) {
    targetDate.setHours(parsedHour, parsedMinute, 0, 0);
  } else if (dateFound && !hasTime) {
    // Default to start of day or 9:00 AM if no time specified
    targetDate.setHours(9, 0, 0, 0);
  }

  let dueAt: number | undefined;
  if (dateFound || hasTime) {
    dueAt = targetDate.getTime();
  }

  // Clean trailing spaces and 'at' or 'on'
  const cleanTitle = working
    .replace(/\b(at|on|due)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim() || input.trim();

  return {
    cleanTitle,
    dueAt,
    hasTime,
    priority,
    tags,
  };
}
