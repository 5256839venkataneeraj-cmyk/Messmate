import React from 'react';

interface SplitTextProps {
  children: string;
  className?: string;
  wordClassName?: string;
  charClassName?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'span' | 'div';
}

export const SplitText: React.FC<SplitTextProps> = ({
  children,
  className = '',
  wordClassName = 'inline-block overflow-hidden',
  charClassName = 'inline-block transition-transform duration-500 ease-out',
  as: Component = 'span',
}) => {
  const words = children.split(' ');

  return (
    <Component className={className}>
      {words.map((word, wordIndex) => (
        <span key={wordIndex} className={`${wordClassName} mr-[0.25em] last:mr-0 align-top`}>
          <span className={charClassName} data-split-word>
            {word}
          </span>
        </span>
      ))}
    </Component>
  );
};
