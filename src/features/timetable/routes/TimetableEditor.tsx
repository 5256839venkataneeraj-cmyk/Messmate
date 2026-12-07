import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Clock,
  MapPin,
  User,
  GraduationCap,
  UploadCloud,
  RotateCcw,
  Trash2,
  Download,
  Upload,
  AlertCircle,
  AlertTriangle,
  Check,
  X,
  Sparkles,
  Zap,
  Coffee,
} from 'lucide-react';
import { db, getTodayDateISO } from '../../../db';
import type { Course, ClassSlot, AttendanceRecord, AttendanceStatus } from '../../../db/schema';
import { formatMinutesToTime, formatDuration } from '../../../lib/countdown';
import { getNormalizedWeekday, getSlotLiveStatus, getWeekStartISO } from '../lib/scheduleStatus';
import { aggregateCourseAttendance } from '../lib/attendance';
import { AttendanceCard } from '../components/AttendanceCard';
import { UploadModal } from '../../../components/upload/UploadModal';
import {
  saveTimetable,
  loadTimetable,
  clearTimetable,
  getInitialCachedTimetable,
  checkStorageStatus,
  exportTimetableBackup,
  validateAndParseTimetableJSON,
  subscribeToTimetableChanges,
  SAMPLE_TIMETABLE_COURSES,
  SAMPLE_TIMETABLE_SLOTS,
  type TimetableData,
} from '../lib/timetableStorage';
import { useAppStore } from '../../../store/useAppStore';
import { Starfield } from '../../../components/cosmic/Starfield';
import { StarBurst } from '../../../components/cosmic/StarBurst';
import { CosmicThemeControls } from '../../../components/cosmic/CosmicThemeControls';

// Celestial Day Headers with Planetary Orbs
const WEEKDAYS = [
  { day: 1, label: 'Mon', full: 'Monday', celestial: 'Luna', symbol: '🌙', orbColor: '#c4b5fd' },
  { day: 2, label: 'Tue', full: 'Tuesday', celestial: 'Ares', symbol: '🪐', orbColor: '#f87171' },
  { day: 3, label: 'Wed', full: 'Wednesday', celestial: 'Hermes', symbol: '☿', orbColor: '#34d399' },
  { day: 4, label: 'Thu', full: 'Thursday', celestial: 'Zeus', symbol: '♃', orbColor: '#fbbf24' },
  { day: 5, label: 'Fri', full: 'Friday', celestial: 'Aphrodite', symbol: '♀', orbColor: '#22d3ee' },
  { day: 6, label: 'Sat', full: 'Saturday', celestial: 'Chronos', symbol: '🪐', orbColor: '#a78bfa' },
];

// Curated Constellation Color Palette
const CONSTELLATION_PALETTE = [
  { border: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.45)', badgeBg: 'rgba(139, 92, 246, 0.18)', name: 'Orion Violet' },
  { border: '#22d3ee', glow: 'rgba(34, 211, 238, 0.45)', badgeBg: 'rgba(34, 211, 238, 0.18)', name: 'Cygnus Cyan' },
  { border: '#fbbf24', glow: 'rgba(251, 191, 36, 0.45)', badgeBg: 'rgba(251, 191, 36, 0.18)', name: 'Cassiopeia Gold' },
  { border: '#34d399', glow: 'rgba(52, 211, 153, 0.45)', badgeBg: 'rgba(52, 211, 153, 0.18)', name: 'Andromeda Mint' },
  { border: '#fb7185', glow: 'rgba(251, 113, 133, 0.45)', badgeBg: 'rgba(251, 113, 133, 0.18)', name: 'Phoenix Rose' },
  { border: '#818cf8', glow: 'rgba(129, 140, 248, 0.45)', badgeBg: 'rgba(129, 140, 248, 0.18)', name: 'Vega Indigo' },
  { border: '#f472b6', glow: 'rgba(244, 114, 182, 0.45)', badgeBg: 'rgba(244, 114, 182, 0.18)', name: 'Lyra Magenta' },
];

function getConstellationTheme(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CONSTELLATION_PALETTE[Math.abs(hash) % CONSTELLATION_PALETTE.length];
}

function formatLastUpdated(timestamp: number): string {
  if (!timestamp) return 'Just now';
  try {
    const d = new Date(timestamp);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Recently';
  }
}

/**
 * Shimmering Cosmic Skeleton Loader with Orbiting Planet
 */
const TimetableSkeleton: React.FC = () => (
  <div className="space-y-6 max-w-4xl mx-auto py-8">
    {/* Orbiting Planet Spinner */}
    <div className="flex flex-col items-center justify-center gap-3 py-6">
      <div className="relative w-16 h-16 flex items-center justify-center">
        {/* Core Star */}
        <div className="w-6 h-6 rounded-full bg-primary shadow-[0_0_20px_var(--color-primary)] animate-pulse" />
        {/* Orbit Ring */}
        <div className="absolute inset-0 rounded-full border border-primary/30 border-dashed animate-orbit-ring" />
        {/* Orbiting Satellite Planet */}
        <div
          className="absolute inset-0 rounded-full animate-orbit-ring"
          style={{ animationDuration: '3s' }}
        >
          <div className="w-2.5 h-2.5 rounded-full bg-secondary shadow-[0_0_10px_var(--color-secondary)] -top-1 left-1/2 -translate-x-1/2" />
        </div>
      </div>
      <p className="text-xs font-mono tracking-widest text-muted uppercase animate-pulse">
        Initializing Cosmic Coordinates...
      </p>
    </div>

    {/* Shimmering Day Selectors */}
    <div className="grid grid-cols-6 gap-2">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="h-16 rounded-2xl bg-white/5 border border-white/10 animate-pulse" />
      ))}
    </div>

    {/* Shimmering Cards */}
    <div className="space-y-3 pt-2">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="p-5 rounded-3xl bg-white/5 border border-white/10 space-y-3 animate-pulse"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="h-4 w-20 bg-white/10 rounded-md" />
              <div className="h-5 w-48 bg-white/15 rounded-xl" />
            </div>
            <div className="h-7 w-28 bg-white/10 rounded-xl" />
          </div>
          <div className="pt-3 border-t border-white/10 flex gap-4">
            <div className="h-4 w-24 bg-white/10 rounded-md" />
            <div className="h-4 w-32 bg-white/10 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const TimetableEditor: React.FC = () => {
  const showToast = useAppStore((state) => state.showToast);

  // Initial State: Read synchronously from local cache for zero-flicker render
  const initialCache = getInitialCachedTimetable();
  const [timetable, setTimetable] = useState<TimetableData | null>(initialCache);
  const [isLoading, setIsLoading] = useState<boolean>(!initialCache);

  // Live Clock for accurate "Live Star" pulsing, countdown & weekly/daily reset
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());
  const currentRealDay = currentTime.getDay();
  const currentWeekKey = getWeekStartISO(currentTime);
  const prevWeekKeyRef = useRef<string>(currentWeekKey);

  // UI state
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const d = new Date().getDay();
    return d === 0 ? 1 : d;
  });

  useEffect(() => {
    const syncClock = () => setCurrentTime(new Date());
    const timer = setInterval(syncClock, 15000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    window.addEventListener('focus', syncClock);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', syncClock);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Reset selected day to current weekday whenever a new week starts
  useEffect(() => {
    if (prevWeekKeyRef.current !== currentWeekKey) {
      prevWeekKeyRef.current = currentWeekKey;
      setSelectedDay(currentRealDay === 0 ? 1 : currentRealDay);
    }
  }, [currentWeekKey, currentRealDay]);
  const [activeTab, setActiveTab] = useState<'schedule' | 'attendance'>('schedule');

  // Cosmic Settings
  const [starsEnabled, setStarsEnabled] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('messmate_stars_enabled');
      return saved !== 'false';
    }
    return true;
  });

  const handleToggleStars = (val: boolean) => {
    setStarsEnabled(val);
    try {
      localStorage.setItem('messmate_stars_enabled', String(val));
    } catch {
      // ignore
    }
  };

  // Particle Burst Celebration on Upload
  const [burstActive, setBurstActive] = useState<boolean>(false);

  // Modals & Action States
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [showReplaceConfirm, setShowReplaceConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [emptyScreenError, setEmptyScreenError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  // Hidden file inputs
  const importInputRef = useRef<HTMLInputElement>(null);
  const quickUploadInputRef = useRef<HTMLInputElement>(null);

  // Synchronize from persistent storage
  const loadData = async (isInitial = false) => {
    try {
      if (isInitial && !initialCache) {
        setIsLoading(true);
      }
      const data = await loadTimetable();
      setTimetable(data);

      try {
        const att = await db.attendance.toArray();
        setAttendance(att);
      } catch {
        // Attendance fallback
      }
    } catch (err) {
      console.error('[TimetableEditor] Error loading timetable:', err);
      setTimetable(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const status = checkStorageStatus();
    if (status.warning) {
      setStorageWarning(status.warning);
    }

    loadData(true);

    const unsubscribe = subscribeToTimetableChanges(() => {
      loadData(false);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const triggerUploadSuccessBurst = () => {
    setBurstActive(true);
    showToast('Timetable saved');
  };

  // Handlers
  const handleMarkAttendance = async (courseId: string, status: AttendanceStatus) => {
    try {
      const todayISO = getTodayDateISO();
      const dummySlotId = `course_${courseId}`;
      await db.attendance.put({
        id: `att_${todayISO}_${dummySlotId}`,
        slotId: dummySlotId,
        dateISO: todayISO,
        status,
      });
      const att = await db.attendance.toArray();
      setAttendance(att);
    } catch {
      // ignore
    }
  };

  const handleDeleteTimetable = async () => {
    try {
      await clearTimetable();
      setTimetable(null);
      setShowDeleteConfirm(false);
      showToast('Timetable deleted');
    } catch {
      showToast('Failed to delete timetable');
    }
  };

  const handleExportBackup = () => {
    if (!timetable) return;
    try {
      exportTimetableBackup(timetable);
      showToast('Timetable backup exported');
    } catch {
      showToast('Failed to export timetable backup');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';
    setEmptyScreenError(null);

    if (file.size === 0) {
      const msg = 'The selected file is empty (0 bytes). Please upload a valid JSON backup.';
      setEmptyScreenError(msg);
      showToast(msg);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      const msg = 'File size exceeds maximum 10 MB limit.';
      setEmptyScreenError(msg);
      showToast(msg);
      return;
    }

    try {
      const text = await file.text();
      const parsedData = validateAndParseTimetableJSON(text);

      await saveTimetable(parsedData);
      setTimetable(parsedData);
      triggerUploadSuccessBurst();
    } catch (err: any) {
      const errorMsg = err?.message || 'Invalid or malformed timetable JSON file.';
      setEmptyScreenError(errorMsg);
      showToast(errorMsg);
    }
  };

  const handleQuickUploadDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleProcessDirectFile(e.dataTransfer.files[0]);
    }
  };

  const handleProcessDirectFile = async (file: File) => {
    setEmptyScreenError(null);

    if (file.size === 0) {
      setEmptyScreenError('The selected file is empty (0 bytes). Please upload a valid document or image.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setEmptyScreenError('File size exceeds the 10 MB limit.');
      return;
    }

    const nameLower = file.name.toLowerCase();
    if (nameLower.endsWith('.json') || file.type === 'application/json') {
      try {
        const text = await file.text();
        const parsed = validateAndParseTimetableJSON(text);
        await saveTimetable(parsed);
        setTimetable(parsed);
        triggerUploadSuccessBurst();
      } catch (err: any) {
        setEmptyScreenError(err?.message || 'Failed to parse JSON backup.');
      }
      return;
    }

    // For images, PDFs, DOCX: open UploadModal
    setIsUploadOpen(true);
  };

  const handleLoadSampleTimetable = async () => {
    try {
      const sample: TimetableData = {
        version: 1,
        lastUpdated: Date.now(),
        courses: SAMPLE_TIMETABLE_COURSES,
        slots: SAMPLE_TIMETABLE_SLOTS,
      };
      await saveTimetable(sample);
      setTimetable(sample);
      triggerUploadSuccessBurst();
    } catch {
      showToast('Failed to load sample timetable');
    }
  };

  // Loading State with Shimmer & Planet Spinner
  if (isLoading) {
    return (
      <div className="relative min-h-screen pb-24 pt-4 px-4 max-w-4xl mx-auto">
        <Starfield enabled={starsEnabled} />
        <TimetableSkeleton />
      </div>
    );
  }

  const courses = timetable?.courses || [];
  const slots = timetable?.slots || [];
  const hasTimetable = slots.length > 0;

  // Filter & sort day slots
  const daySlots = slots
    .filter((s) => s.weekday === selectedDay)
    .sort((a, b) => a.startMin - b.startMin);

  // Time calculations for live active/past/next periods
  const isSelectedDayToday = selectedDay === getNormalizedWeekday(currentTime);
  const currentMinuteOfDay = currentTime.getHours() * 60 + currentTime.getMinutes();

  // Find next upcoming slot index if viewing today
  let nextUpcomingSlotId: string | null = null;
  if (isSelectedDayToday) {
    const upcoming = daySlots.find((s) => s.startMin > currentMinuteOfDay);
    if (upcoming) {
      nextUpcomingSlotId = upcoming.id;
    }
  }

  return (
    <div className="relative min-h-screen pb-24 pt-4 px-4 max-w-4xl mx-auto">
      {/* 1. Animated Full-Screen Starfield Background */}
      <Starfield enabled={starsEnabled} />

      {/* 2. Upload Success Star Particle Burst */}
      <StarBurst active={burstActive} onComplete={() => setBurstActive(false)} />

      {/* Hidden file inputs */}
      <input
        type="file"
        ref={importInputRef}
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportFile}
      />
      <input
        type="file"
        ref={quickUploadInputRef}
        accept="image/png,image/jpeg,image/webp,application/pdf,.docx,.json,application/json"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) handleProcessDirectFile(e.target.files[0]);
          e.target.value = '';
        }}
      />

      {/* Storage Alert (Private/Incognito Mode or Full Storage) */}
      {storageWarning && (
        <div className="mb-4 p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs flex items-center gap-2.5 backdrop-blur-md">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="flex-1">{storageWarning}</span>
        </div>
      )}

      {/* VIEW A: GLOWING PORTAL LAUNCHPAD (Empty State) */}
      {!hasTimetable ? (
        <div className="py-8 space-y-8">
          {/* Top Cosmic Controls Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_10px_var(--color-primary)] animate-ping" />
              <span className="text-[11px] font-mono tracking-widest text-muted uppercase">
                Orbital Grid · Offline
              </span>
            </div>
            <CosmicThemeControls
              starsEnabled={starsEnabled}
              onToggleStars={handleToggleStars}
            />
          </div>

          {/* Glowing Portal Core Header */}
          <div className="text-center max-w-md mx-auto space-y-2">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-text tracking-tight">
              Cosmic Timetable
            </h1>
            <p className="text-xs sm:text-sm text-muted">
              Map your academic orbits, classroom coordinates, and bunk safety through deep space.
            </p>
          </div>

          {/* Error Message */}
          {emptyScreenError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-xs flex items-center justify-between gap-2 max-w-lg mx-auto backdrop-blur-md">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{emptyScreenError}</span>
              </div>
              <button
                type="button"
                onClick={() => setEmptyScreenError(null)}
                className="p-1 rounded-lg hover:bg-rose-500/20 text-rose-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* GLOWING LAUNCHPAD PORTAL */}
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setDragOver(false);
            }}
            onDrop={handleQuickUploadDrop}
            onClick={() => setIsUploadOpen(true)}
            className={`relative rounded-3xl p-8 sm:p-14 text-center cursor-pointer transition-all duration-300 flex flex-col items-center justify-center gap-6 max-w-xl mx-auto cosmic-glass-card ${
              dragOver
                ? 'scale-[1.01] border-primary shadow-[0_0_50px_var(--color-primary-glow)] bg-primary/10'
                : 'hover:border-primary/50 hover:shadow-[0_0_40px_var(--color-primary-glow)]'
            }`}
          >
            {/* Cosmic Orbiting Portal Ring Animation */}
            <div className="relative w-28 h-28 flex items-center justify-center">
              {/* Outer Dashed Orbit Ring */}
              <div className="absolute inset-0 rounded-full border-2 border-dashed border-primary/40 animate-orbit-ring" />
              {/* Inner Glowing Celestial Ring */}
              <div
                className="absolute inset-2 rounded-full border border-secondary/50 animate-orbit-ring-reverse"
                style={{ animationDuration: '10s' }}
              />
              {/* Revolving Satellite Particle */}
              <div
                className="absolute inset-0 rounded-full animate-orbit-ring"
                style={{ animationDuration: '6s' }}
              >
                <div className="w-3 h-3 rounded-full bg-accent shadow-[0_0_12px_var(--color-accent)] -top-1.5 left-1/2 -translate-x-1/2" />
              </div>

              {/* Portal Center Core */}
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-primary to-secondary flex items-center justify-center text-white shadow-[0_0_30px_var(--color-primary-glow)]">
                <UploadCloud className="w-8 h-8 stroke-[2.2]" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-display font-bold text-xl text-text tracking-wide">
                Drop your timetable to launch
              </h3>
              <p className="text-xs text-muted max-w-sm mx-auto leading-relaxed">
                Photos, syllabus screenshots, PDFs, Word docs (.docx), or JSON backup files (up to 10 MB).
              </p>
            </div>

            {/* Launch Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsUploadOpen(true);
                }}
                className="cosmic-button-primary px-5 py-2.5 text-xs flex items-center gap-2"
              >
                <UploadCloud className="w-4 h-4 stroke-[2.5]" />
                Browse Document
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  importInputRef.current?.click();
                }}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-text hover:text-white transition-all flex items-center gap-1.5 backdrop-blur-md"
              >
                <Upload className="w-3.5 h-3.5 text-secondary" />
                Import JSON Backup
              </button>
            </div>

            {/* Accepted Formats Chips */}
            <div className="flex items-center gap-2 mt-1 flex-wrap justify-center text-[10px] font-mono text-muted">
              <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">PNG</span>
              <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">JPG</span>
              <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">PDF</span>
              <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10">DOCX</span>
              <span className="px-2 py-0.5 rounded-md bg-primary/20 border border-primary/40 font-bold text-primary">
                JSON
              </span>
              <span>· Max 10 MB</span>
            </div>
          </div>

          {/* Quick Demo Preview Option */}
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={handleLoadSampleTimetable}
              className="text-xs text-muted hover:text-accent inline-flex items-center gap-2 underline underline-offset-4 decoration-border/60 hover:decoration-accent transition-all font-mono"
            >
              <Sparkles className="w-3.5 h-3.5 text-accent animate-pulse" />
              Preview with sample engineering constellation
            </button>
          </div>

          {/* 3 Cosmic Feature Portals */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 max-w-xl mx-auto pt-4">
            <div className="p-4 rounded-2xl cosmic-glass-card text-center space-y-1">
              <span className="text-xl">🌌</span>
              <h4 className="text-xs font-semibold text-text">Zero-Login Space</h4>
              <p className="text-[11px] text-muted">Saved strictly on your device with offline propulsion</p>
            </div>
            <div className="p-4 rounded-2xl cosmic-glass-card text-center space-y-1">
              <span className="text-xl">⚡</span>
              <h4 className="text-xs font-semibold text-text">Orbital Hall Finder</h4>
              <p className="text-[11px] text-muted">Rooms, timings, and faculty telemetry always at hand</p>
            </div>
            <div className="p-4 rounded-2xl cosmic-glass-card text-center space-y-1">
              <span className="text-xl">🪐</span>
              <h4 className="text-xs font-semibold text-text">Bunk Coordinates</h4>
              <p className="text-[11px] text-muted">Real-time attendance radar & safe skip limits</p>
            </div>
          </div>
        </div>
      ) : (
        /* VIEW B: POPULATED COSMIC TIMETABLE VIEW */
        <div className="space-y-5">
          {/* Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/10">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full bg-primary shadow-[0_0_12px_var(--color-primary)] animate-pulse" />
                <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-text tracking-tight">
                  Cosmic Timetable
                </h1>
              </div>

              <div className="flex items-center gap-2.5 mt-1">
                <p className="text-xs text-muted">Classes, lecture halls & bunk safety</p>
                {timetable?.lastUpdated && (
                  <>
                    <span className="text-muted/40 text-xs">·</span>
                    <span className="text-[11px] font-mono text-secondary flex items-center gap-1">
                      <Clock className="w-3 h-3 inline" />
                      Updated: {formatLastUpdated(timetable.lastUpdated)}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Right Header Toolbar: Theme Picker & Classes / Bunk Calc Switch */}
            <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
              <CosmicThemeControls
                starsEnabled={starsEnabled}
                onToggleStars={handleToggleStars}
              />

              <div className="flex items-center bg-white/5 border border-white/15 rounded-xl p-1 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setActiveTab('schedule')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === 'schedule'
                      ? 'bg-primary text-white shadow-md shadow-primary/25'
                      : 'text-muted hover:text-white'
                  }`}
                >
                  Schedule
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('attendance')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTab === 'attendance'
                      ? 'bg-primary text-white shadow-md shadow-primary/25'
                      : 'text-muted hover:text-white'
                  }`}
                >
                  Bunk Radar
                </button>
              </div>
            </div>
          </div>

          {/* Action Toolbar: Replace, Delete, Export, Import */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl cosmic-glass-card text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Replace Timetable Button */}
              <button
                type="button"
                onClick={() => setShowReplaceConfirm(true)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 hover:border-primary/50 text-text hover:text-primary font-medium transition-colors flex items-center gap-1.5"
                title="Replace your current timetable with a new one"
              >
                <RotateCcw className="w-3.5 h-3.5 text-primary" />
                <span>Replace Timetable</span>
              </button>

              {/* Delete Timetable Button */}
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/15 hover:border-rose-400/50 text-muted hover:text-rose-300 font-medium transition-colors flex items-center gap-1.5"
                title="Remove current timetable"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Export JSON Button */}
              <button
                type="button"
                onClick={handleExportBackup}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-text hover:text-white font-medium transition-colors flex items-center gap-1.5"
                title="Download JSON backup file"
              >
                <Download className="w-3.5 h-3.5 text-muted" />
                <span>Export</span>
              </button>

              {/* Import JSON Button */}
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-text hover:text-secondary font-medium transition-colors flex items-center gap-1.5"
                title="Import timetable from JSON backup file"
              >
                <Upload className="w-3.5 h-3.5 text-secondary" />
                <span>Import</span>
              </button>
            </div>
          </div>

          {activeTab === 'schedule' ? (
            <>
              {/* CELESTIAL WEEKDAY SELECTOR WITH PLANETARY ORBS */}
              <div className="grid grid-cols-6 gap-2">
                {WEEKDAYS.map((w) => {
                  const isSelected = selectedDay === w.day;
                  const isToday = (currentRealDay === 0 ? 7 : currentRealDay) === w.day;
                  const countForDay = slots.filter((s) => s.weekday === w.day).length;

                  return (
                    <button
                      key={w.day}
                      type="button"
                      onClick={() => setSelectedDay(w.day)}
                      className={`relative py-3 px-1 rounded-2xl flex flex-col items-center justify-center transition-all ${
                        isSelected
                          ? 'bg-gradient-to-b from-primary/30 to-primary/10 border border-primary text-white shadow-[0_0_20px_var(--color-primary-glow)] scale-[1.02]'
                          : 'cosmic-glass-card hover:border-white/25 text-muted hover:text-white'
                      } ${isToday ? 'ring-1 ring-secondary/60' : ''}`}
                    >
                      {/* Today indicator glowing badge */}
                      {isToday && (
                        <span className="absolute -top-1.5 px-1.5 py-0.2 rounded-full bg-secondary text-[#05060f] text-[8px] font-mono font-bold uppercase tracking-wider shadow-[0_0_8px_var(--color-secondary)]">
                          Today
                        </span>
                      )}

                      <span className="text-base mb-0.5">{w.symbol}</span>
                      <span className="text-[11px] font-display font-bold uppercase tracking-wider">
                        {w.label}
                      </span>
                      <span className="text-[9px] font-mono text-muted mt-0.5">
                        {countForDay > 0 ? `${countForDay} cls` : 'Free'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* SLOTS LIST WITH CONSTELLATION CARDS & BREAK PERIODS */}
              <div className="space-y-3 pt-2">
                {daySlots.length === 0 ? (
                  <div className="py-16 text-center rounded-3xl cosmic-glass-card p-6 border-dashed">
                    <GraduationCap className="w-10 h-10 text-secondary/50 mx-auto mb-3 animate-pulse" />
                    <p className="text-sm font-semibold text-text">No celestial lectures on this day</p>
                    <p className="text-xs text-muted mt-1 max-w-xs mx-auto">
                      Orbital recess. Rest, stargaze, or complete pending research assignments.
                    </p>
                  </div>
                ) : (
                  daySlots.map((slot, idx) => {
                    const course = courses.find((c) => c.id === slot.courseId);
                    const constellation = getConstellationTheme(course?.code || course?.name || slot.id);

                    // Check live period state for the current week/day
                    const { isLiveNow, isPast } = getSlotLiveStatus(
                      slot.weekday,
                      slot.startMin,
                      slot.endMin,
                      currentTime
                    );
                    const isUpNext = isSelectedDayToday && slot.id === nextUpcomingSlotId;

                    // Calculate orbital break after this slot
                    const nextSlot = daySlots[idx + 1];
                    const breakMinutes = nextSlot ? nextSlot.startMin - slot.endMin : 0;

                    return (
                      <React.Fragment key={slot.id}>
                        {/* Class Slot Card */}
                        <motion.div
                          layout
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: isPast ? 0.6 : 1, y: 0 }}
                          transition={{ duration: 0.3, delay: idx * 0.04 }}
                          className={`p-4 sm:p-5 rounded-3xl cosmic-glass-card transition-all ${
                            isLiveNow
                              ? 'animate-cosmic-live border-2 ring-1 ring-secondary/50'
                              : ''
                          }`}
                          style={{
                            borderLeftWidth: '5px',
                            borderLeftColor: constellation.border,
                            boxShadow: isLiveNow
                              ? `0 0 35px ${constellation.glow}`
                              : undefined,
                          }}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              {/* Course Code & Celestial Status */}
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className="text-[10px] font-mono px-2 py-0.5 rounded-md font-bold uppercase tracking-wider border"
                                  style={{
                                    backgroundColor: constellation.badgeBg,
                                    borderColor: `${constellation.border}55`,
                                    color: constellation.border,
                                  }}
                                >
                                  {course?.code || 'CLASS'}
                                </span>

                                {/* Live Star Pulsing Tag */}
                                {isLiveNow && (
                                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-secondary/20 border border-secondary text-secondary text-[10px] font-mono font-bold uppercase tracking-wider shadow-[0_0_10px_var(--color-secondary)]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-ping" />
                                    ✦ Live Now
                                  </span>
                                )}

                                {/* Up Next Tag with Countdown */}
                                {isUpNext && (
                                  <span className="px-2 py-0.5 rounded-md bg-accent/20 border border-accent text-accent text-[10px] font-mono font-bold uppercase tracking-wider shadow-[0_0_10px_var(--color-accent)]">
                                    ✦ Up Next (in {slot.startMin - currentMinuteOfDay}m)
                                  </span>
                                )}

                                {/* Past Period Check */}
                                {isPast && (
                                  <span className="text-[10px] font-mono text-muted flex items-center gap-1">
                                    <Check className="w-3 h-3 text-safe" /> Passed
                                  </span>
                                )}
                              </div>

                              <h4 className="font-display font-bold text-text text-base sm:text-lg mt-1.5">
                                {course?.name || 'Lecture'}
                              </h4>
                            </div>

                            {/* Class Timing */}
                            <div className="flex items-center gap-1 text-xs font-mono font-semibold text-secondary bg-secondary/15 px-3 py-1.5 rounded-xl border border-secondary/30 shrink-0">
                              <Clock className="w-3.5 h-3.5" />
                              <span>
                                {formatMinutesToTime(slot.startMin)} - {formatMinutesToTime(slot.endMin)}
                              </span>
                            </div>
                          </div>

                          {/* Room, Faculty & Slot Type */}
                          <div className="flex flex-wrap items-center gap-3.5 mt-3 pt-3 border-t border-white/10 text-xs text-muted">
                            {(slot.room || course?.room) && (
                              <span className="flex items-center gap-1.5 text-text">
                                <MapPin className="w-3.5 h-3.5 text-primary" /> {slot.room || course?.room}
                              </span>
                            )}
                            {course?.faculty && (
                              <span className="flex items-center gap-1.5">
                                <User className="w-3.5 h-3.5 text-secondary" /> {course.faculty}
                              </span>
                            )}
                            {slot.type && (
                              <span className="capitalize px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono text-muted">
                                {slot.type}
                              </span>
                            )}
                          </div>
                        </motion.div>

                        {/* Orbital Break / Free Period Space */}
                        {breakMinutes >= 15 && (
                          <div className="py-2.5 px-4 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] flex items-center justify-between text-xs text-muted backdrop-blur-sm">
                            <div className="flex items-center gap-2">
                              <Coffee className="w-3.5 h-3.5 text-accent" />
                              <span className="font-mono text-[11px] text-accent/90">
                                Orbital Recess · {breakMinutes} mins
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-muted">
                              {formatMinutesToTime(slot.endMin)} – {formatMinutesToTime(nextSlot.startMin)}
                            </span>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            /* Bunk Radar View */
            <div className="space-y-4">
              <div className="p-4 rounded-3xl cosmic-glass-card border-primary/30">
                <h3 className="font-display font-semibold text-sm text-text flex items-center gap-2">
                  <span className="text-base">🪐</span> Hostel Bunk Telemetry Radar
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Academic regulation requires minimum 75% attendance to sit for final semester examinations.
                </p>
              </div>

              <div className="space-y-3">
                {courses.length === 0 ? (
                  <div className="py-8 text-center text-xs text-muted">No courses registered yet.</div>
                ) : (
                  courses.map((course) => {
                    const { present, totalHeld } = aggregateCourseAttendance(course.id, slots, attendance);
                    return (
                      <AttendanceCard
                        key={course.id}
                        courseName={course.name}
                        courseCode={course.code || 'COURSE'}
                        attended={present}
                        totalHeld={totalHeld}
                        targetPercent={course.requiredAttendancePct || 75}
                        onMark={(status) => handleMarkAttendance(course.id, status)}
                      />
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CONFIRMATION MODAL: REPLACE TIMETABLE */}
      <AnimatePresence>
        {showReplaceConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
            <div className="fixed inset-0" onClick={() => setShowReplaceConfirm(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md bg-[#0a0e27]/95 border border-white/20 rounded-3xl p-6 shadow-2xl space-y-4 backdrop-blur-2xl"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-primary/20 text-primary flex items-center justify-center shrink-0 shadow-[0_0_15px_var(--color-primary-glow)]">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-text">Replace Timetable?</h3>
                  <p className="text-xs text-muted mt-0.5">
                    Your current schedule coordinates will be overwritten.
                  </p>
                </div>
              </div>

              <p className="text-xs text-muted leading-relaxed">
                Uploading a new timetable will cleanly overwrite all existing classes without creating duplicates.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReplaceConfirm(false)}
                  className="px-4 py-2 rounded-xl border border-white/15 text-xs font-semibold text-muted hover:text-white hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowReplaceConfirm(false);
                    setIsUploadOpen(true);
                  }}
                  className="cosmic-button-primary px-4 py-2 text-xs font-semibold"
                >
                  Proceed to Upload
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CONFIRMATION MODAL: DELETE TIMETABLE */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
            <div className="fixed inset-0" onClick={() => setShowDeleteConfirm(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md bg-[#0a0e27]/95 border border-white/20 rounded-3xl p-6 shadow-2xl space-y-4 backdrop-blur-2xl"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(244,63,94,0.3)]">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-text">Delete Timetable?</h3>
                  <p className="text-xs text-muted mt-0.5">
                    All scheduled classes will be erased from local storage.
                  </p>
                </div>
              </div>

              <p className="text-xs text-muted leading-relaxed">
                Are you sure you want to clear your timetable coordinates? You can upload or import a new one at any time.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 rounded-xl border border-white/15 text-xs font-semibold text-muted hover:text-white hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteTimetable}
                  className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 shadow-[0_0_15px_rgba(244,63,94,0.4)] transition-colors"
                >
                  Delete Timetable
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Upload Modal (for AI Vision extraction / review) */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        tab="classes"
        tabTitle="Class Timetable"
        onSaveSuccess={() => {
          loadData(false);
          triggerUploadSuccessBurst();
        }}
      />
    </div>
  );
};
