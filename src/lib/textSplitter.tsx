import React from 'react';

interface TextSplitterProps {
  text: string;
  by?: 'lines' | 'words' | 'chars';
  className?: string;
  innerClassName?: string;
}

/**
 * Tiny zero-dependency custom text splitter for editorial mask-reveals.
 * Wraps elements in overflow-hidden containers so inner text can slide up cleanly.
 */
export const TextSplitter: React.FC<TextSplitterProps> = ({
  text,
  by = 'words',
  className = '',
  innerClassName = 'split-inner inline-block transition-transform',
}) => {
  if (by === 'lines') {
    const lines = text.split('\n');
    return (
      <span className={`inline-block ${className}`}>
        {lines.map((line, i) => (
          <span key={i} className="block overflow-hidden">
            <span className={innerClassName}>{line}</span>
          </span>
        ))}
      </span>
    );
  }

  if (by === 'chars') {
    const chars = Array.from(text);
    return (
      <span className={`inline-flex flex-wrap ${className}`}>
        {chars.map((char, i) => (
          <span key={i} className="inline-block overflow-hidden">
            <span className={innerClassName}>{char === ' ' ? '\u00A0' : char}</span>
          </span>
        ))}
      </span>
    );
  }

  // Default: by words
  const words = text.split(' ');
  return (
    <span className={`inline-flex flex-wrap gap-x-[0.25em] ${className}`}>
      {words.map((word, i) => (
        <span key={i} className="inline-block overflow-hidden">
          <span className={innerClassName}>{word}</span>
        </span>
      ))}
    </span>
  );
};
