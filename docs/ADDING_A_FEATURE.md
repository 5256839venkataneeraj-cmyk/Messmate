# Adding a New Feature Module to MessMate

MessMate uses an extensible registry architecture (`src/features/registry.ts`). Every productivity module is self-contained and registers with the host app without modifying core navigation or database migrations manually.

---

## Architecture of a Feature Module

```
src/features/<feature-id>/
├── components/          # UI widgets, cards, and modal sheets
├── db/                  # Dexie table repositories and queries
├── lib/                 # Pure algorithms, parsers, and calculators
├── routes/              # Lazy-loaded page component (e.g. TasksView.tsx)
├── widgets/             # Compact or wide widgets exported to Today dashboard
├── tests/               # Dedicated Vitest unit test suite
└── index.ts             # FeatureModule declaration + registration
```

---

## 4-Step Guide to Add a Feature

### Step 1: Define Table Schema in `src/db/schema.ts`
Add TypeScript interfaces for your data entities and include any new tables in `MessMateDB`:
```ts
export interface ProjectItem {
  id: string;
  name: string;
  dueDate?: number;
}
```

### Step 2: Implement the Feature Logic & UI
Write your pure functions and React views with Midnight Canteen styling:
```tsx
// src/features/projects/routes/ProjectsView.tsx
export default function ProjectsView() {
  return <div>My Projects</div>;
}
```

### Step 3: Create the Feature Module Object
In `src/features/<id>/index.ts`:
```ts
import React from 'react';
import { registerFeature, type FeatureModule } from '../registry';

export const projectsFeature: FeatureModule = {
  id: 'projects',
  name: 'Projects',
  description: 'Track lab projects and term papers',
  icon: 'FolderGit2',
  accentToken: '#6AA9FF',
  defaultEnabled: true,
  route: '/app/projects',
  lazyComponent: React.lazy(() => import('./routes/ProjectsView')),
  tabBarEligible: true,
  homeWidgets: [
    {
      id: 'projects_widget',
      title: 'Active Projects',
      size: 'compact',
      component: ProjectSummaryWidget,
      defaultOrder: 5,
    },
  ],
  searchProvider: async (query) => {
    // Return matching items for global search (Cmd+K)
    return [];
  },
};

// Register feature into the registry
registerFeature(projectsFeature);
```

### Step 4: Import in the App Initializer
Import the feature index file in `src/features/index.ts` so it registers on startup.

---

## Zero-Cost Guarantee
If a module is toggled off by the user in **Settings > Features**:
- Its lazy component chunk is never downloaded.
- Its widgets are automatically hidden from the Today dashboard.
- Its quick actions and search providers are skipped.
- Its data remains safely preserved in IndexedDB.
