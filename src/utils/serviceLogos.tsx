import type { ReactNode } from 'react';

export function getServiceLogo(name: string, size: 'sm' | 'md' | 'lg'): ReactNode | null {
  const normalized = name.toLowerCase().trim();

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  };

  const iconSize = iconSizes[size];

  // 1. Netflix
  if (normalized.includes('netflix')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-rose-600 to-red-700 shadow-xs">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={iconSize}
          aria-label="Netflix logo"
        >
          {/* Left vertical bar */}
          <path d="M4 2H8.5V22H4V2Z" fill="#FFFFFF" fillOpacity="0.85" />
          {/* Right vertical bar */}
          <path d="M15.5 2H20V22H15.5V2Z" fill="#FFFFFF" fillOpacity="0.85" />
          {/* Diagonal ribbon */}
          <path d="M4 2H8.6L20 22H15.4L4 2Z" fill="#FFFFFF" />
        </svg>
      </div>
    );
  }

  // 2. Spotify
  if (normalized.includes('spotify')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-emerald-500 shadow-xs">
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={`${iconSize} text-white`}
          aria-label="Spotify logo"
        >
          <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.586 14.424c-.18.295-.563.387-.857.207-2.35-1.436-5.308-1.76-8.792-.963-.335.077-.67-.133-.746-.468-.077-.335.132-.67.467-.746 3.808-.87 7.076-.503 9.72 1.113.295.18.388.563.208.857zm1.226-2.724c-.227.368-.711.484-1.08.257-2.69-1.653-6.79-2.133-9.972-1.168-.413.126-.85-.107-.975-.52-.125-.414.108-.85.52-.976 3.633-1.102 8.147-.568 11.25 1.34.37.226.485.71.257 1.067zm.105-2.836C14.692 8.95 9.375 8.775 6.297 9.71c-.495.15-1.02-.13-1.17-.625-.15-.494.13-1.02.625-1.17 3.535-1.072 9.404-.866 13.115 1.337.445.264.59.84.327 1.285-.264.445-.84.59-1.285.326z" />
        </svg>
      </div>
    );
  }

  // 3. Amazon Prime / Prime Video
  if (normalized.includes('prime') || normalized.includes('amazon')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-[#002F4C]">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={iconSize}
          aria-label="Amazon Prime logo"
        >
          {/* Prime smile arrow */}
          <path
            d="M4.5 14.2c3.8 2.6 8.8 2.6 13.2.3.4-.2.9.2.6.6-4.5 3.3-10.2 3.2-14.3.4-.3-.2-.1-.7.5-.5z"
            fill="#FF9900"
          />
          <path
            d="M18.8 13.5c-.3.4-1.2.6-1.8.6-.2 0-.3-.2-.1-.3.8-.7 1.4-1.6 1.6-2.1.1-.3.4-.2.4.1.1.6.4 1.3.8 1.8.2.2 0 .4-.2.3-.2-.1-.5-.2-.7-.4z"
            fill="#FF9900"
          />
          <path
            d="M7 6.5h3.2c1.7 0 2.8.9 2.8 2.3 0 1.5-1.1 2.3-2.8 2.3H8.8v2.4H7V6.5zm1.8 3.3h1.2c.7 0 1.2-.4 1.2-1s-.5-1-1.2-1H8.8v2z"
            fill="#00A8E1"
          />
          <path
            d="M14 8.7h1.6v1c.3-.7 1-1.1 1.8-1.1v1.8c-.2 0-.4 0-.6 0-1 0-1.6.7-1.6 1.8v2.3H14V8.7z"
            fill="#00A8E1"
          />
        </svg>
      </div>
    );
  }

  // 4. YouTube / YouTube Premium
  if (normalized.includes('youtube')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-red-500 to-rose-600 shadow-xs">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={iconSize}
          aria-label="YouTube logo"
        >
          <path
            d="M21.582 6.186a2.75 2.75 0 0 0-1.936-1.948C17.938 3.75 12 3.75 12 3.75s-5.938 0-7.646.488a2.75 2.75 0 0 0-1.936 1.948C2 7.904 2 12 2 12s0 4.096.418 5.814a2.75 2.75 0 0 0 1.936 1.948C6.062 20.25 12 20.25 12 20.25s5.938 0 7.646-.488a2.75 2.75 0 0 0 1.936-1.948C22 16.096 22 12 22 12s0-4.096-.418-5.814z"
            fill="#FFFFFF"
          />
          <polygon points="10,15 15.5,12 10,9" fill="#E50914" />
        </svg>
      </div>
    );
  }

  // 5. JioHotstar / Disney+ Hotstar
  if (normalized.includes('hotstar') || normalized.includes('jiohotstar') || normalized.includes('disney')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 shadow-xs">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={iconSize}
          aria-label="JioHotstar logo"
        >
          <defs>
            <linearGradient id="hotstar-star-gradient" x1="4" y1="4" x2="20" y2="20" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFCE00" />
              <stop offset="0.5" stopColor="#FF9000" />
              <stop offset="1" stopColor="#FF5500" />
            </linearGradient>
          </defs>
          {/* Disney cyan dynamic arch */}
          <path
            d="M3.5 15.2C4.6 9.4 9 5 15.6 3.8"
            stroke="#00B5FF"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Iconic Hotstar Star */}
          <path
            d="M12 4.5c.35 0 .65.25.75.6l1.25 3.5c.15.45.55.75 1.05.8l3.7.5c.5.07.7.6.35.9l-2.7 2.5c-.35.3-.5.8-.4 1.25l.65 3.7c.1.5-.4.8-.8.55L12.5 17c-.4-.2-.9-.2-1.3 0l-3.35 1.8c-.4.25-.9-.05-.8-.55l.65-3.7c.1-.45-.05-.95-.4-1.25L4.6 10.8c-.35-.3-.15-.83.35-.9l3.7-.5c.5-.05.9-.35 1.05-.8l1.25-3.5c.1-.35.4-.6.75-.6z"
            fill="url(#hotstar-star-gradient)"
          />
        </svg>
      </div>
    );
  }

  // 6. SonyLIV
  if (normalized.includes('sonyliv') || normalized.includes('sony')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 shadow-xs">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={iconSize}
          aria-label="SonyLIV logo"
        >
          <path d="M4 6h4v12H4z" fill="#00E5FF" />
          <path d="M10 6h4l3 7.5L20 6h4l-5 12h-4z" fill="#FFA500" />
        </svg>
      </div>
    );
  }

  // 7. Zee5
  if (normalized.includes('zee5') || normalized.includes('zee')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-purple-700 to-fuchsia-800 shadow-xs">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={iconSize}
          aria-label="Zee5 logo"
        >
          <circle cx="12" cy="12" r="9" stroke="url(#zee-grad)" strokeWidth="3" />
          <path d="M8 8.5h7.5l-6 7H16" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <defs>
            <linearGradient id="zee-grad" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse">
              <stop stopColor="#8A2BE2" />
              <stop offset="0.5" stopColor="#FF1493" />
              <stop offset="1" stopColor="#00FFFF" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    );
  }

  // 8. Apple One / Apple Music / Apple TV / iCloud
  if (normalized.includes('apple') || normalized.includes('icloud')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-slate-600 to-slate-700 shadow-xs">
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={`${iconSize} text-white`}
          aria-label="Apple logo"
        >
          <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.84c.66-.82 1.11-1.96.99-3.1-.96.04-2.13.65-2.82 1.45-.61.71-1.14 1.87-.99 2.98 1.07.08 2.16-.54 2.82-1.33z" />
        </svg>
      </div>
    );
  }

  // 9. Google One / Google Drive / Google Workspace
  if (normalized.includes('google')) {
    return (
      <div className="flex h-full w-full items-center justify-center rounded-xl bg-white shadow-xs ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
        <svg
          viewBox="0 0 24 24"
          className={iconSize}
          aria-label="Google logo"
        >
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            fill="#EA4335"
          />
        </svg>
      </div>
    );
  }

  // Any other service defaults to null (falls back to colored letter avatar)
  return null;
}
