import React from 'react';
import { Delete } from 'lucide-react';
import { hapticLight } from '../lib/haptics';

interface NumpadProps {
  value: string;
  onChange: (val: string) => void;
  onQuickAddAmount?: (increment: number) => void;
}

export const Numpad: React.FC<NumpadProps> = ({ value, onChange, onQuickAddAmount }) => {
  const handleDigit = (digit: string) => {
    hapticLight();
    if (digit === '.') {
      if (value.includes('.')) return;
      onChange(value === '' ? '0.' : value + '.');
      return;
    }
    // Prevent multiple leading zeroes
    if (value === '0') {
      onChange(digit);
      return;
    }
    // Limit to 2 decimal places if dot is present
    if (value.includes('.')) {
      const parts = value.split('.');
      if (parts[1] && parts[1].length >= 2) return;
    }
    // Max length 7 digits (~10 lakhs)
    if (value.replace('.', '').length >= 7) return;

    onChange(value + digit);
  };

  const handleBackspace = () => {
    hapticLight();
    if (value.length <= 1) {
      onChange('');
    } else {
      onChange(value.slice(0, -1));
    }
  };

  const handleQuickAdd = (amount: number) => {
    hapticLight();
    const current = parseFloat(value) || 0;
    const next = current + amount;
    onChange(next.toString());
  };

  const quickPills = [10, 20, 50, 100];
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'];

  return (
    <div className="flex flex-col gap-3 w-full">
      {/* Quick Amount Pills */}
      <div className="grid grid-cols-4 gap-2">
        {quickPills.map(amt => (
          <button
            key={amt}
            type="button"
            onClick={() => handleQuickAdd(amt)}
            className="py-2 rounded-xl bg-[var(--color-raised)] hover:bg-[rgba(255,176,32,0.15)] hover:text-[var(--color-primary)] active:scale-95 text-xs font-semibold text-[var(--color-muted)] transition-all border border-[var(--color-border)]"
          >
            +{amt}
          </button>
        ))}
      </div>

      {/* Grid of digits */}
      <div className="grid grid-cols-3 gap-2">
        {keys.map(k => {
          if (k === 'del') {
            return (
              <button
                key="del"
                type="button"
                onClick={handleBackspace}
                aria-label="Backspace"
                className="h-14 flex items-center justify-center rounded-2xl bg-[var(--color-raised)] text-[var(--color-text)] active:scale-95 border border-[var(--color-border-sm)] shadow-sm font-mono text-xl transition-all hover:bg-[rgba(255,93,93,0.15)] hover:text-[var(--color-danger)]"
              >
                <Delete size={22} />
              </button>
            );
          }

          return (
            <button
              key={k}
              type="button"
              onClick={() => handleDigit(k)}
              className="h-14 flex items-center justify-center rounded-2xl bg-[var(--color-raised)] text-[var(--color-text)] active:scale-95 border border-[var(--color-border-sm)] shadow-sm font-mono text-2xl font-semibold transition-all hover:border-[rgba(255,176,32,0.3)] active:bg-[rgba(255,176,32,0.1)]"
            >
              {k}
            </button>
          );
        })}
      </div>
    </div>
  );
};
