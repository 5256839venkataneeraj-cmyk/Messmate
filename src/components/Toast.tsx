import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';

export const Toast: React.FC = () => {
  const toast = useAppStore(state => state.toast);
  const hideToast = useAppStore(state => state.hideToast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      hideToast();
    }, toast.duration ?? 5000);

    return () => clearTimeout(timer);
  }, [toast, hideToast]);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-20 left-0 right-0 z-50 flex justify-center pointer-events-none px-4"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.95 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#1A1F26] border border-[rgba(255,255,255,0.12)] shadow-2xl backdrop-blur-md max-w-md w-full"
          >
            <div className="flex-1 text-sm font-medium text-[#F4F1EA]">
              {toast.message}
            </div>

            {toast.undoAction && (
              <button
                type="button"
                onClick={async () => {
                  if (toast.undoAction) {
                    await toast.undoAction();
                  }
                  hideToast();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[rgba(255,176,32,0.15)] text-[#FFB020] text-xs font-semibold hover:bg-[rgba(255,176,32,0.25)] active:scale-95 transition-all"
              >
                <RotateCcw size={14} />
                <span>Undo</span>
              </button>
            )}

            <button
              type="button"
              onClick={hideToast}
              aria-label="Close notification"
              className="p-1 rounded-lg text-[#8A93A0] hover:text-[#F4F1EA] active:scale-95 transition-colors"
            >
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
