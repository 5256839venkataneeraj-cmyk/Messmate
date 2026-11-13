import React from 'react';
import * as Icons from 'lucide-react';

interface CategoryIconProps {
  name: string;
  size?: number;
  className?: string;
  color?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  name,
  size = 20,
  className = '',
  color,
}) => {
  // Lucide icon dynamic resolution
  const LucideIcon = (Icons as unknown as Record<string, React.ComponentType<{ size?: number; className?: string; color?: string }>>)[name] || Icons.HelpCircle;

  return <LucideIcon size={size} className={className} color={color} />;
};
