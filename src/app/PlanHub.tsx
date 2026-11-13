import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckSquare,
  GraduationCap,
  Clock,
  Award,
  Flame,
  FileText,
} from 'lucide-react';
import { TasksView } from '../features/tasks/routes/TasksView';
import { TimetableEditor } from '../features/timetable/routes/TimetableEditor';
import { AssignmentsView } from '../features/assignments/routes/AssignmentsView';
import { ExamsView } from '../features/assignments/routes/ExamsView';
import { HabitsView } from '../features/habits/routes/HabitsView';
import { NotesView } from '../features/notes/routes/NotesView';
import { hapticLight } from '../lib/haptics';

type PlanTab = 'tasks' | 'timetable' | 'deadlines' | 'exams' | 'habits' | 'notes';

export const PlanHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PlanTab>('tasks');

  const tabs: { id: PlanTab; label: string; icon: React.FC<any>; accent: string }[] = [
    { id: 'tasks', label: 'Tasks', icon: CheckSquare, accent: '#569AFF' },
    { id: 'timetable', label: 'Classes', icon: GraduationCap, accent: '#9D65FF' },
    { id: 'deadlines', label: 'Deadlines', icon: Clock, accent: '#FF5D5D' },
    { id: 'exams', label: 'Exams', icon: Award, accent: '#FF5238' },
    { id: 'habits', label: 'Habits', icon: Flame, accent: '#1AD1B5' },
    { id: 'notes', label: 'Notes', icon: FileText, accent: '#E5C07B' },
  ];

  const currentTabObj = tabs.find((t) => t.id === activeTab) || tabs[0];

  return (
    <div className="min-h-screen px-5 pt-6 pb-24 text-[var(--color-text)]">
      {/* Oversized Segmented Section Title */}
      <div className="mb-6">
        <span
          className="text-[11px] font-mono uppercase tracking-widest font-bold"
          style={{ color: currentTabObj.accent }}
        >
          ● PLAN & FOCUS · {currentTabObj.label.toUpperCase()}
        </span>
        <h1
          className="font-extrabold tracking-[-0.04em] text-white leading-none mt-1"
          style={{ fontSize: 'clamp(36px, 10vw, 56px)' }}
        >
          {currentTabObj.label}.
        </h1>
      </div>

      {/* Pill Segmented Controls */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 no-scrollbar -mx-5 px-5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                hapticLight();
                setActiveTab(tab.id);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-mono font-bold whitespace-nowrap transition-all duration-200 active:scale-95 ${
                isSelected
                  ? 'bg-white text-black shadow-lg shadow-white/10'
                  : 'bg-white/[0.04] text-white/60 hover:text-white border border-white/10'
              }`}
            >
              <Icon size={14} style={{ color: isSelected ? '#000' : tab.accent }} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab View with smooth transition */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="mt-4"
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

export default PlanHub;
