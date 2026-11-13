import React, { useState, useEffect } from 'react';
import { db } from '../../../db';
import type { Exam, Course } from '../../../db/schema';
import { format } from 'date-fns';
import { MapPin, Check, Award } from 'lucide-react';
import { triggerHaptic } from '../../../lib/haptics';

export const ExamsView: React.FC = () => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const eList = await db.exams.toArray();
      const cList = await db.courses.toArray();
      setCourses(cList);
      setExams(eList.sort((a, b) => a.dateTime - b.dateTime));
      if (eList.length > 0 && !selectedExamId) {
        setSelectedExamId(eList[0].id);
      }
    } catch {
      // offline fallback
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedExam = exams.find((e) => e.id === selectedExamId) || exams[0];

  const handleToggleTopic = async (topicId: string) => {
    if (!selectedExam || !selectedExam.syllabus) return;
    triggerHaptic(10);
    const updated = selectedExam.syllabus.map((s) =>
      s.id === topicId ? { ...s, done: !s.done } : s
    );
    await db.exams.update(selectedExam.id, { syllabus: updated, updatedAt: Date.now() });
    loadData();
  };

  if (!selectedExam) {
    return (
      <div className="py-12 text-center text-[#8A93A0] font-light">
        No exams scheduled. Relax or add your upcoming finals.
      </div>
    );
  }

  // Calculate countdown
  const diffMs = Math.max(0, selectedExam.dateTime - Date.now());
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  // Readiness percentage
  const totalTopics = selectedExam.syllabus?.length || 1;
  const doneTopics = selectedExam.syllabus?.filter((s) => s.done).length || 0;
  const readinessPercent = Math.round((doneTopics / totalTopics) * 100);

  return (
    <div className="pb-16 pt-2">
      {/* 1. EXAM EMBER ATMOSPHERE & HERO COUNTDOWN */}
      <div className="relative p-6 rounded-3xl bg-gradient-to-b from-[#180806] via-[#100504] to-transparent border border-[#FF4D36]/20 mb-8 overflow-hidden text-center sm:text-left">
        {/* Soft Amber Glow Backlight */}
        <div
          aria-hidden="true"
          className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-[#FF4D36]/15 filter blur-3xl pointer-events-none"
        />

        <span className="text-[11px] font-mono tracking-widest text-[#FF4D36] uppercase font-bold flex items-center justify-center sm:justify-start gap-1.5 mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF4D36] animate-ping" />
          EXAM EMBER COUNTDOWN
        </span>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F4F1EA] tracking-tight mb-4">
          {selectedExam.title}
        </h2>

        {/* Huge Countdown Display (12 : 06 : 41) */}
        <div className="my-6 flex items-center justify-center sm:justify-start gap-3">
          <div className="text-center">
            <span className="text-4xl sm:text-5xl font-black font-mono tracking-tight text-[#F4F1EA] tabular-nums">
              {String(diffDays).padStart(2, '0')}
            </span>
            <span className="text-[10px] font-mono text-[#8A93A0] block mt-1">DAYS</span>
          </div>
          <span className="text-3xl font-extralight text-[#FF4D36]">:</span>
          <div className="text-center">
            <span className="text-4xl sm:text-5xl font-black font-mono tracking-tight text-[#F4F1EA] tabular-nums">
              {String(diffHours).padStart(2, '0')}
            </span>
            <span className="text-[10px] font-mono text-[#8A93A0] block mt-1">HOURS</span>
          </div>
          <span className="text-3xl font-extralight text-[#FF4D36]">:</span>
          <div className="text-center">
            <span className="text-4xl sm:text-5xl font-black font-mono tracking-tight text-[#F4F1EA] tabular-nums">
              {String(diffMins).padStart(2, '0')}
            </span>
            <span className="text-[10px] font-mono text-[#8A93A0] block mt-1">MINS</span>
          </div>
        </div>

        {/* Venue & Seat info */}
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs font-mono text-[#8A93A0] pt-2 border-t border-white/5">
          {selectedExam.venue && (
            <span className="flex items-center gap-1.5 text-[#F4F1EA]">
              <MapPin className="w-3.5 h-3.5 text-[#FF4D36]" />
              {selectedExam.venue}
            </span>
          )}
          {selectedExam.seat && (
            <span>Seat: <strong className="text-[#FFB020]">{selectedExam.seat}</strong></span>
          )}
        </div>
      </div>

      {/* 2. READINESS RING & SYLLABUS CHECKLIST */}
      <div>
        <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-2">
          <span className="text-[11px] font-mono tracking-widest text-[#8A93A0] uppercase">
            Syllabus Readiness
          </span>
          <span className="text-xs font-mono font-bold text-[#FF4D36]">
            {readinessPercent}% Prepared
          </span>
        </div>

        <div className="divide-y divide-white/5">
          {selectedExam.syllabus?.map((topic) => (
            <div
              key={topic.id}
              onClick={() => handleToggleTopic(topic.id)}
              className="py-3 flex items-center justify-between pressable group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all ${
                    topic.done
                      ? 'bg-[#34D399] border-[#34D399] text-black shadow-[0_0_10px_rgba(52,211,153,0.5)]'
                      : 'border-white/20 group-hover:border-[#FF4D36]'
                  }`}
                >
                  {topic.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
                <span
                  className={`text-sm tracking-tight transition-colors ${
                    topic.done ? 'line-through text-[#8A93A0]' : 'text-[#F4F1EA]'
                  }`}
                >
                  {topic.topic}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
