import React from 'react';
import type { ModuleId } from '../db/schema';

export interface HomeWidgetDef {
  id: string;
  title: string;
  size: 'compact' | 'wide';
  component: React.ComponentType<any>;
  defaultOrder: number;
}

export interface QuickActionDef {
  id: string;
  label: string;
  icon: string;
  component: React.ComponentType<any>;
}

export interface SearchResultItem {
  id: string;
  moduleId: ModuleId;
  title: string;
  subtitle?: string;
  route: string;
  badge?: string;
  accentColor?: string;
}

export interface ReminderItem {
  id: string;
  moduleId: ModuleId;
  title: string;
  body: string;
  timeMs: number;
}

export interface FeatureModule {
  id: ModuleId;
  name: string;
  description: string;
  icon: string;
  accentToken: string; // e.g. '#FFB020' or 'var(--color-primary)'
  defaultEnabled: boolean;
  route: string;
  lazyComponent: React.LazyExoticComponent<React.ComponentType<any>>;
  tabBarEligible: boolean;
  homeWidgets?: HomeWidgetDef[];
  quickActions?: QuickActionDef[];
  searchProvider?: (query: string) => Promise<SearchResultItem[]>;
  exportProvider?: () => Promise<any>;
  importProvider?: (data: any) => Promise<void>;
  reminderProvider?: () => Promise<ReminderItem[]>;
}

// Registry map
const registry = new Map<ModuleId, FeatureModule>();

export function registerFeature(feature: FeatureModule): void {
  registry.set(feature.id, feature);
}

export function getFeature(id: ModuleId): FeatureModule | undefined {
  return registry.get(id);
}

export function getAllFeatures(): FeatureModule[] {
  return Array.from(registry.values());
}
