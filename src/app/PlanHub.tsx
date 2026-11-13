import React, { useState } from 'react';
import {
  CheckSquare,
  GraduationCap,
  Clock,
  Award,
  Flame,
  FileText,
} from 'lucide-react';
import { LiquidGlassTabs } from '../components/LiquidGlassTabs';
import { TasksView } from '../features/tasks/routes/TasksView';
import { TimetableEditor } from '../features/timetable/routes/TimetableEditor';
import { AssignmentsView } from '../features/assignments/routes/AssignmentsView';
import { ExamsView } from '../features/assignments/routes/ExamsView';
import { HabitsView } from '../features/habits/routes/HabitsView';
import { NotesView } from '../features/notes/routes/NotesView';

type PlanTab = 'tasks' | 'timetable' | 'deadlines' | 'exams' | 'habits' | 'notes';

export const PlanHub: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PlanTab>('tasks');

  const tabs = [
    { id: 'tasks', label: 'Tasks', icon: CheckSquare, color: 'text-info' },
    { id: 'timetable', label: 'Classes', icon: GraduationCap, color: 'text-secondary' },
    { id: 'deadlines', label: 'Deadlines', icon: Clock, color: 'text-danger' },
    { id: 'exams', label: 'Exams', icon: Award, color: 'text-warning' },
    { id: 'habits', label: 'Habits', icon: Flame, color: 'text-success' },
    { id: 'notes', label: 'Notes', icon: FileText, color: 'text-text-muted' },
  ];

  return (
    <div className="min-h-screen pb-24">
      {/* Sub-tabs: Liquid Glass Tab Switcher for PlanHub Modules */}
      <div className="px-4 pt-6 pb-2 flex justify-center">
        <div className="overflow-x-auto no-scrollbar max-w-full px-2 py-1 flex justify-center">
          <LiquidGlassTabs
            tabs={tabs}
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as PlanTab)}
            ariaLabel="Plan & Study navigation"
            accent="var(--color-primary, #FFB020)"
          />
        </div>
      </div>

      {/* Render active module view */}
      <div id={`tabpanel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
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
