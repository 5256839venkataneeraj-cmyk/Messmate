import React, { useState, useEffect } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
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
import { ErrorBoundary } from '../components/ErrorBoundary';

type PlanTab = 'tasks' | 'timetable' | 'deadlines' | 'exams' | 'habits' | 'notes';

const VALID_TABS: PlanTab[] = ['tasks', 'timetable', 'deadlines', 'exams', 'habits', 'notes'];

export const PlanHub: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const getInitialTab = (): PlanTab => {
    const fromState = (location.state as any)?.tab;
    if (fromState && VALID_TABS.includes(fromState)) return fromState;

    const fromQuery = searchParams.get('tab') as PlanTab;
    if (fromQuery && VALID_TABS.includes(fromQuery)) return fromQuery;

    return 'tasks';
  };

  const [activeTab, setActiveTab] = useState<PlanTab>(getInitialTab);

  // Sync tab with URL search parameter if changed externally
  useEffect(() => {
    const tabParam = searchParams.get('tab') as PlanTab;
    if (tabParam && VALID_TABS.includes(tabParam) && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (id: string) => {
    const valid = id as PlanTab;
    setActiveTab(valid);
    setSearchParams({ tab: valid }, { replace: true });
  };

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
            onChange={handleTabChange}
            ariaLabel="Plan & Study navigation"
            accent="var(--color-primary, #FFB020)"
          />
        </div>
      </div>

      {/* Render active module view protected by ErrorBoundary */}
      <div id={`tabpanel-${activeTab}`} role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
        {activeTab === 'tasks' && (
          <ErrorBoundary fallbackTitle="Unable to load Tasks view">
            <TasksView />
          </ErrorBoundary>
        )}
        {activeTab === 'timetable' && (
          <ErrorBoundary fallbackTitle="Unable to load Timetable view">
            <TimetableEditor />
          </ErrorBoundary>
        )}
        {activeTab === 'deadlines' && (
          <ErrorBoundary fallbackTitle="Unable to load Deadlines view">
            <AssignmentsView />
          </ErrorBoundary>
        )}
        {activeTab === 'exams' && (
          <ErrorBoundary fallbackTitle="Unable to load Exams view">
            <ExamsView />
          </ErrorBoundary>
        )}
        {activeTab === 'habits' && (
          <ErrorBoundary fallbackTitle="Unable to load Habits view">
            <HabitsView />
          </ErrorBoundary>
        )}
        {activeTab === 'notes' && (
          <ErrorBoundary fallbackTitle="Unable to load Notes view">
            <NotesView />
          </ErrorBoundary>
        )}
      </div>
    </div>
  );
};
