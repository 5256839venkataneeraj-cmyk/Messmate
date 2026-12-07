import React, { useState, useEffect } from 'react';
import { Sparkles, Moon, Sun, Flame, Check } from 'lucide-react';

export type CosmicThemeId = 'cosmic' | 'aurora' | 'nova';

export interface ThemeConfig {
  id: CosmicThemeId;
  label: string;
  desc: string;
  previewGradient: string;
  accent: string;
}

export const COSMIC_THEMES: ThemeConfig[] = [
  {
    id: 'cosmic',
    label: 'Cosmic Night',
    desc: 'Deep space violet & cyan',
    previewGradient: 'linear-gradient(135deg, #8b5cf6, #22d3ee)',
    accent: '#8b5cf6',
  },
  {
    id: 'aurora',
    label: 'Aurora Borealis',
    desc: 'Northern lights emerald & teal',
    previewGradient: 'linear-gradient(135deg, #10b981, #06b6d4)',
    accent: '#10b981',
  },
  {
    id: 'nova',
    label: 'Stellar Nova',
    desc: 'Sunset nebula magenta & flare',
    previewGradient: 'linear-gradient(135deg, #f43f5e, #fb923c)',
    accent: '#f43f5e',
  },
];

interface CosmicThemeControlsProps {
  starsEnabled: boolean;
  onToggleStars: (enabled: boolean) => void;
}

export const CosmicThemeControls: React.FC<CosmicThemeControlsProps> = ({
  starsEnabled,
  onToggleStars,
}) => {
  const [currentTheme, setCurrentTheme] = useState<CosmicThemeId>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('messmate_cosmic_theme') as CosmicThemeId;
      if (saved && ['cosmic', 'aurora', 'nova'].includes(saved)) {
        return saved;
      }
    }
    return 'cosmic';
  });

  const [isOpen, setIsOpen] = useState(false);

  const applyTheme = (theme: CosmicThemeId) => {
    setCurrentTheme(theme);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-cosmic-theme', theme);
      try {
        localStorage.setItem('messmate_cosmic_theme', theme);
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    // Initial sync
    const saved = (localStorage.getItem('messmate_cosmic_theme') as CosmicThemeId) || 'cosmic';
    applyTheme(saved);
  }, []);

  const activeThemeMeta = COSMIC_THEMES.find((t) => t.id === currentTheme) || COSMIC_THEMES[0];

  return (
    <div className="relative inline-block text-left">
      <div className="flex items-center gap-1.5">
        {/* Stars on/off Toggle Button */}
        <button
          type="button"
          onClick={() => onToggleStars(!starsEnabled)}
          className={`px-2.5 py-1.5 rounded-xl border text-xs font-mono transition-all flex items-center gap-1.5 ${
            starsEnabled
              ? 'bg-primary/15 border-primary/40 text-text shadow-sm shadow-primary/20'
              : 'bg-surface border-border/50 text-text-muted hover:text-text'
          }`}
          title={starsEnabled ? 'Turn starfield animation off' : 'Turn starfield animation on'}
        >
          <Sparkles
            className={`w-3.5 h-3.5 ${starsEnabled ? 'text-primary animate-pulse' : 'text-text-muted'}`}
          />
          <span className="hidden sm:inline">{starsEnabled ? 'Stars: On' : 'Stars: Off'}</span>
        </button>

        {/* Theme Picker Dropdown Button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="px-2.5 py-1.5 rounded-xl bg-surface border border-border hover:border-primary/50 text-xs font-medium text-text flex items-center gap-1.5 transition-all shadow-sm"
          title="Change cosmic visual theme"
        >
          <span
            className="w-2.5 h-2.5 rounded-full inline-block shadow-sm"
            style={{ background: activeThemeMeta.previewGradient }}
          />
          <span className="hidden sm:inline">{activeThemeMeta.label}</span>
        </button>
      </div>

      {/* Floating Theme Selection Popover */}
      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#0b1028]/95 border border-white/15 p-2 shadow-2xl backdrop-blur-xl z-50 space-y-1">
            <div className="px-2 py-1 text-[11px] font-mono text-muted uppercase tracking-wider">
              Cosmic Themes
            </div>

            {COSMIC_THEMES.map((theme) => {
              const isSelected = currentTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    applyTheme(theme.id);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between text-xs transition-colors ${
                    isSelected
                      ? 'bg-white/10 text-white font-medium border border-white/20'
                      : 'text-muted hover:text-white hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm"
                      style={{ background: theme.previewGradient }}
                    />
                    <div>
                      <p className="font-semibold text-text">{theme.label}</p>
                      <p className="text-[10px] text-text-muted">{theme.desc}</p>
                    </div>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
