/**
 * Server-side extraction handler using vision-capable LLM (Google Gemini API with Anthropic fallback)
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as zlib from 'node:zlib';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface ExtractRequest {
  tab: 'classes' | 'deadlines' | 'exams' | 'tasks' | 'habits' | 'notes';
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

const DEBUG_LOGS = true;

function getApiKey(): string | undefined {
  const fromEnv =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.VISION_API_KEY ||
    process.env.ANTHROPIC_API_KEY;
  if (fromEnv) return fromEnv;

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
          return match[1].trim();
        }
      }
    }
  } catch {
    // ignore
  }
  return undefined;
}

function logDebug(stage: string, data: any) {
  if (DEBUG_LOGS) {
    const formatted = typeof data === 'object' ? JSON.stringify(data, null, 2) : data;
    console.log(`\n======================================================`);
    console.log(`[EXTRACTION PIPELINE] ${stage}:`);
    console.log(formatted);
    console.log(`======================================================\n`);
  }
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

/**
 * Normalizes day string to standard MON|TUE|WED|THU|FRI|SAT
 */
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

/**
 * Normalizes time string to 24-hour HH:MM format
 */
function normalizeTime(timeStr: any, defaultTime = '09:00'): string {
  if (!timeStr) return defaultTime;
  let s = String(timeStr).trim().toUpperCase();

  // If format is like "9", "09", "9-10"
  if (/^\d{1,2}$/.test(s)) {
    const h = parseInt(s, 10);
    return `${h.toString().padStart(2, '0')}:00`;
  }

  // Handle AM/PM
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

/**
 * Validates and sanitizes classes extraction output
 */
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

    // Skip breaks, lunch, recess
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
- Grids with Days as columns and Periods/Time slots as rows.
- Grids with Periods/Time slots as columns and Days as rows.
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
1. Convert all times to standard 24-hour format "HH:MM". If a period header says "9 - 10" or "9 to 10", resolve it to "09:00" and "10:00". If "2-3", resolve to "14:00" and "15:00".
2. Never invent classes that are not in the document.
3. Use null for unknown room or faculty.
4. Output pure JSON only. No markdown formatting, no explanations.`;

const TAB_SYSTEM_PROMPTS: Record<string, string> = {
  classes: TIMETABLE_SYSTEM_PROMPT,

  deadlines: `You are an expert academic deadline and assignment tracker.
Analyze this syllabus, assignment brief, or coursework document.
Extract all assignments, lab submissions, homework, and deadlines. Return ONLY a valid JSON object matching this schema:
{
  "classes": [],
  "items": [
    {
      "title": "B+ Tree Indexing Implementation",
      "courseCode": "CS301",
      "dueDate": "2026-11-20", // YYYY-MM-DD
      "dueTime": "23:59", // 24-hr format HH:MM
      "weightPct": 10,
      "description": "Submit zip file on college portal"
    }
  ]
}
Return ONLY pure JSON.`,

  exams: `You are an examination schedule extractor.
Analyze this exam schedule, datesheet, or university notice.
Extract all exams, midterms, finals, vivas, and quizzes. Return ONLY a valid JSON object matching this schema:
{
  "classes": [],
  "items": [
    {
      "title": "DBMS Mid-Semester Exam",
      "courseCode": "CS301",
      "type": "midsem", // "quiz" | "midsem" | "endsem" | "viva" | "lab"
      "date": "2026-11-25", // YYYY-MM-DD
      "time": "14:00", // 24-hr format HH:MM
      "durationMin": 120,
      "venue": "Examination Hall 3",
      "seat": "Desk 14",
      "syllabus": ["Normalization", "Indexing", "Transactions"]
    }
  ]
}
Return ONLY pure JSON.`,

  tasks: `You are an expert to-do list and task extractor capable of parsing typed or handwritten lists.
Extract all actionable task items. Return ONLY a valid JSON object matching this schema:
{
  "classes": [],
  "items": [
    {
      "title": "Complete Chapter 4 Problem Set",
      "priority": "high", // "none" | "low" | "med" | "high"
      "dueDate": "2026-11-18", // optional YYYY-MM-DD
      "dueTime": "18:00", // optional HH:MM
      "tags": ["college", "math"]
    }
  ]
}
Return ONLY pure JSON.`,

  habits: `You are a habit, routine, and discipline extractor.
Extract all personal habits and routine items. Return ONLY a valid JSON object matching this schema:
{
  "classes": [],
  "items": [
    {
      "name": "Drink 3L Water",
      "frequency": "daily",
      "timesPerWeek": 7,
      "kind": "count",
      "target": 3,
      "unit": "L"
    }
  ]
}
Return ONLY pure JSON.`,

  notes: `You are an intelligent lecture and document transcriber.
Transcribe the notes, slide, whiteboard, or document into structured markdown.
Extract a concise title, markdown body, and relevant tags. Return ONLY a valid JSON object matching this schema:
{
  "classes": [],
  "items": [
    {
      "title": "Lecture Summary",
      "body": "# Notes\\n\\nKey lecture points.",
      "tags": ["lecture", "study"]
    }
  ]
}
Return ONLY pure JSON.`,
};

export async function handleExtractRequest(req: IncomingMessage, res: ServerResponse) {
  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
  });

  req.on('end', async () => {
    try {
      const data: ExtractRequest = JSON.parse(body);
      const { tab, fileBase64, mimeType, fileName } = data;

      logDebug('Stage 1: File Received', {
        tab,
        fileName,
        mimeType,
        base64Length: fileBase64?.length || 0,
      });

      if (!tab || !fileBase64 || !mimeType) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Missing required fields: tab, fileBase64, mimeType' }));
        return;
      }

      // Clean base64 data if it contains a data URL prefix
      const cleanBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
      const buffer = Buffer.from(cleanBase64, 'base64');

      logDebug('Stage 2: File Buffer Created', {
        bufferSizeBytes: buffer.length,
        approxMB: (buffer.length / (1024 * 1024)).toFixed(2),
      });

      // Check file size (max 10MB)
      if (buffer.length > 10 * 1024 * 1024) {
        res.statusCode = 413;
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            error: `File is too large (${(buffer.length / (1024 * 1024)).toFixed(1)} MB). Please upload a file under 10 MB.`,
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

      // Determine active API key
      const geminiKey = getApiKey();

      const systemPrompt = TAB_SYSTEM_PROMPTS[tab] || TAB_SYSTEM_PROMPTS.classes;

      // ==========================================
      // STAGE 3: Call LLM (Gemini API preferred)
      // ==========================================
      if (geminiKey) {
        logDebug('Stage 3: Preparing Gemini API Call', {
          model: 'gemini-3.5-flash',
          keyPrefix: geminiKey.substring(0, 6) + '...',
          isDocx,
          targetTab: tab,
        });

        const callGemini = async (modelName: string, promptText: string) => {
          const parts: any[] = [];

          if (isDocx && docxExtractedText) {
            parts.push({
              text: `DOCUMENT CONTENT (extracted from ${fileName || 'timetable.docx'}):\n\n${docxExtractedText}\n\n${promptText}`,
            });
          } else {
            // Multimodal image / PDF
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

          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`;

          return fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(30000),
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
          // Attempt with primary model gemini-3.5-flash
          let geminiRes = await callGemini('gemini-3.5-flash', systemPrompt);

          // If 404/model unavailable, fallback to gemini-3.5-flash-lite
          if (!geminiRes.ok && geminiRes.status === 404) {
            logDebug('Stage 3: Fallback to gemini-3.5-flash-lite', { status: geminiRes.status });
            geminiRes = await callGemini('gemini-3.5-flash-lite', systemPrompt);
          }

          if (!geminiRes.ok) {
            const errText = await geminiRes.text();
            logDebug('Stage 3 Error: Gemini API rejected request', {
              status: geminiRes.status,
              error: errText,
            });
            throw new Error(`Gemini API Error (HTTP ${geminiRes.status}): ${errText}`);
          }

          const geminiData = (await geminiRes.json()) as any;
          const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '';

          logDebug('Stage 4: Raw LLM Response Received', {
            rawTextLength: rawText.length,
            rawTextSnippet: rawText.substring(0, 300),
          });

          // ==========================================
          // STAGE 5: Parse JSON Response
          // ==========================================
          let parsed: any = null;
          try {
            // Strip any code fences if present
            const cleanJson = rawText.replace(/```json/g, '').replace(/```/g, '').trim();
            parsed = JSON.parse(cleanJson);
          } catch (parseErr: any) {
            logDebug('Stage 5 Warning: JSON parse failed, retrying with strict instruction', {
              parseErr: parseErr.message,
            });

            // Single retry with stricter prompt
            const retryRes = await callGemini(
              'gemini-3.5-flash',
              `${systemPrompt}\n\nIMPORTANT: Your previous output had a JSON syntax error. Return ONLY valid, parseable JSON matching the exact schema.`
            );
            if (retryRes.ok) {
              const retryData = (await retryRes.json()) as any;
              const retryText = retryData.candidates?.[0]?.content?.parts?.[0]?.text || '';
              const retryClean = retryText.replace(/```json/g, '').replace(/```/g, '').trim();
              parsed = JSON.parse(retryClean);
            }
          }

          logDebug('Stage 5: Parsed JSON', parsed);

          // ==========================================
          // STAGE 6: Validation & Schema Mapping
          // ==========================================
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
                items: validatedClasses, // Provide both keys for compatibility
                provider: 'gemini',
              })
            );
            return;
          } else {
            // Other tabs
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
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: `AI Vision Extraction failed: ${apiError?.message || 'Network error connecting to Vision API.'}`,
            })
          );
          return;
        }
      }

      // No API key configured
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          error:
            'No Vision API key configured. Please set GEMINI_API_KEY in your .env file to enable live timetable extraction.',
        })
      );
    } catch (err: any) {
      logDebug('Pipeline Fatal Error', err?.message || err);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: err?.message || 'Internal server error processing document.' }));
    }
  });
}
