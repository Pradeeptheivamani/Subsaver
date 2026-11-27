import { useState, useMemo, useEffect } from 'react';
import { avatarColorFor } from '../../utils/avatarColor';
import { resolveBrandLogo, recordWorkingLogo } from '../../utils/brandLogo';

interface Props {
  name: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizes = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
};

export default function LetterAvatar({ name, logoUrl, size = 'md', className = '' }: Props) {
  // Resolve candidate URLs across all supported logo sources
  const candidateUrls = useMemo(() => {
    const resolved = resolveBrandLogo(name);
    const urls: string[] = [];

    // 1. Explicitly saved logoUrl from database if valid
    if (logoUrl && typeof logoUrl === 'string' && logoUrl.trim().length > 0) {
      urls.push(logoUrl.trim());
    }

    // 2. Candidate waterfall (Simple Icons, Google 128px, Unavatar, DuckDuckGo)
    for (const u of resolved.candidateUrls) {
      if (!urls.includes(u)) {
        urls.push(u);
      }
    }

    return urls;
  }, [name, logoUrl]);

  const [candidateIndex, setCandidateIndex] = useState(0);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [hasFailedAll, setHasFailedAll] = useState(false);

  // Reset index when name or logoUrl changes
  useEffect(() => {
    setCandidateIndex(0);
    setImageLoaded(false);
    setHasFailedAll(false);
  }, [name, logoUrl]);

  const currentUrl = candidateUrls[candidateIndex];

  // Letter & background styling for clean fallback
  const letter = (name || '?').charAt(0).toUpperCase();
  const { bg, text } = avatarColorFor(name);

  // If all logo candidates failed, render the clean fallback letter avatar
  if (hasFailedAll || !currentUrl) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl font-bold shadow-xs select-none ${sizes[size]} ${bg} ${text} ${className}`}
        aria-hidden="true"
      >
        {letter}
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1 shadow-xs transition-shadow hover:shadow-sm dark:border-slate-700/80 dark:bg-slate-800 ${sizes[size]} ${className}`}
    >
      {/* Fallback Letter Avatar shown during loading until image finishes rendering */}
      {!imageLoaded && (
        <div
          className={`absolute inset-0 flex items-center justify-center font-bold select-none ${bg} ${text} opacity-90`}
          aria-hidden="true"
        >
          {letter}
        </div>
      )}

      {/* Dynamic Brand Logo with waterfall failover */}
      <img
        src={currentUrl}
        alt={`${name} official brand logo`}
        loading="lazy"
        decoding="async"
        onLoad={() => {
          setImageLoaded(true);
          recordWorkingLogo(name, currentUrl);
        }}
        onError={() => {
          // Advance to next candidate in waterfall
          if (candidateIndex + 1 < candidateUrls.length) {
            setCandidateIndex(prev => prev + 1);
            setImageLoaded(false);
          } else {
            // All remote sources exhausted: fallback to letter avatar cleanly
            setHasFailedAll(true);
          }
        }}
        className={`relative z-10 h-full w-full object-contain transition-opacity duration-200 ${
          imageLoaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
