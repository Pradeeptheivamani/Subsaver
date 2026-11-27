import React from 'react';

export interface LogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  variant?: 'emblem' | 'icon';
  alt?: string;
}

const sizeMap: Record<NonNullable<LogoProps['size']>, string> = {
  xs: 'h-6 w-auto',
  sm: 'h-8 w-auto',
  md: 'h-10 w-auto',
  lg: 'h-12 w-auto',
  xl: 'h-16 w-auto',
  '2xl': 'h-20 w-auto',
};

export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  variant = 'emblem',
  alt = 'Subscription Saver',
}) => {
  const src = variant === 'icon' ? '/logo-icon.png' : '/logo.png';
  const sizeClass = size ? sizeMap[size] : '';

  return (
    <img
      src={src}
      alt={alt}
      className={`object-contain select-none shrink-0 transition-transform duration-200 ${sizeClass} ${className}`.trim()}
      loading="eager"
      decoding="async"
    />
  );
};

export default Logo;
