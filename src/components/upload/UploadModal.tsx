import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  X,
  FileText,
  AlertCircle,
  Check,
  Plus,
  Trash2,
  Sparkles,
  Paperclip,
  Clock,
  MapPin,
  Calendar,
  AlertTriangle,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import { db, getAiUsageToday, type AiUsageStatus } from '../../db';
import type { FileAttachment, Course, ClassSlot } from '../../db/schema';
import { saveTimetable, validateAndParseTimetableJSON } from '../../features/timetable/lib/timetableStorage';
import { parseNaturalLanguageTask } from '../../features/tasks/lib/taskParser';
import { AiServiceError, extractItems, extractTextFromDocxFile } from '../../lib/ai/gemini';
import { useAppStore } from '../../store/useAppStore';

export type UploadTab = 'classes' | 'deadlines' | 'exams' | 'tasks' | 'habits' | 'notes';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  tab: UploadTab;
  tabTitle: string;
  onSaveSuccess: () => void;
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

/**
 * Resizes an image client-side to maximum 1600px on its longest edge
 */
const resizeImageIfNeeded = (dataUrl: string, mimeType: string): Promise<string> => {
  return new Promise((resolve) => {
    if (!mimeType.startsWith('image/')) {
      return resolve(dataUrl);
    }

    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let width = img.width;
      let height = img.height;

      if (width <= maxDim && height <= maxDim) {
        return resolve(dataUrl);
      }

      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(dataUrl);

      ctx.drawImage(img, 0, 0, width, height);
      const compressed = canvas.toDataURL('image/jpeg', 0.88);
      resolve(compressed);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
};

const dayToWeekdayNumber = (dayStr: any): number => {
  if (typeof dayStr === 'number') return dayStr;
  const s = String(dayStr || '').toUpperCase().trim();
  if (s.startsWith('MON')) return 1;
  if (s.startsWith('TUE')) return 2;
  if (s.startsWith('WED')) return 3;
  if (s.startsWith('THU')) return 4;
  if (s.startsWith('FRI')) return 5;
  if (s.startsWith('SAT')) return 6;
  if (s.startsWith('SUN')) return 0;
  return 1;
};

const weekdayNumberToDay = (num: number): 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN' => {
  switch (num) {
    case 1:
      return 'MON';
    case 2:
      return 'TUE';
    case 3:
      return 'WED';
    case 4:
      return 'THU';
    case 5:
      return 'FRI';
    case 6:
      return 'SAT';
    case 0:
      return 'SUN';
    default:
      return 'MON';
  }
};

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  onClose,
  tab,
  tabTitle,
  onSaveSuccess,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileDataUrl, setFileDataUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<'offline' | 'quota' | 'failed' | null>(null);
  const [zeroResultWarning, setZeroResultWarning] = useState<string | null>(null);
  const [extractedItems, setExtractedItems] = useState<any[]>([]);
  const [keepAttachment, setKeepAttachment] = useState<boolean>(true);
  const [duplicateFlags, setDuplicateFlags] = useState<boolean[]>([]);
  const [existingItems, setExistingItems] = useState<any[]>([]);
  const [aiUsage, setAiUsage] = useState<AiUsageStatus | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load existing records to detect duplicates
  useEffect(() => {
    if (!isOpen) return;
    const loadExisting = async () => {
      try {
        if (tab === 'classes') {
          const slots = await db.classSlots.toArray();
          const courses = await db.courses.toArray();
          setExistingItems(slots.map((s) => ({ ...s, course: courses.find((c) => c.id === s.courseId) })));
        } else if (tab === 'deadlines') {
          const a = await db.assignments.toArray();
          setExistingItems(a);
        } else if (tab === 'exams') {
          const e = await db.exams.toArray();
          setExistingItems(e);
        } else if (tab === 'tasks') {
          const t = await db.tasks.toArray();
          setExistingItems(t.filter((item) => !item.deletedAt));
        } else if (tab === 'habits') {
          const h = await db.habits.toArray();
          setExistingItems(h.filter((item) => !item.archived));
        } else if (tab === 'notes') {
          const n = await db.notes.toArray();
          setExistingItems(n.filter((item) => !item.deletedAt));
        }
      } catch (e) {
        // fallback
      }
    };
    loadExisting();
    getAiUsageToday().then(setAiUsage).catch(() => {});
  }, [isOpen, tab]);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setFile(null);
      setFileDataUrl('');
      setIsLoading(false);
      setError(null);
      setErrorKind(null);
      setZeroResultWarning(null);
      setExtractedItems([]);
      setDuplicateFlags([]);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processFile = async (selectedFile: File) => {
    setError(null);
    setErrorKind(null);
    setZeroResultWarning(null);

    // Validate empty file
    if (!selectedFile || selectedFile.size === 0) {
      setErrorKind('failed');
      setError('The selected file is empty (0 bytes). Please upload a valid document or image.');
      return;
    }

    // Validate size (10 MB limit)
    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      setErrorKind('failed');
      setError(`File size (${(selectedFile.size / (1024 * 1024)).toFixed(1)} MB) exceeds maximum allowed limit of 10 MB.`);
      return;
    }

    const nameLower = selectedFile.name.toLowerCase();
    const isDocx = nameLower.endsWith('.docx') || selectedFile.type.includes('wordprocessingml');
    const isPdf = selectedFile.type === 'application/pdf' || nameLower.endsWith('.pdf');
    const isImage = selectedFile.type.startsWith('image/') || /\.(png|jpe?g|webp|heic|heif)$/i.test(nameLower);
    const isJson = nameLower.endsWith('.json') || selectedFile.type === 'application/json';

    if (!isImage && !isPdf && !isDocx && !isJson) {
      setErrorKind('failed');
      setError('Unsupported file format. Please upload an image (PNG, JPG, WEBP), document (PDF, DOCX), or JSON timetable backup.');
      return;
    }

    // Handle JSON timetable directly on client
    if (isJson) {
      if (tab !== 'classes') {
        setErrorKind('failed');
        setError('JSON file uploads are currently supported for Timetable import.');
        return;
      }
      try {
        setIsLoading(true);
        const text = await selectedFile.text();
        const parsed = validateAndParseTimetableJSON(text);

        const formatMins = (m: number) => {
          const hh = Math.floor(m / 60).toString().padStart(2, '0');
          const mm = (m % 60).toString().padStart(2, '0');
          return `${hh}:${mm}`;
        };

        const items = parsed.slots.map((s) => {
          const course = parsed.courses.find((c) => c.id === s.courseId);
          return {
            day: weekdayNumberToDay(s.weekday),
            dayOfWeek: s.weekday,
            subject: course?.name || course?.code || 'Class',
            courseCode: course?.code || '',
            courseName: course?.name || '',
            startTime: formatMins(s.startMin),
            endTime: formatMins(s.endMin),
            room: s.room || course?.room || '',
            faculty: course?.faculty || '',
            type: s.type,
          };
        });

        setFile(selectedFile);
        setExtractedItems(items);
        setDuplicateFlags(new Array(items.length).fill(false));
      } catch (jsonErr: any) {
        setErrorKind('failed');
        setError(jsonErr?.message || 'Failed to parse JSON timetable file.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    setFile(selectedFile);

    // Preserve existing offline Base64 attachment storage (with 1600px resize for images)
    const reader = new FileReader();
    reader.onload = async (e) => {
      let dataUrl = e.target?.result as string;

      if (isImage) {
        try {
          dataUrl = await resizeImageIfNeeded(dataUrl, selectedFile.type || 'image/jpeg');
        } catch {
          // fallback to raw dataUrl
        }
      }

      setFileDataUrl(dataUrl);
      await runClientExtraction(selectedFile, isDocx);
    };
    reader.onerror = () => {
      setErrorKind('failed');
      setError('Failed to read file from your device. Please try again.');
    };
    reader.readAsDataURL(selectedFile);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const runClientExtraction = async (selectedFile: File, isDocx: boolean) => {
    setIsLoading(true);
    setError(null);
    setErrorKind(null);
    setZeroResultWarning(null);

    try {
      const receivedItems = await extractItems(tab, selectedFile);
      getAiUsageToday().then(setAiUsage).catch(() => {});

      if (!receivedItems || receivedItems.length === 0) {
        setExtractedItems([]);
        setZeroResultWarning(
          "Couldn't detect items in this file. Try a clearer or cropped photo, or add entries manually below."
        );
        return;
      }

      const flags = receivedItems.map((item: any) => checkIsDuplicate(item, existingItems, tab));
      setDuplicateFlags(flags);
      setExtractedItems(receivedItems);
    } catch (err: unknown) {
      getAiUsageToday().then(setAiUsage).catch(() => {});

      if (err instanceof AiServiceError) {
        // Offline regex fallback for DOCX task lists when quota/offline hits
        if (
          tab === 'tasks' &&
          isDocx &&
          (err.code === 'QUOTA_EXCEEDED' || err.code === 'DAILY_CAP' || err.code === 'OFFLINE')
        ) {
          try {
            const docText = await extractTextFromDocxFile(selectedFile);
            const fallbackTasks = docText
              .split(/\r?\n/)
              .map((line) => line.trim())
              .filter((line) => line.length > 2)
              .slice(0, 25)
              .map((line) => {
                const parsed = parseNaturalLanguageTask(line);
                const d = parsed.dueAt ? new Date(parsed.dueAt) : null;
                return {
                  title: parsed.cleanTitle || line,
                  priority: parsed.priority,
                  dueDate: d ? d.toISOString().split('T')[0] : '',
                  dueTime:
                    d && parsed.hasTime
                      ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
                      : '',
                  tags: parsed.tags.length > 0 ? parsed.tags : ['offline'],
                };
              });

            if (fallbackTasks.length > 0) {
              setExtractedItems(fallbackTasks);
              setDuplicateFlags(fallbackTasks.map((item) => checkIsDuplicate(item, existingItems, tab)));
              useAppStore
                .getState()
                .showToast(
                  err.code === 'OFFLINE'
                    ? 'Offline: parsed tasks locally with regex'
                    : 'Free AI limit reached — parsed tasks offline instead'
                );
              return;
            }
          } catch {
            // Fall through to standard error UI
          }
        }

        if (err.code === 'OFFLINE') {
          setErrorKind('offline');
          setError('AI needs internet. Connect to the internet or add items manually below.');
        } else if (err.code === 'QUOTA_EXCEEDED' || err.code === 'DAILY_CAP') {
          setErrorKind('quota');
          setError('Free AI limit reached, try again later');
        } else {
          setErrorKind('failed');
          setError(err.message);
        }
      } else {
        setErrorKind('failed');
        setError(
          err instanceof Error
            ? err.message
            : "Couldn't read this document. Please try a clearer photo or add items manually."
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const checkIsDuplicate = (item: any, existing: any[], currentTab: UploadTab): boolean => {
    if (!existing || existing.length === 0) return false;

    if (currentTab === 'classes') {
      const weekday = dayToWeekdayNumber(item.day || item.dayOfWeek);
      const startMin = parseTimeToMinutes(item.startTime || '09:00');
      return existing.some((s) => s.weekday === weekday && Math.abs(s.startMin - startMin) < 30);
    } else if (currentTab === 'deadlines') {
      return existing.some((a) => (a.title || '').toLowerCase().trim() === (item.title || '').toLowerCase().trim());
    } else if (currentTab === 'exams') {
      return existing.some((e) => (e.title || '').toLowerCase().trim() === (item.title || '').toLowerCase().trim());
    } else if (currentTab === 'tasks') {
      return existing.some((t) => (t.title || '').toLowerCase().trim() === (item.title || '').toLowerCase().trim());
    } else if (currentTab === 'habits') {
      return existing.some((h) => (h.name || '').toLowerCase().trim() === (item.name || '').toLowerCase().trim());
    } else if (currentTab === 'notes') {
      return existing.some((n) => (n.title || '').toLowerCase().trim() === (item.title || '').toLowerCase().trim());
    }
    return false;
  };

  const parseTimeToMinutes = (timeStr: string): number => {
    const [h, m] = (timeStr || '09:00').split(':').map((v) => parseInt(v, 10) || 0);
    return h * 60 + m;
  };

  const handleUpdateItem = (index: number, field: string, value: any) => {
    setExtractedItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleDeleteItem = (index: number) => {
    setExtractedItems((prev) => prev.filter((_, i) => i !== index));
    setDuplicateFlags((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddItem = () => {
    let newItem: any = {};
    if (tab === 'classes') {
      newItem = {
        day: 'MON',
        dayOfWeek: 1,
        subject: 'New Class',
        startTime: '09:00',
        endTime: '10:00',
        room: 'LH-101',
        faculty: 'Instructor',
      };
    } else if (tab === 'deadlines') {
      newItem = {
        title: 'New Assignment',
        courseCode: 'CS101',
        dueDate: new Date().toISOString().split('T')[0],
        dueTime: '23:59',
        weightPct: 10,
        description: '',
      };
    } else if (tab === 'exams') {
      newItem = {
        title: 'New Exam',
        courseCode: 'CS101',
        type: 'midsem',
        date: new Date().toISOString().split('T')[0],
        time: '10:00',
        durationMin: 120,
        venue: 'Main Hall',
        seat: '',
        syllabus: ['Unit 1'],
      };
    } else if (tab === 'tasks') {
      newItem = {
        title: 'New Task',
        priority: 'none',
        dueDate: '',
        dueTime: '',
        tags: ['uploaded'],
      };
    } else if (tab === 'habits') {
      newItem = {
        name: 'New Habit',
        frequency: 'daily',
        target: 1,
        unit: 'times',
      };
    } else if (tab === 'notes') {
      newItem = {
        title: 'New Note',
        body: 'Extracted content...',
        tags: ['notes'],
      };
    }

    setExtractedItems((prev) => [...prev, newItem]);
    setDuplicateFlags((prev) => [...prev, false]);
    setZeroResultWarning(null);
  };

  const handleConfirmSave = async () => {
    if (extractedItems.length === 0) return;

    const attachment: FileAttachment | undefined =
      keepAttachment && file && fileDataUrl
        ? {
            name: file.name,
            type: file.type,
            size: file.size,
            dataUrl: fileDataUrl,
            uploadedAt: Date.now(),
          }
        : undefined;

    try {
      if (tab === 'classes') {
        const courses: Course[] = [];
        const slots: ClassSlot[] = [];
        const courseMap = new Map<string, Course>();

        for (let idx = 0; idx < extractedItems.length; idx++) {
          const item = extractedItems[idx];
          const rawSub = (item.subject || item.courseName || item.courseCode || 'CLASS').trim();
          const codeMatch = rawSub.match(/^[A-Za-z]{2,5}\s?\d{2,4}/);
          const code = codeMatch ? codeMatch[0].toUpperCase() : rawSub.substring(0, 10).toUpperCase();
          const courseKey = code.toLowerCase();

          let course = courseMap.get(courseKey);
          if (!course) {
            const courseId = `course_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
            course = {
              id: courseId,
              code,
              name: rawSub,
              color: '#FFB020',
              faculty: item.faculty || undefined,
              room: item.room || undefined,
              requiredAttendancePct: 75,
            };
            courseMap.set(courseKey, course);
            courses.push(course);
          }

          const weekday = dayToWeekdayNumber(item.day || item.dayOfWeek);
          const slotId = `slot_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`;
          slots.push({
            id: slotId,
            courseId: course.id,
            weekday,
            startMin: parseTimeToMinutes(item.startTime || '09:00'),
            endMin: parseTimeToMinutes(item.endTime || '10:00'),
            room: item.room || course.room,
            type: item.type === 'lab' || item.type === 'tutorial' ? item.type : 'lecture',
          });
        }

        // Persist immediately using timetableStorage module (replaces old timetable cleanly)
        await saveTimetable({
          courses,
          slots,
          lastUpdated: Date.now(),
        });
        useAppStore.getState().showToast('Timetable saved');
      } else if (tab === 'deadlines') {
        const courses = await db.courses.toArray();
        for (const item of extractedItems) {
          const code = (item.courseCode || 'GEN').toUpperCase().trim();
          let matchedCourse = courses.find((c) => c.code?.toUpperCase() === code);
          const courseId = matchedCourse ? matchedCourse.id : courses[0]?.id || 'c_general';

          const dueTimestamp = item.dueDate
            ? new Date(`${item.dueDate}T${item.dueTime || '23:59'}:00`).getTime()
            : Date.now() + 86400000;

          await db.assignments.add({
            id: `assign_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            courseId,
            title: item.title || 'Untitled Assignment',
            description: item.description,
            dueAt: dueTimestamp,
            status: 'todo',
            weightPct: Number(item.weightPct) || undefined,
            attachment,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      } else if (tab === 'exams') {
        const courses = await db.courses.toArray();
        for (const item of extractedItems) {
          const code = (item.courseCode || 'GEN').toUpperCase().trim();
          let matchedCourse = courses.find((c) => c.code?.toUpperCase() === code);
          const courseId = matchedCourse ? matchedCourse.id : courses[0]?.id || 'c_general';

          let dateTimestamp = Date.now() + 5 * 86400000;
          if (item.date) {
            const parsed = new Date(`${item.date}T${item.time || '10:00'}:00`).getTime();
            if (!isNaN(parsed)) {
              dateTimestamp = parsed;
            } else {
              const fallbackParsed = new Date(item.date).getTime();
              if (!isNaN(fallbackParsed)) dateTimestamp = fallbackParsed;
            }
          }

          const syllabusTopics = Array.isArray(item.syllabus)
            ? item.syllabus.map((s: string, idx: number) => ({
                id: `syl_${idx}_${Date.now()}`,
                topic: String(s),
                done: false,
              }))
            : [];

          await db.exams.add({
            id: `exam_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            courseId,
            title: item.title || 'Extracted Exam',
            type: item.type || 'midsem',
            dateTime: dateTimestamp,
            durationMin: Number(item.durationMin) || 120,
            venue: item.venue || 'TBA',
            seat: item.seat || undefined,
            syllabus: syllabusTopics,
            attachment,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      } else if (tab === 'tasks') {
        for (const item of extractedItems) {
          const dueTimestamp = item.dueDate
            ? new Date(`${item.dueDate}T${item.dueTime || '18:00'}:00`).getTime()
            : undefined;

          await db.tasks.add({
            id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            title: item.title || 'Extracted Task',
            priority: item.priority || 'none',
            status: 'todo',
            dueAt: dueTimestamp,
            hasTime: Boolean(item.dueTime),
            tags: Array.isArray(item.tags) ? item.tags : ['uploaded'],
            attachment,
            sortOrder: Date.now(),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      } else if (tab === 'habits') {
        for (const item of extractedItems) {
          await db.habits.add({
            id: `habit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            name: item.name || 'Extracted Habit',
            icon: 'Flame',
            color: '#3DDC97',
            kind: item.kind || 'check',
            target: Number(item.target) || 1,
            unit: item.unit || 'times',
            schedule: {
              type: item.frequency || 'daily',
              timesPerWeek: Number(item.timesPerWeek) || 7,
            },
            archived: false,
            sortOrder: Date.now(),
            createdAt: Date.now(),
          });
        }
      } else if (tab === 'notes') {
        for (const item of extractedItems) {
          await db.notes.add({
            id: `note_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            title: item.title || (file ? file.name.replace(/\.[^/.]+$/, '') : 'Extracted Note'),
            body: item.body || '',
            kind: 'note',
            tags: Array.isArray(item.tags) ? item.tags : ['uploaded'],
            pinned: false,
            inbox: false,
            attachment,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
      }

      onSaveSuccess();
      onClose();
    } catch (saveErr: any) {
      setError(`Failed to save items to your device: ${saveErr?.message}`);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm overflow-y-auto">
        <div className="fixed inset-0" onClick={onClose} />

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          className="relative z-10 w-full max-w-2xl bg-[#0b1028]/95 border border-white/20 rounded-3xl p-6 shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col backdrop-blur-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-border/50 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                <UploadCloud className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-text text-base">
                  Upload & Auto-fill {tabTitle}
                </h3>
                <p className="text-xs text-text-muted">
                  Photos, PDFs, DOCX & JSON backups extracted on-device with Gemini AI
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {aiUsage && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/25 text-primary">
                  <Sparkles className="w-3 h-3" />
                  {aiUsage.remaining}/{aiUsage.cap} AI calls left today
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full text-text-muted hover:text-text hover:bg-raised-surface transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="py-4 space-y-4 overflow-y-auto flex-1 pr-1">
            {/* STEP 1: DROPZONE (Shown when no items extracted yet and not loading) */}
            {extractedItems.length === 0 && !isLoading && !zeroResultWarning && (
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
                  dragActive
                    ? 'border-primary bg-primary/10 scale-[0.99]'
                    : 'border-border/60 hover:border-primary/50 bg-raised-surface/40 hover:bg-raised-surface/70'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.json,application/json"
                  className="hidden"
                  onChange={handleFileChange}
                />

                <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shadow-lg shadow-primary/10">
                  <UploadCloud className="w-7 h-7" />
                </div>

                <div>
                  <p className="text-sm font-semibold text-text">
                    Drop document or click to browse
                  </p>
                  <p className="text-xs text-text-muted mt-1">
                    Accepts photos, PDFs, DOCX & JSON timetable backups (up to 10 MB)
                  </p>
                </div>

                <div className="flex items-center gap-2 mt-1 flex-wrap justify-center">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface border border-border/50 text-text-muted">
                    PNG
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface border border-border/50 text-text-muted">
                    JPG
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface border border-border/50 text-text-muted">
                    WEBP
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface border border-border/50 text-text-muted">
                    PDF
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface border border-border/50 text-text-muted">
                    DOCX
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface border border-border/50 text-primary font-bold">
                    JSON
                  </span>
                </div>
              </div>
            )}

            {/* STEP 2: LOADING SPINNER */}
            {isLoading && (
              <div className="py-16 text-center flex flex-col items-center justify-center gap-4">
                <div className="relative">
                  <div className="w-12 h-12 rounded-full border-3 border-primary/20 border-t-primary animate-spin" />
                  <Sparkles className="w-5 h-5 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-text">Analyzing document with Gemini AI...</p>
                  <p className="text-xs text-text-muted mt-1">
                    Extracting structured {tabTitle.toLowerCase()} directly via Firebase AI Logic...
                  </p>
                </div>
              </div>
            )}

            {/* ZERO EXTRACTION FALLBACK BANNER */}
            {zeroResultWarning && !isLoading && extractedItems.length === 0 && (
              <div className="p-6 rounded-3xl bg-surface border border-border text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-warning/15 border border-warning/30 flex items-center justify-center text-warning mx-auto">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-display font-semibold text-text text-base">No Entries Detected</h4>
                  <p className="text-xs text-text-muted mt-1 max-w-sm mx-auto">
                    {zeroResultWarning}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setZeroResultWarning(null);
                      fileInputRef.current?.click();
                    }}
                    className="px-4 py-2 rounded-xl bg-surface border border-border hover:border-primary/50 text-xs font-semibold text-text hover:text-primary transition-colors flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Retry with clearer photo
                  </button>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-4 py-2 rounded-xl bg-primary text-background font-semibold text-xs hover:bg-primary-hover shadow-sm flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add {tab === 'classes' ? 'Classes' : 'Items'} Manually
                  </button>
                </div>
              </div>
            )}

            {/* OFFLINE / ERROR STATE */}
            {error && (
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  errorKind === 'offline'
                    ? 'bg-warning/10 border-warning/30 text-warning'
                    : 'bg-danger/10 border-danger/30 text-danger'
                }`}
              >
                {errorKind === 'offline' ? (
                  <WifiOff className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  {errorKind === 'offline' && (
                    <p className="text-xs font-bold mb-0.5">AI needs internet</p>
                  )}
                  <p className="text-xs font-semibold">{error}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setErrorKind(null);
                        fileInputRef.current?.click();
                      }}
                      className="text-xs font-semibold text-text bg-raised-surface hover:bg-surface border border-border px-3 py-1 rounded-xl inline-flex items-center gap-1.5 transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-primary" />
                      Try another file
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setErrorKind(null);
                        handleAddItem();
                      }}
                      className="text-xs font-semibold text-background bg-primary hover:bg-primary-hover px-3 py-1 rounded-xl inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Manually
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: REVIEW & CONFIRM SCREEN */}
            {extractedItems.length > 0 && !isLoading && (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-primary px-2.5 py-0.5 rounded-md bg-primary/10 border border-primary/20">
                      {extractedItems.length}{' '}
                      {tab === 'classes'
                        ? extractedItems.length === 1
                          ? 'Class'
                          : 'Classes'
                        : extractedItems.length === 1
                        ? 'Item'
                        : 'Items'}{' '}
                      Extracted
                    </span>
                    <span className="text-xs text-text-muted">
                      Review, adjust, or add entries before saving
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Row
                  </button>
                </div>

                {/* Editable Items List */}
                <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
                  {extractedItems.map((item, idx) => {
                    const isDup = duplicateFlags[idx];
                    const activeDay = weekdayNumberToDay(dayToWeekdayNumber(item.day || item.dayOfWeek));

                    return (
                      <div
                        key={idx}
                        className={`p-3.5 rounded-2xl border transition-all ${
                          isDup
                            ? 'bg-warning/5 border-warning/40'
                            : 'bg-raised-surface/60 border-border hover:border-border-focus'
                        }`}
                      >
                        {/* Duplicate Alert Banner */}
                        {isDup && (
                          <div className="flex items-center gap-1.5 mb-2.5 text-[11px] font-semibold text-warning bg-warning/10 px-2.5 py-1 rounded-lg border border-warning/20">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>Likely duplicate: Similar slot already exists on {activeDay}.</span>
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-3">
                          {/* Tab specific dynamic form fields */}
                          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                            {/* CLASSES FIELDS */}
                            {tab === 'classes' && (
                              <>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Day</label>
                                  <select
                                    value={activeDay}
                                    onChange={(e) => {
                                      handleUpdateItem(idx, 'day', e.target.value);
                                      handleUpdateItem(idx, 'dayOfWeek', dayToWeekdayNumber(e.target.value));
                                    }}
                                    className="w-full bg-surface border border-border rounded-xl px-2 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  >
                                    <option value="MON">Monday (MON)</option>
                                    <option value="TUE">Tuesday (TUE)</option>
                                    <option value="WED">Wednesday (WED)</option>
                                    <option value="THU">Thursday (THU)</option>
                                    <option value="FRI">Friday (FRI)</option>
                                    <option value="SAT">Saturday (SAT)</option>
                                    <option value="SUN">Sunday (SUN)</option>
                                  </select>
                                </div>
                                <div className="sm:col-span-2">
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Subject / Course</label>
                                  <input
                                    type="text"
                                    value={item.subject || item.courseName || item.courseCode || ''}
                                    onChange={(e) => {
                                      handleUpdateItem(idx, 'subject', e.target.value);
                                      handleUpdateItem(idx, 'courseName', e.target.value);
                                    }}
                                    placeholder="e.g. Operating Systems / CS302"
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs font-semibold text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Start Time (24h)</label>
                                  <input
                                    type="text"
                                    placeholder="09:00"
                                    value={item.startTime || '09:00'}
                                    onChange={(e) => handleUpdateItem(idx, 'startTime', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2 py-1 text-xs font-mono text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">End Time (24h)</label>
                                  <input
                                    type="text"
                                    placeholder="10:00"
                                    value={item.endTime || '10:00'}
                                    onChange={(e) => handleUpdateItem(idx, 'endTime', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2 py-1 text-xs font-mono text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Room / Hall</label>
                                  <input
                                    type="text"
                                    placeholder="e.g. LH-101 / Lab 2"
                                    value={item.room || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'room', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Faculty / Instructor</label>
                                  <input
                                    type="text"
                                    placeholder="e.g. Prof. Alan Turing"
                                    value={item.faculty || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'faculty', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                              </>
                            )}

                            {/* DEADLINES FIELDS */}
                            {tab === 'deadlines' && (
                              <>
                                <div className="sm:col-span-2">
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Title</label>
                                  <input
                                    type="text"
                                    value={item.title || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'title', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs font-semibold text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Course Code</label>
                                  <input
                                    type="text"
                                    value={item.courseCode || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'courseCode', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs font-mono text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Due Date</label>
                                  <input
                                    type="date"
                                    value={item.dueDate || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'dueDate', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Due Time</label>
                                  <input
                                    type="time"
                                    value={item.dueTime || '23:59'}
                                    onChange={(e) => handleUpdateItem(idx, 'dueTime', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Weight %</label>
                                  <input
                                    type="number"
                                    value={item.weightPct ?? ''}
                                    onChange={(e) => handleUpdateItem(idx, 'weightPct', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                              </>
                            )}

                            {/* EXAMS FIELDS */}
                            {tab === 'exams' && (
                              <>
                                <div className="sm:col-span-2">
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Exam Title</label>
                                  <input
                                    type="text"
                                    value={item.title || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'title', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs font-semibold text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Course Code</label>
                                  <input
                                    type="text"
                                    value={item.courseCode || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'courseCode', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs font-mono text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Date</label>
                                  <input
                                    type="date"
                                    value={item.date || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'date', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Time</label>
                                  <input
                                    type="time"
                                    value={item.time || '10:00'}
                                    onChange={(e) => handleUpdateItem(idx, 'time', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Venue / Hall</label>
                                  <input
                                    type="text"
                                    value={item.venue || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'venue', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                              </>
                            )}

                            {/* TASKS FIELDS */}
                            {tab === 'tasks' && (
                              <>
                                <div className="sm:col-span-2">
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Task Title</label>
                                  <input
                                    type="text"
                                    value={item.title || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'title', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs font-semibold text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Priority</label>
                                  <select
                                    value={item.priority || 'none'}
                                    onChange={(e) => handleUpdateItem(idx, 'priority', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  >
                                    <option value="none">None</option>
                                    <option value="low">Low</option>
                                    <option value="med">Medium</option>
                                    <option value="high">High</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Due Date</label>
                                  <input
                                    type="date"
                                    value={item.dueDate || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'dueDate', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Time</label>
                                  <input
                                    type="time"
                                    value={item.dueTime || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'dueTime', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                              </>
                            )}

                            {/* HABITS FIELDS */}
                            {tab === 'habits' && (
                              <>
                                <div className="sm:col-span-2">
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Habit Name</label>
                                  <input
                                    type="text"
                                    value={item.name || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'name', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs font-semibold text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Frequency</label>
                                  <select
                                    value={item.frequency || 'daily'}
                                    onChange={(e) => handleUpdateItem(idx, 'frequency', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  >
                                    <option value="daily">Daily</option>
                                    <option value="weekdays">Weekdays</option>
                                    <option value="times_per_week">Times / Week</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Target</label>
                                  <input
                                    type="number"
                                    value={item.target ?? 1}
                                    onChange={(e) => handleUpdateItem(idx, 'target', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Unit</label>
                                  <input
                                    type="text"
                                    placeholder="times, mins, glasses"
                                    value={item.unit || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'unit', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                              </>
                            )}

                            {/* NOTES FIELDS */}
                            {tab === 'notes' && (
                              <>
                                <div className="sm:col-span-3">
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Note Title</label>
                                  <input
                                    type="text"
                                    value={item.title || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'title', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl px-2.5 py-1 text-xs font-semibold text-text focus:outline-none focus:border-primary"
                                  />
                                </div>
                                <div className="sm:col-span-3">
                                  <label className="text-[10px] text-text-muted font-mono block mb-1">Markdown Body</label>
                                  <textarea
                                    rows={4}
                                    value={item.body || ''}
                                    onChange={(e) => handleUpdateItem(idx, 'body', e.target.value)}
                                    className="w-full bg-surface border border-border rounded-xl p-2.5 text-xs text-text font-mono focus:outline-none focus:border-primary resize-y"
                                  />
                                </div>
                              </>
                            )}
                          </div>

                          {/* Delete Item Button */}
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(idx)}
                            className="p-1.5 rounded-xl text-text-muted hover:text-danger hover:bg-danger/10 transition-colors shrink-0"
                            title="Delete row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Attachment options (for notes, tasks, deadlines, exams) */}
                {['notes', 'tasks', 'deadlines', 'exams'].includes(tab) && (
                  <label className="flex items-center gap-2 p-3 rounded-2xl bg-surface border border-border/60 text-xs text-text cursor-pointer hover:border-border-focus transition-colors">
                    <input
                      type="checkbox"
                      checked={keepAttachment}
                      onChange={(e) => setKeepAttachment(e.target.checked)}
                      className="rounded accent-primary w-4 h-4"
                    />
                    <Paperclip className="w-3.5 h-3.5 text-primary" />
                    <span>Keep original uploaded file ({file?.name}) as an offline attachment</span>
                  </label>
                )}
              </div>
            )}
          </div>

          {/* Footer Controls */}
          <div className="flex items-center justify-between pt-4 border-t border-border/50 shrink-0">
            {extractedItems.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setExtractedItems([]);
                  setFile(null);
                  setError(null);
                  setZeroResultWarning(null);
                }}
                className="text-xs text-text-muted hover:text-text px-3 py-2 rounded-xl transition-colors"
              >
                Choose another file
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-text-muted hover:text-text hover:bg-raised-surface transition-colors"
              >
                Cancel
              </button>

              {extractedItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleConfirmSave}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-background font-semibold text-xs hover:bg-primary-hover shadow-lg shadow-primary/25 active:scale-95 transition-all"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Confirm & Save ({extractedItems.length})</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
