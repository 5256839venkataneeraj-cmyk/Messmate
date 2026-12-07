import {
  getGenerativeModel,
  Schema,
  type ObjectSchema,
  type Part,
} from 'firebase/ai';
import { getFirebaseAI } from '../firebase';
import {
  getAiEnabled,
  getAiUsageToday,
  getCachedAiResult,
  incrementAiUsage,
  setCachedAiResult,
} from '../../db';
import type {
  ClassType,
  ExamType,
  ExtractionType,
  HabitKind,
  HabitSchedule,
  NoteKind,
  TaskPriority,
} from '../../db/schema';

/**
 * Single model constant for all client-side Gemini Developer API calls (free Spark tier).
 */
export const GEMINI_MODEL = 'gemini-2.5-flash';

const DEFAULT_TIMEOUT_MS = 45_000;
const MAX_INLINE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_IMAGE_DIMENSION_PX = 1600;

export type AiErrorCode =
  | 'OFFLINE'
  | 'AI_DISABLED'
  | 'NOT_CONFIGURED'
  | 'DAILY_CAP'
  | 'QUOTA_EXCEEDED'
  | 'APP_CHECK'
  | 'TIMEOUT'
  | 'INVALID_FILE'
  | 'EXTRACTION_FAILED';

export class AiServiceError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
  }
}

export type WeekdayCode = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';

export interface ExtractedClassItem {
  day: WeekdayCode;
  subject: string;
  startTime: string;
  endTime: string;
  room: string | null;
  faculty: string | null;
  type: ClassType;
}

export interface ExtractedDeadlineItem {
  title: string;
  courseCode: string;
  dueDate: string;
  dueTime: string;
  weightPct?: number;
  description?: string;
}

export interface ExtractedExamItem {
  title: string;
  courseCode: string;
  type: ExamType;
  date: string;
  time: string;
  durationMin: number;
  venue: string;
  seat?: string;
  syllabus: string[];
}

export interface ExtractedTaskItem {
  title: string;
  priority: TaskPriority;
  dueDate?: string;
  dueTime?: string;
  tags: string[];
}

export interface ExtractedHabitItem {
  name: string;
  frequency: HabitSchedule['type'];
  timesPerWeek?: number;
  kind: HabitKind;
  target?: number;
  unit?: string;
}

export interface ExtractedNoteItem {
  title: string;
  body: string;
  kind: NoteKind;
  tags: string[];
}

export interface ExtractionResultMap {
  classes: ExtractedClassItem[];
  deadlines: ExtractedDeadlineItem[];
  exams: ExtractedExamItem[];
  tasks: ExtractedTaskItem[];
  habits: ExtractedHabitItem[];
  notes: ExtractedNoteItem[];
}

export interface PreparedFilePayload {
  kind: 'inline' | 'text';
  mimeType: string;
  base64Data?: string;
  dataUrl?: string;
  extractedText?: string;
  cacheDigestInput: string;
}

// ---- Response Schemas (reusing schema.ts enums/shapes) ----

const CLASSES_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    items: Schema.array({
      items: Schema.object({
        properties: {
          day: Schema.enumString({ enum: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] }),
          subject: Schema.string(),
          startTime: Schema.string({ description: '24h HH:MM' }),
          endTime: Schema.string({ description: '24h HH:MM' }),
          room: Schema.string(),
          faculty: Schema.string(),
          type: Schema.enumString({ enum: ['lecture', 'lab', 'tutorial'] }),
        },
        optionalProperties: ['room', 'faculty', 'type'],
      }),
    }),
  },
});

const DEADLINES_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    items: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string(),
          courseCode: Schema.string(),
          dueDate: Schema.string({ description: 'YYYY-MM-DD' }),
          dueTime: Schema.string({ description: '24h HH:MM' }),
          weightPct: Schema.number(),
          description: Schema.string(),
        },
        optionalProperties: ['courseCode', 'dueTime', 'weightPct', 'description'],
      }),
    }),
  },
});

const EXAMS_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    items: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string(),
          courseCode: Schema.string(),
          type: Schema.enumString({ enum: ['quiz', 'midsem', 'endsem', 'viva', 'lab'] }),
          date: Schema.string({ description: 'YYYY-MM-DD' }),
          time: Schema.string({ description: '24h HH:MM' }),
          durationMin: Schema.integer(),
          venue: Schema.string(),
          seat: Schema.string(),
          syllabus: Schema.array({ items: Schema.string() }),
        },
        optionalProperties: ['courseCode', 'time', 'durationMin', 'venue', 'seat', 'syllabus'],
      }),
    }),
  },
});

const TASKS_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    items: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string(),
          priority: Schema.enumString({ enum: ['none', 'low', 'med', 'high'] }),
          dueDate: Schema.string({ description: 'YYYY-MM-DD' }),
          dueTime: Schema.string({ description: '24h HH:MM' }),
          tags: Schema.array({ items: Schema.string() }),
        },
        optionalProperties: ['priority', 'dueDate', 'dueTime', 'tags'],
      }),
    }),
  },
});

const HABITS_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    items: Schema.array({
      items: Schema.object({
        properties: {
          name: Schema.string(),
          frequency: Schema.enumString({ enum: ['daily', 'weekdays', 'specific_days', 'times_per_week'] }),
          timesPerWeek: Schema.integer(),
          kind: Schema.enumString({ enum: ['check', 'count', 'duration'] }),
          target: Schema.number(),
          unit: Schema.string(),
        },
        optionalProperties: ['timesPerWeek', 'kind', 'target', 'unit'],
      }),
    }),
  },
});

const NOTES_SCHEMA: ObjectSchema = Schema.object({
  properties: {
    items: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string(),
          body: Schema.string(),
          kind: Schema.enumString({ enum: ['note', 'checklist', 'idea'] }),
          tags: Schema.array({ items: Schema.string() }),
        },
        optionalProperties: ['kind', 'tags'],
      }),
    }),
  },
});

const EXTRACTION_CONFIG: Record<
  ExtractionType,
  { schema: ObjectSchema; prompt: string; maxOutputTokens: number }
> = {
  classes: {
    schema: CLASSES_SCHEMA,
    prompt:
      'Extract all scheduled classes/labs from this timetable. Skip lunch/breaks. Convert times to 24h HH:MM and days to MON-SUN.',
    maxOutputTokens: 2048,
  },
  deadlines: {
    schema: DEADLINES_SCHEMA,
    prompt:
      'Extract assignments/deadlines with title, courseCode, dueDate (YYYY-MM-DD), dueTime (HH:MM), weightPct, and description.',
    maxOutputTokens: 1536,
  },
  exams: {
    schema: EXAMS_SCHEMA,
    prompt:
      'Extract exam schedule items with title, courseCode, type (quiz/midsem/endsem/viva/lab), date (YYYY-MM-DD), time (HH:MM), durationMin, venue, seat, syllabus topics.',
    maxOutputTokens: 1536,
  },
  tasks: {
    schema: TASKS_SCHEMA,
    prompt:
      'Extract actionable tasks/to-dos with title, priority (none/low/med/high), optional dueDate (YYYY-MM-DD), dueTime (HH:MM), and tags.',
    maxOutputTokens: 1536,
  },
  habits: {
    schema: HABITS_SCHEMA,
    prompt:
      'Extract routines/habits with name, frequency (daily/weekdays/specific_days/times_per_week), kind (check/count/duration), target, and unit.',
    maxOutputTokens: 1024,
  },
  notes: {
    schema: NOTES_SCHEMA,
    prompt:
      'Transcribe and structure the content into concise markdown notes with title, body, kind (note/checklist/idea), and short tags.',
    maxOutputTokens: 2048,
  },
};

// ---- Client-side File Preparation Helpers ----

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new AiServiceError('INVALID_FILE', 'Failed to read file from device.'));
    reader.readAsDataURL(file);
  });
}

function resizeDataUrlIfNeeded(dataUrl: string, mimeType: string): Promise<string> {
  return new Promise((resolve) => {
    if (!mimeType.startsWith('image/') || typeof Image === 'undefined') {
      resolve(dataUrl);
      return;
    }

    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width <= MAX_IMAGE_DIMENSION_PX && height <= MAX_IMAGE_DIMENSION_PX) {
        resolve(dataUrl);
        return;
      }

      if (width > height) {
        height = Math.round((height * MAX_IMAGE_DIMENSION_PX) / width);
        width = MAX_IMAGE_DIMENSION_PX;
      } else {
        width = Math.round((width * MAX_IMAGE_DIMENSION_PX) / height);
        height = MAX_IMAGE_DIMENSION_PX;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new AiServiceError(
      'INVALID_FILE',
      'DOCX decompression is not supported in this browser. Please upload a PDF or image.'
    );
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Extracts plain text from a DOCX file client-side by reading word/document.xml from the ZIP container.
 */
export async function extractTextFromDocxFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8');

  let offset = 0;
  while (offset <= bytes.length - 30) {
    // ZIP local file header signature 0x04034b50
    if (view.getUint32(offset, true) === 0x04034b50) {
      const compressionMethod = view.getUint16(offset + 8, true);
      const compressedSize = view.getUint32(offset + 18, true);
      const fileNameLength = view.getUint16(offset + 26, true);
      const extraFieldLength = view.getUint16(offset + 28, true);
      const nameStart = offset + 30;
      const dataStart = nameStart + fileNameLength + extraFieldLength;

      if (dataStart > bytes.length) break;

      const entryName = decoder.decode(bytes.subarray(nameStart, nameStart + fileNameLength));

      if (entryName === 'word/document.xml') {
        const end = compressedSize > 0 ? Math.min(bytes.length, dataStart + compressedSize) : bytes.length;
        const entryBytes = bytes.subarray(dataStart, end);

        let xmlBytes: Uint8Array;
        if (compressionMethod === 0) {
          xmlBytes = entryBytes;
        } else if (compressionMethod === 8) {
          xmlBytes = await inflateRawBytes(entryBytes);
        } else {
          throw new AiServiceError(
            'INVALID_FILE',
            'Unsupported DOCX compression format. Please upload as PDF or image.'
          );
        }

        const xml = decoder.decode(xmlBytes);
        const parser = typeof DOMParser !== 'undefined' ? new DOMParser() : null;
        if (parser) {
          const doc = parser.parseFromString(xml, 'application/xml');
          const paragraphs = Array.from(doc.getElementsByTagName('w:p'));
          if (paragraphs.length > 0) {
            const lines = paragraphs
              .map((p) =>
                Array.from(p.getElementsByTagName('w:t'))
                  .map((t) => t.textContent || '')
                  .join('')
                  .trim()
              )
              .filter(Boolean);
            if (lines.length > 0) return lines.join('\n');
          }
        }

        const matches = xml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
        return matches.map((m) => m.replace(/<[^>]+>/g, '')).join(' ').trim();
      }

      offset = compressedSize > 0 ? dataStart + compressedSize : offset + 1;
    } else {
      offset++;
    }
  }

  throw new AiServiceError(
    'INVALID_FILE',
    'Could not read text from this DOCX file. Please upload a PDF or image.'
  );
}

/**
 * Prepares an image (resized to max 1600px), PDF (inline base64), or DOCX (extracted text) for Gemini.
 * Never logs file contents.
 */
export async function prepareFileForAI(file: File): Promise<PreparedFilePayload> {
  if (file.size > MAX_INLINE_FILE_BYTES) {
    throw new AiServiceError(
      'INVALID_FILE',
      'File exceeds 10 MB limit. Please upload a smaller image or PDF.'
    );
  }

  const lowerName = file.name.toLowerCase();
  const isDocx =
    file.type.includes('wordprocessingml') || lowerName.endsWith('.docx');
  const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lowerName);

  if (isDocx) {
    const text = await extractTextFromDocxFile(file);
    if (!text.trim()) {
      throw new AiServiceError(
        'INVALID_FILE',
        'No readable text found in this DOCX file. Try uploading a PDF or image.'
      );
    }
    const trimmed = text.slice(0, 24_000);
    return {
      kind: 'text',
      mimeType: 'text/plain',
      extractedText: trimmed,
      cacheDigestInput: trimmed,
    };
  }

  if (!isPdf && !isImage) {
    throw new AiServiceError(
      'INVALID_FILE',
      'Unsupported file type. Upload an image (PNG/JPG/WEBP), PDF, or DOCX.'
    );
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const rawMime = file.type || (isPdf ? 'application/pdf' : 'image/jpeg');
  const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const finalDataUrl = isImage
    ? await resizeDataUrlIfNeeded(rawDataUrl, normalizedMime)
    : rawDataUrl;

  const commaIndex = finalDataUrl.indexOf(',');
  const base64Data = commaIndex >= 0 ? finalDataUrl.slice(commaIndex + 1) : finalDataUrl;
  const finalMime =
    isImage && finalDataUrl.startsWith('data:image/jpeg') ? 'image/jpeg' : normalizedMime;

  return {
    kind: 'inline',
    mimeType: finalMime,
    base64Data,
    dataUrl: finalDataUrl,
    cacheDigestInput: `${finalMime}:${base64Data}`,
  };
}

// ---- Hashing & Validation Helpers ----

export async function hashInputString(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // Deterministic fallback when crypto.subtle is unavailable (e.g. non-HTTPS dev context)
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x01000193);
  }
  return `${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`;
}

function normalizeWeekday(val: unknown): WeekdayCode {
  const s = String(val || '').toUpperCase().trim();
  if (s.startsWith('MON') || s === '1') return 'MON';
  if (s.startsWith('TUE') || s === '2') return 'TUE';
  if (s.startsWith('WED') || s === '3') return 'WED';
  if (s.startsWith('THU') || s === '4') return 'THU';
  if (s.startsWith('FRI') || s === '5') return 'FRI';
  if (s.startsWith('SAT') || s === '6') return 'SAT';
  if (s.startsWith('SUN') || s === '0' || s === '7') return 'SUN';
  return 'MON';
}

function normalizeTime24(val: unknown, fallback: string): string {
  if (!val) return fallback;
  let s = String(val).trim().toUpperCase();
  if (/^\d{1,2}$/.test(s)) {
    const h = Math.min(23, Math.max(0, parseInt(s, 10) || 0));
    return `${String(h).padStart(2, '0')}:00`;
  }
  const isPM = s.includes('PM');
  const isAM = s.includes('AM');
  s = s.replace(/(AM|PM)/g, '').trim();
  const parts = s.split(/[:.]/);
  if (parts.length >= 1) {
    let h = parseInt(parts[0], 10);
    const m = parts.length > 1 ? parseInt(parts[1], 10) || 0 : 0;
    if (!Number.isNaN(h)) {
      if (isPM && h < 12) h += 12;
      if (isAM && h === 12) h = 0;
      h = Math.min(23, Math.max(0, h));
      const mm = Math.min(59, Math.max(0, m));
      return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }
  return fallback;
}

function normalizeDateISO(val: unknown, fallback = ''): string {
  if (!val) return fallback;
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return fallback;
}

function validateExtractedItems<T extends ExtractionType>(
  type: T,
  raw: unknown
): ExtractionResultMap[T] {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawList = Array.isArray(obj.items)
    ? obj.items
    : Array.isArray(obj.classes)
    ? obj.classes
    : Array.isArray(raw)
    ? raw
    : [];

  if (type === 'classes') {
    const out: ExtractedClassItem[] = [];
    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Record<string, unknown>;
      const subject = String(r.subject || r.courseName || r.courseCode || '').trim();
      if (!subject) continue;
      const lower = subject.toLowerCase();
      if (
        lower.includes('lunch') ||
        lower.includes('recess') ||
        lower.includes('break') ||
        lower.includes('interval')
      ) {
        continue;
      }
      const rawType = String(r.type || 'lecture').toLowerCase();
      const classType: ClassType =
        rawType === 'lab' || rawType === 'tutorial' ? rawType : 'lecture';

      out.push({
        day: normalizeWeekday(r.day ?? r.dayOfWeek),
        subject,
        startTime: normalizeTime24(r.startTime, '09:00'),
        endTime: normalizeTime24(r.endTime, '10:00'),
        room: r.room ? String(r.room).trim() : null,
        faculty: r.faculty ? String(r.faculty).trim() : null,
        type: classType,
      });
    }
    return out as ExtractionResultMap[T];
  }

  if (type === 'deadlines') {
    const defaultDate = new Date(Date.now() + 86_400_000).toISOString().split('T')[0];
    const out: ExtractedDeadlineItem[] = [];
    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Record<string, unknown>;
      const title = String(r.title || '').trim();
      if (!title) continue;
      const weight = Number(r.weightPct);
      out.push({
        title,
        courseCode: String(r.courseCode || 'GEN').trim().toUpperCase(),
        dueDate: normalizeDateISO(r.dueDate, defaultDate),
        dueTime: normalizeTime24(r.dueTime, '23:59'),
        weightPct: Number.isFinite(weight) && weight > 0 ? weight : undefined,
        description: r.description ? String(r.description).trim() : undefined,
      });
    }
    return out as ExtractionResultMap[T];
  }

  if (type === 'exams') {
    const defaultDate = new Date(Date.now() + 7 * 86_400_000).toISOString().split('T')[0];
    const validTypes: ExamType[] = ['quiz', 'midsem', 'endsem', 'viva', 'lab'];
    const out: ExtractedExamItem[] = [];
    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Record<string, unknown>;
      const title = String(r.title || '').trim();
      if (!title) continue;
      const rawType = String(r.type || 'midsem').toLowerCase() as ExamType;
      const examType: ExamType = validTypes.includes(rawType) ? rawType : 'midsem';
      const dur = Number(r.durationMin);
      const syllabus = Array.isArray(r.syllabus)
        ? r.syllabus.map((s) => String(s).trim()).filter(Boolean)
        : [];
      out.push({
        title,
        courseCode: String(r.courseCode || 'GEN').trim().toUpperCase(),
        type: examType,
        date: normalizeDateISO(r.date, defaultDate),
        time: normalizeTime24(r.time, '10:00'),
        durationMin: Number.isFinite(dur) && dur > 0 ? Math.round(dur) : 120,
        venue: r.venue ? String(r.venue).trim() : 'TBA',
        seat: r.seat ? String(r.seat).trim() : undefined,
        syllabus,
      });
    }
    return out as ExtractionResultMap[T];
  }

  if (type === 'tasks') {
    const validPriorities: TaskPriority[] = ['none', 'low', 'med', 'high'];
    const out: ExtractedTaskItem[] = [];
    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Record<string, unknown>;
      const title = String(r.title || '').trim();
      if (!title) continue;
      const rawP = String(r.priority || 'none').toLowerCase() as TaskPriority;
      const priority: TaskPriority = validPriorities.includes(rawP) ? rawP : 'none';
      const dueDate = normalizeDateISO(r.dueDate, '');
      const dueTime = r.dueTime ? normalizeTime24(r.dueTime, '') : undefined;
      const tags = Array.isArray(r.tags)
        ? r.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
        : [];
      out.push({
        title,
        priority,
        dueDate: dueDate || undefined,
        dueTime: dueTime || undefined,
        tags,
      });
    }
    return out as ExtractionResultMap[T];
  }

  if (type === 'habits') {
    const validFreqs: HabitSchedule['type'][] = [
      'daily',
      'weekdays',
      'specific_days',
      'times_per_week',
    ];
    const validKinds: HabitKind[] = ['check', 'count', 'duration'];
    const out: ExtractedHabitItem[] = [];
    for (const entry of rawList) {
      if (!entry || typeof entry !== 'object') continue;
      const r = entry as Record<string, unknown>;
      const name = String(r.name || '').trim();
      if (!name) continue;
      const rawFreq = String(r.frequency || 'daily') as HabitSchedule['type'];
      const frequency = validFreqs.includes(rawFreq) ? rawFreq : 'daily';
      const rawKind = String(r.kind || 'check') as HabitKind;
      const kind = validKinds.includes(rawKind) ? rawKind : 'check';
      const target = Number(r.target);
      const tpw = Number(r.timesPerWeek);
      out.push({
        name,
        frequency,
        timesPerWeek: Number.isFinite(tpw) && tpw > 0 ? Math.round(tpw) : undefined,
        kind,
        target: Number.isFinite(target) && target > 0 ? target : 1,
        unit: r.unit ? String(r.unit).trim() : 'times',
      });
    }
    return out as ExtractionResultMap[T];
  }

  // notes
  const validNoteKinds: NoteKind[] = ['note', 'checklist', 'idea'];
  const out: ExtractedNoteItem[] = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const r = entry as Record<string, unknown>;
    const body = String(r.body || '').trim();
    const title = String(r.title || '').trim() || (body ? body.slice(0, 40) : '');
    if (!title && !body) continue;
    const rawKind = String(r.kind || 'note') as NoteKind;
    const kind = validNoteKinds.includes(rawKind) ? rawKind : 'note';
    const tags = Array.isArray(r.tags)
      ? r.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean)
      : [];
    out.push({ title, body, kind, tags });
  }
  return out as ExtractionResultMap[T];
}

// ---- Error Mapping & Retry Guards ----

function mapUnknownToAiError(err: unknown): AiServiceError {
  if (err instanceof AiServiceError) return err;

  const message =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'AI request failed.';
  const lower = message.toLowerCase();
  const errCode =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '').toLowerCase()
      : '';

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return new AiServiceError(
      'OFFLINE',
      'AI needs internet. Connect to the internet or add items manually.'
    );
  }

  if (
    errCode.includes('app-check') ||
    lower.includes('app check') ||
    lower.includes('appcheck') ||
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('permission-denied')
  ) {
    return new AiServiceError(
      'APP_CHECK',
      'App Check verification failed. Register your debug token or reCAPTCHA v3 key in Firebase Console.'
    );
  }

  if (
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    return new AiServiceError(
      'QUOTA_EXCEEDED',
      'Free AI limit reached, try again later'
    );
  }

  if (
    (err instanceof Error && err.name === 'AbortError') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('aborted')
  ) {
    return new AiServiceError(
      'TIMEOUT',
      'AI request timed out. Try a smaller or clearer file.'
    );
  }

  if (lower.includes('api-not-enabled') || lower.includes('api_not_enabled')) {
    return new AiServiceError(
      'NOT_CONFIGURED',
      'Enable Firebase AI Logic (Gemini Developer API) in Firebase Console first.'
    );
  }

  return new AiServiceError('EXTRACTION_FAILED', message || 'AI extraction failed.');
}

function isRetryableError(err: AiServiceError): boolean {
  return err.code === 'EXTRACTION_FAILED' || err.code === 'TIMEOUT';
}

// ---- Core Shared JSON Generation Wrapper (Quota, Cache, Timeout, Single Retry) ----

export interface StructuredJsonRequest {
  cacheKey: string;
  cacheType: string;
  parts: Part[];
  responseSchema: ObjectSchema;
  maxOutputTokens: number;
  temperature?: number;
  timeoutMs?: number;
}

export async function generateStructuredJson<T>(
  options: StructuredJsonRequest
): Promise<{ data: T; fromCache: boolean }> {
  const aiEnabled = await getAiEnabled();
  if (!aiEnabled) {
    throw new AiServiceError('AI_DISABLED', 'AI features are turned off in Settings.');
  }

  const cached = await getCachedAiResult<T>(options.cacheKey);
  if (cached !== null) {
    return { data: cached, fromCache: true };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new AiServiceError(
      'OFFLINE',
      'AI needs internet. Connect to the internet or add items manually.'
    );
  }

  const usage = await getAiUsageToday();
  if (usage.remaining <= 0) {
    throw new AiServiceError(
      'DAILY_CAP',
      'Free AI limit reached, try again later'
    );
  }

  const ai = getFirebaseAI();
  if (!ai) {
    throw new AiServiceError(
      'NOT_CONFIGURED',
      'Firebase AI Logic is not configured yet. Add VITE_FIREBASE_* variables to .env.'
    );
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const model = getGenerativeModel(
    ai,
    {
      model: GEMINI_MODEL,
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: options.responseSchema,
        maxOutputTokens: options.maxOutputTokens,
        temperature: options.temperature ?? 0.1,
      },
    },
    { timeout: timeoutMs }
  );

  // At most 1 retry for transient failures; never loop and never retry 429/quota/App Check/offline
  const maxAttempts = 2;
  let lastError: AiServiceError | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      await incrementAiUsage();
      const result = await model.generateContent(options.parts, {
        signal: controller.signal,
      });
      const text = result.response.text();
      const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned) as T;
      await setCachedAiResult(options.cacheKey, options.cacheType, parsed);
      return { data: parsed, fromCache: false };
    } catch (rawErr) {
      const mapped = mapUnknownToAiError(rawErr);
      lastError = mapped;
      if (attempt >= maxAttempts || !isRetryableError(mapped)) {
        throw mapped;
      }
      await new Promise((resolve) => setTimeout(resolve, 600));
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError ?? new AiServiceError('EXTRACTION_FAILED', 'AI request failed.');
}

// ---- Public Extraction Entrypoint ----

/**
 * Extracts validated, typed items from an image, PDF, or DOCX file using Gemini via Firebase AI Logic.
 * Results are cached in IndexedDB by SHA-256 input hash so duplicate uploads never trigger repeat API calls.
 */
export async function extractItems<T extends ExtractionType>(
  type: T,
  file: File
): Promise<ExtractionResultMap[T]> {
  const prepared = await prepareFileForAI(file);
  const config = EXTRACTION_CONFIG[type];
  const cacheKey = await hashInputString(`extract:${type}:${GEMINI_MODEL}:${prepared.cacheDigestInput}`);

  const parts: Part[] =
    prepared.kind === 'text'
      ? [
          {
            type: 'text',
            text: `${config.prompt}\n\nDocument text:\n${prepared.extractedText || ''}`,
          },
        ]
      : [
          {
            type: 'inlineData',
            inlineData: {
              mimeType: prepared.mimeType,
              data: prepared.base64Data || '',
            },
          },
          {
            type: 'text',
            text: config.prompt,
          },
        ];

  const { data } = await generateStructuredJson<unknown>({
    cacheKey,
    cacheType: type,
    parts,
    responseSchema: config.schema,
    maxOutputTokens: config.maxOutputTokens,
    temperature: 0.1,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  });

  return validateExtractedItems(type, data);
}
