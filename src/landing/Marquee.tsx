import React from 'react';
import { Utensils, Coffee, Car, Printer, Shirt, ShoppingBag, Sparkles } from 'lucide-react';

export const Marquee: React.FC = () => {
  const items = [
    { label: 'Night Canteen Maggi', icon: Utensils, color: '#FFB020' },
    { label: 'Tea Stall Chai', icon: Coffee, color: '#FFC857' },
    { label: 'Main Gate Autos', icon: Car, color: '#6AA9FF' },
    { label: 'Xerox & Lab Notes', icon: Printer, color: '#B388FF' },
    { label: 'Weekend Laundry', icon: Shirt, color: '#80DEEA' },
    { label: 'Campus General Store', icon: ShoppingBag, color: '#FF8A65' },
    { label: 'Late Night Egg Bhurji', icon: Sparkles, color: '#3DDC97' },
  ];

  return (
    <div className="w-full overflow-hidden py-4 border-y border-[var(--color-border)] bg-[var(--color-raised)]/50 backdrop-blur-sm select-none">
      <div className="flex w-max animate-[marquee_25s_linear_infinite] hover:[animation-play-state:paused] gap-8">
        {[...items, ...items, ...items].map((item, idx) => {
          const Icon = item.icon;
          return (
            <div key={idx} className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text)] shrink-0">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${item.color}20`, color: item.color }}
              >
                <Icon size={14} />
              </span>
              <span>{item.label}</span>
              <span className="text-[var(--color-muted-sm)] mx-2">•</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
