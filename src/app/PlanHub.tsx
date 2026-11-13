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

type PlanTab = 'tasks' | 'timetable' | 'deadlines' | 'exams' | 'habits' | 'notes';

export const PlanHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PlanTab>('tasks');

  const tabs: { id: PlanTab; label: string; icon: React.FC<any>; color: string }[] = [
    { id: 'tasks', label: 'Tasks', icon: CheckSquare, color: 'text-info' },
    { id: 'timetable', label: 'Classes', icon: GraduationCap, color: 'text-secondary' },
    { id: 'deadlines', label: 'Deadlines', icon: Clock, color: 'text-danger' },
    { id: 'exams', label: 'Exams', icon: Award, color: 'text-warning' },
    { id: 'habits', label: 'Habits', icon: Flame, color: 'text-success' },
    { id: 'notes', label: 'Notes', icon: FileText, color: 'text-text-muted' },
  ];

  return (
    <div className="min-h-screen pb-24">
      {/* Top Segmented Tabs Strip */}
      <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border/60 px-4 py-2.5">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none max-w-4xl mx-auto justify-start sm:justify-center">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-primary text-background shadow-md'
                    : 'bg-surface/60 text-text-muted hover:text-text hover:bg-surface border border-border/40'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-background' : tab.color}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Render active module view */}
      <div>
        {activeTab === 'tasks' && <TasksView />}
        {activeTab === 'timetable' && <TimetableEditor />}
        {activeTab === 'deadlines' && <AssignmentsView />}
        {activeTab === 'exams' && <ExamsView />}
        {activeTab === 'habits' && <HabitsView />}
        {activeTab === 'notes' && <NotesView />}
      </div>
    </div>
  );
};
