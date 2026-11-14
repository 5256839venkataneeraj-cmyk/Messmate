/**
 * Server-side extraction handler using vision-capable LLM (Google Gemini API with Anthropic fallback)
 * Handles /api/health, /api/extract-timetable, and /api/extract with full CORS support
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as zlib from 'node:zlib';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface ExtractRequest {
  tab?: 'classes' | 'deadlines' | 'exams' | 'tasks' | 'habits' | 'notes';
  fileBase64: string; // Base64 data (with or without data URL prefix)
  mimeType: string;
  fileName?: string;
}

export interface ExtractedClass {
  day: 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN';
  subject: string;
  startTime: string; // 24-hr HH:MM
  endTime: string;   // 24-hr HH:MM
  room: string | null;
  faculty: string | null;
}

const DEBUG = process.env.DEBUG === 'true' || process.env.VITE_DEBUG === 'true';

function logDebug(stage: string, data: any) {
  if (DEBUG) {
    const formatted = typeof data === 'object' ? JSON.stringify(data, null, 2) : data;
    console.log(`[EXTRACTION PIPELINE] ${stage}:`, formatted);
  }
}

/**
 * Resolves active API key from environment variables or .env file
 */
export function getApiKey(): string | undefined {
  const fromEnv =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.VISION_API_KEY ||
    process.env.ANTHROPIC_API_KEY;
  if (fromEnv && fromEnv.trim().length > 0) return fromEnv.trim();

  try {
    const candidatePaths = [
      path.resolve(process.cwd(), '.env'),
      path.resolve(process.cwd(), 'messmate', '.env'),
      path.resolve(__dirname, '../../.env'),
      'c:/Users/Dell/OneDrive/Pictures/sensor/messmate/.env',
    ];
    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        const text = fs.readFileSync(p, 'utf8');
        const match = text.match(/(?:GEMINI_API_KEY|GOOGLE_API_KEY|VISION_API_KEY|ANTHROPIC_API_KEY)\s*=\s*([^\r\n]+)/);
        if (match && match[1]) {
          const val = match[1].trim();
          if (val) return val;
        }
      }
    }
  } catch {
    // fallback
  }
  return undefined;
}

/**
 * Applies standard CORS headers to response
 */
export function setCorsHeaders(res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
}

/**
 * Extracts plain text from DOCX files by reading word/document.xml
 */
function extractTextFromDocx(buffer: Buffer): string | null {
  try {
    let offset = 0;
    while (offset < buffer.length - 4) {
      if (buffer.readUInt32LE(offset) === 0x04034b50) {
        const compressionMethod = buffer.readUInt16LE(offset + 8);
        const compressedSize = buffer.readUInt32LE(offset + 18);
        const fileNameLength = buffer.readUInt16LE(offset + 26);
        const extraFieldLength = buffer.readUInt16LE(offset + 28);
        const fileName = buffer.toString('utf8', offset + 30, offset + 30 + fileNameLength);
        const dataOffset = offset + 30 + fileNameLength + extraFieldLength;

        if (fileName === 'word/document.xml') {
          const compData = buffer.subarray(dataOffset, dataOffset + compressedSize);
          let xml = '';
          if (compressionMethod === 8) {
            xml = zlib.inflateRawSync(compData).toString('utf8');
          } else if (compressionMethod === 0) {
            xml = compData.toString('utf8');
          }
          const textMatches = xml.match(/<w:t[^>]*>(.*?)<\/w:t>/g) || [];
          return textMatches.map((m) => m.replace(/<[^>]+>/g, '')).join(' ');
        }
        offset = dataOffset + compressedSize;
      } else {
        offset++;
      }
    }
  } catch (err) {
    console.warn('[Docx Parser Warning]:', err);
  }
  return null;
}

function normalizeDay(dayStr: any): 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN' {
  if (!dayStr) return 'MON';
  const s = String(dayStr).toUpperCase().trim();
  if (s.startsWith('MON')) return 'MON';
  if (s.startsWith('TUE')) return 'TUE';
  if (s.startsWith('WED')) return 'WED';
  if (s.startsWith('THU')) return 'THU';
  if (s.startsWith('FRI')) return 'FRI';
  if (s.startsWith('SAT')) return 'SAT';
  if (s.startsWith('SUN')) return 'SUN';
  if (s === '1') return 'MON';
  if (s === '2') return 'TUE';
  if (s === '3') return 'WED';
  if (s === '4') return 'THU';
  if (s === '5') return 'FRI';
  if (s === '6') return 'SAT';
  return 'MON';
}

function normalizeTime(timeStr: any, defaultTime = '09:00'): string {
  if (!timeStr) return defaultTime;
  let s = String(timeStr).trim().toUpperCase();

  if (/^\d{1,2}$/.test(s)) {
    const h = parseInt(s, 10);
    return `${h.toString().padStart(2, '0')}:00`;
  }

  const isPM = s.includes('PM');
  const isAM = s.includes('AM');
  s = s.replace(/(AM|PM)/g, '').trim();

  const parts = s.split(/[:.]/);
  if (parts.length >= 1) {
    let h = parseInt(parts[0], 10) || 0;
    const m = parts.length > 1 ? parseInt(parts[1], 10) || 0 : 0;
    if (isPM && h < 12) h += 12;
    if (isAM && h === 12) h = 0;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
  }

  return defaultTime;
}

function validateClassesOutput(parsed: any): ExtractedClass[] {
  const rawList = Array.isArray(parsed?.classes)
    ? parsed.classes
    : Array.isArray(parsed?.items)
    ? parsed.items
    : [];

  const validated: ExtractedClass[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const subject = (item.subject || item.courseName || item.courseCode || '').trim();
    if (!subject) continue;

    const lowerSub = subject.toLowerCase();
    if (
      lowerSub.includes('lunch') ||
      lowerSub.includes('recess') ||
      lowerSub.includes('break') ||
      lowerSub.includes('interval')
    ) {
      continue;
    }

    const day = normalizeDay(item.day || item.dayOfWeek);
    const startTime = normalizeTime(item.startTime, '09:00');
    const endTime = normalizeTime(item.endTime, '10:00');

    validated.push({
      day,
      subject,
      startTime,
      endTime,
      room: item.room ? String(item.room).trim() : null,
      faculty: item.faculty ? String(item.faculty).trim() : null,
    });
  }

  return validated;
}

const TIMETABLE_SYSTEM_PROMPT = `You are an expert academic timetable and class schedule parser.
Analyze this timetable document/image thoroughly.
Timetables come in varied layouts:
- Standard Grids with Days (Mon-Sat) as columns and Periods as rows, or vice-versa.
- Slot-based matrices (FFCS / VIT / SRM grids): In slot matrices, ONLY extract classes from cells that are highlighted/colored with course codes (e.g. BAMAT205, BACSE104). Ignore unhighlighted empty slot numbers like A1, B2, L1..L90.
- Merged cells spanning multiple periods (e.g. A 2-hour lab or double period must be extracted as a single class with the extended start and end times).
- Break, Lunch, Recess, and Sports/Free slots must be skipped entirely.
- Cells often contain Subject Code, Subject Name, Room Number, and Faculty/Professor in one combined block. Parse them into distinct fields.
- Handwritten, low-contrast, or rotated photos must be deciphered carefully.
- If it's a multi-page PDF, extract all classes across all pages.

Return ONLY a valid JSON object matching this EXACT schema:
{
  "classes": [
    {
      "day": "MON", // Must be one of: "MON", "TUE", "WED", "THU", "FRI", "SAT"
      "subject": "Database Management Systems", // Full course name or code
      "startTime": "09:00", // 24-hour format HH:MM (e.g. 09:00, 14:30)
      "endTime": "10:00", // 24-hour format HH:MM (e.g. 10:00, 16:30)
      "room": "LH-101", // Room or lecture hall, or null if unknown
      "faculty": "Prof. Sharma" // Instructor name, or null if unknown
    }
  ]
}

CRITICAL RULES:
1. Convert all times to standard 24-hour format "HH:MM". If a period header says "9 - 10" or "9 to 10", resolve it to "09:00" and "10:00". If "2-3 PM", resolve to "14:00" and "15:00".
2. Never invent classes that are not in the document.
3. Use null for unknown room or faculty.
4. Output pure JSON only. No markdown formatting, no explanations.`;

const TAB_SYSTEM_PROMPTS: Record<string, string> = {
  classes: TIMETABLE_SYSTEM_PROMPT,
  deadlines: `Extract academic deadlines and assignments. Return JSON: { "classes": [], "items": [{ "title": string, "courseCode": string, "dueDate": "YYYY-MM-DD", "dueTime": "HH:MM", "weightPct": number, "description": string }] }`,
  exams: `Extract exam schedule. Return JSON: { "classes": [], "items": [{ "title": string, "courseCode": string, "type": "midsem"|"endsem"|"quiz", "date": "YYYY-MM-DD", "time": "HH:MM", "durationMin": number, "venue": string, "seat": string, "syllabus": string[] }] }`,
  tasks: `Extract tasks. Return JSON: { "classes": [], "items": [{ "title": string, "priority": "high"|"med"|"low"|"none", "dueDate": "YYYY-MM-DD", "dueTime": "HH:MM", "tags": string[] }] }`,
  habits: `Extract habits. Return JSON: { "classes": [], "items": [{ "name": string, "frequency": "daily"|"weekdays"|"times_per_week", "timesPerWeek": number, "kind": "count"|"duration"|"check", "target": number, "unit": string }] }`,
  notes: `Transcribe into markdown note. Return JSON: { "classes": [], "items": [{ "title": string, "body": string, "tags": string[] }] }`,
};

/**
 * Handles incoming HTTP requests for extraction endpoints
 */
export async function handleExtractRequest(req: IncomingMessage, res: ServerResponse) {
  setCorsHeaders(res);

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  // Handle health check
  const url = req.url || '';
  if (url === '/api/health' || url.endsWith('/health')) {
    const key = getApiKey();
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        status: 'ok',
        uptime: process.uptime(),
        hasKey: Boolean(key),
        provider: 'gemini',
        timestamp: Date.now(),
      })
    );
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: `Method ${req.method} not allowed. Please use POST.` }));
    return;
  }

  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
  });

  req.on('end', async () => {
    try {
      if (!body || body.trim().length === 0) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Request body is empty' }));
        return;
      }

      let data: ExtractRequest;
      try {
        data = JSON.parse(body);
      } catch (parseErr: any) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Invalid JSON request payload: ' + parseErr.message }));
        return;
      }

      const tab = data.tab || 'classes';
      const { fileBase64, mimeType, fileName } = data;

      logDebug('Stage 1: File Received', {
        tab,
        fileName,
        mimeType,
        base64Length: fileBase64?.length || 0,
      });

      if (!fileBase64 || !mimeType) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Missing required fields: fileBase64, mimeType' }));
        return;
      }

      const cleanBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');

      logDebug('Stage 2: File Buffer Created', {
        bufferSizeBytes: buffer.length,
        approxMB: (buffer.length / (1024 * 1024)).toFixed(2),
      });

      // Check file size (max 8MB payload)
      if (buffer.length > 8 * 1024 * 1024) {
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: `File is too large (${(buffer.length / (1024 * 1024)).toFixed(1)} MB). Please upload a file under 8 MB.`,
          })
        );
        return;
      }

      // Check for DOCX format
      const isDocx =
        mimeType.includes('wordprocessingml') ||
        (fileName && fileName.toLowerCase().endsWith('.docx'));

      let docxExtractedText: string | null = null;
      if (isDocx) {
        docxExtractedText = extractTextFromDocx(buffer);
        logDebug('Stage 2.1: DOCX Text Extracted', {
          textLength: docxExtractedText?.length || 0,
          preview: docxExtractedText?.substring(0, 200),
        });
        if (!docxExtractedText || docxExtractedText.trim().length === 0) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: 'Could not extract readable text from this DOCX file. Please upload as PDF or image.',
            })
          );
          return;
        }
      }

      const apiKey = getApiKey();
      if (!apiKey) {
        res.statusCode = 401;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: 'GEMINI_API_KEY is not configured in .env or hosting environment.',
          })
        );
        return;
      }

      const systemPrompt = TAB_SYSTEM_PROMPTS[tab] || TAB_SYSTEM_PROMPTS.classes;

      const callGemini = async (modelName: string, promptText: string, timeoutMs = 60000) => {
        const parts: any[] = [];

        if (isDocx && docxExtractedText) {
          parts.push({
            text: `DOCUMENT CONTENT (extracted from ${fileName || 'timetable.docx'}):\n\n${docxExtractedText}\n\n${promptText}`,
          });
        } else {
          let normalizedMime = mimeType;
          if (mimeType === 'image/jpg') normalizedMime = 'image/jpeg';
          if (!normalizedMime || normalizedMime === 'application/octet-stream') {
            if (fileName?.toLowerCase().endsWith('.pdf')) normalizedMime = 'application/pdf';
            else if (fileName?.toLowerCase().endsWith('.png')) normalizedMime = 'image/png';
            else normalizedMime = 'image/jpeg';
          }

          parts.push({
            inlineData: {
              mimeType: normalizedMime,
              data: cleanBase64,
            },
          });
          parts.push({
            text: promptText,
          });
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

        return fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.1,
              maxOutputTokens: 8192,
            },
          }),
        });
      };

      try {
        let geminiRes: Response | null = null;
        let lastErrorText = '';
        const candidateModels = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-2.5-flash'];

        for (const modelName of candidateModels) {
          try {
            logDebug('Stage 3: Attempting extraction', { model: modelName });
            const res = await callGemini(modelName, systemPrompt, 25000);
            if (res.ok) {
              geminiRes = res;
              break;
            } else {
              lastErrorText = await res.text();
              logDebug(`Stage 3 Warning: ${modelName} returned HTTP ${res.status}`, { error: lastErrorText });
            }
          } catch (modelErr: any) {
            const causeDetail = modelErr.cause ? ` [cause: ${modelErr.cause.code || modelErr.cause.message || modelErr.cause}]` : '';
            lastErrorText = modelErr.message + causeDetail;
            logDebug(`Stage 3 Warning: ${modelName} call failed`, {
              error: modelErr.message,
              cause: modelErr.cause?.message || modelErr.cause?.code || String(modelErr.cause),
            });
          }
        }

        if (!geminiRes || !geminiRes.ok) {
          throw new Error(`Gemini API Error across all models: ${lastErrorText}`);
        }

        const geminiData = (await geminiRes.json()) as any;
        const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '';

        let parsed: any = null;
        try {
          const cleanJson = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
          parsed = JSON.parse(cleanJson);
        } catch (parseErr: any) {
          logDebug('Stage 5 Warning: JSON parse failed, retrying with strict instruction', {
            parseErr: parseErr.message,
          });

          const retryRes = await callGemini(
            'gemini-3.5-flash-lite',
            `${systemPrompt}\n\nIMPORTANT: Return ONLY valid, parseable JSON matching the exact schema without backticks.`,
            30000
          );
          if (retryRes.ok) {
            const retryData = (await retryRes.json()) as any;
            const retryText = retryData.candidates?.[0]?.content?.parts?.[0]?.text || '';
            const retryClean = retryText.replace(/```json/g, '').replace(/```/g, '').trim();
            parsed = JSON.parse(retryClean);
          }
        }

        if (tab === 'classes') {
          const validatedClasses = validateClassesOutput(parsed);
          logDebug('Stage 6: Validation Result (Classes)', {
            extractedCount: validatedClasses.length,
            classes: validatedClasses,
          });

          if (validatedClasses.length === 0) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: true,
                classes: [],
                items: [],
                provider: 'gemini',
                message: "Couldn't find a timetable in this file. Try a clearer or cropped photo.",
              })
            );
            return;
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              classes: validatedClasses,
              items: validatedClasses,
              provider: 'gemini',
            })
          );
          return;
        } else {
          const items = Array.isArray(parsed?.items)
            ? parsed.items
            : Array.isArray(parsed?.classes)
            ? parsed.classes
            : [];

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              success: true,
              items,
              provider: 'gemini',
            })
          );
          return;
        }
      } catch (apiError: any) {
        logDebug('Pipeline Failure during API Execution', apiError?.message || apiError);
        const isTimeout =
          apiError?.name === 'TimeoutError' ||
          (apiError?.message && apiError.message.toLowerCase().includes('timeout'));

        res.statusCode = isTimeout ? 504 : 502;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: isTimeout
              ? 'Extraction timed out after 60 seconds. The server took too long to process. Try a smaller or cropped photo.'
              : `Vision extraction error: ${apiError?.message || 'Failed to connect to Vision API.'}`,
          })
        );
        return;
      }
    } catch (err: any) {
      logDebug('Pipeline Fatal Error', err?.message || err);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err?.message || 'Internal server error processing document.' }));
    }
  });
}
