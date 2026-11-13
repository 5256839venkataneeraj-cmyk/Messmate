import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TasksView } from '../features/tasks/routes/TasksView';
import { TimetableEditor } from '../features/timetable/routes/TimetableEditor';
import { AssignmentsView } from '../features/assignments/routes/AssignmentsView';
import { ExamsView } from '../features/assignments/routes/ExamsView';
import { HabitsView } from '../features/habits/routes/HabitsView';
import { NotesView } from '../features/notes/routes/NotesView';
import { triggerHaptic } from '../lib/haptics';

type PlanTab = 'tasks' | 'timetable' | 'deadlines' | 'exams' | 'habits' | 'notes';

export const PlanHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PlanTab>('tasks');

  const tabs: { id: PlanTab; label: string; title: string; color: string }[] = [
    { id: 'tasks', label: 'Tasks', title: 'Task Horizon', color: '#38BDF8' },
    { id: 'timetable', label: 'Classes', title: 'Timetable', color: '#A78BFA' },
    { id: 'deadlines', label: 'Deadlines', title: 'Due Radar', color: '#FF5D5D' },
    { id: 'exams', label: 'Exams', title: 'Exam Ember', color: '#FF4D36' },
    { id: 'habits', label: 'Habits', title: 'Daily Streaks', color: '#34D399' },
    { id: 'notes', label: 'Notes', title: 'Quick Capture', color: '#FFB020' },
  ];

  const currentTab = tabs.find((t) => t.id === activeTab) || tabs[0];

  return (
    <div className="pt-2 pb-24">
      {/* 1. OVERSIZED SEGMENTED TITLE */}
      <div className="mb-6">
        <span
          className="text-[11px] font-mono font-bold tracking-widest uppercase block mb-1"
          style={{ color: currentTab.color }}
        >
          HOSTEL LIFE OS • PLAN
        </span>
        <h1 className="text-4xl font-black uppercase tracking-[-0.05em] text-[#F4F1EA]">
          {currentTab.title}
        </h1>
      </div>

      {/* 2. MINIMALIST SEGMENTED STRIP (Horizontal Scroller) */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-2 mb-6 border-b border-white/5">
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setActiveTab(tab.id);
              }}
              className={`pressable px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                isSelected
                  ? 'bg-white/10 text-[#F4F1EA] border border-white/20 shadow-sm'
                  : 'text-[#8A93A0] hover:text-[#F4F1EA]'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. ACTIVE VIEW CONTENT */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeTab === 'tasks' && <TasksView />}
          {activeTab === 'timetable' && <TimetableEditor />}
          {activeTab === 'deadlines' && <AssignmentsView />}
          {activeTab === 'exams' && <ExamsView />}
          {activeTab === 'habits' && <HabitsView />}
          {activeTab === 'notes' && <NotesView />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
