import React, { createContext, useContext, useSyncExternalStore } from 'react';

export interface MeshFlowAnchor {
  x: number;
  y: number;
  strength: number; // 0 to 1 (or slightly negative for repulsion overshoot)
  sigma?: number;   // Optional radius in px
  active?: boolean;
}

interface MeshFlowContextValue {
  getAnchor: () => MeshFlowAnchor | null;
  setAnchor: (anchor: MeshFlowAnchor) => void;
  clearAnchor: () => void;
  isCoupled: () => boolean;
  subscribe: (listener: () => void) => () => void;
}

// Global high-performance physics bus
let liveAnchor: MeshFlowAnchor | null = null;
let isAnchorActive = false;
const listeners = new Set<() => void>();

export const globalMeshFlowBus = {
  setAnchor(anchor: MeshFlowAnchor) {
    liveAnchor = anchor;
    if (!isAnchorActive && anchor.active !== false) {
      isAnchorActive = true;
      listeners.forEach((l) => l());
    }
  },
  clearAnchor() {
    liveAnchor = null;
    if (isAnchorActive) {
      isAnchorActive = false;
      listeners.forEach((l) => l());
    }
  },
  getAnchor(): MeshFlowAnchor | null {
    return liveAnchor;
  },
  isCoupled(): boolean {
    return isAnchorActive;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

const MeshFlowContext = createContext<MeshFlowContextValue>(globalMeshFlowBus);

export const MeshFlowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <MeshFlowContext.Provider value={globalMeshFlowBus}>
      {children}
    </MeshFlowContext.Provider>
  );
};

/**
 * Hook to access the MeshFlow anchor singularity.
 * - `getAnchor()` reads real-time coordinates at 60 FPS without re-rendering.
 * - `setAnchor(anchor)` updates the singularity with zero React component overhead.
 * - `clearAnchor()` clears the singularity.
 * - `isCoupled` is a reactive boolean state for UI display.
 */
export const useMeshFlowAnchor = () => {
  const context = useContext(MeshFlowContext) || globalMeshFlowBus;

  const isCoupled = useSyncExternalStore(
    context.subscribe,
    context.isCoupled,
    () => false
  );

  return {
    isCoupled,
    getAnchor: context.getAnchor,
    setAnchor: context.setAnchor,
    clearAnchor: context.clearAnchor,
  };
};
