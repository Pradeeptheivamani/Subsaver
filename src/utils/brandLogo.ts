// ── Client-side Dynamic Brand Logo Resolver & Waterfall Engine ──

export interface BrandLogoInfo {
  brand: string;
  domain: string;
  slug: string;
  logoUrl: string;
  candidateUrls: string[];
}

const CACHE_STORAGE_KEY = 'subsaver:logo_cache';
const memoryCache = new Map<string, string>();

// Initialize memory cache from localStorage if available
try {
  const stored = localStorage.getItem(CACHE_STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored) as Record<string, string>;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') {
        memoryCache.set(k, v);
      }
    }
  }
} catch {
  // ignore storage error
}

function persistCache(key: string, url: string) {
  memoryCache.set(key, url);
  try {
    const obj: Record<string, string> = {};
    for (const [k, v] of memoryCache.entries()) {
      obj[k] = v;
    }
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore quota error
  }
}

// Noise words in subscription plan descriptions
const NOISE_WORDS = new RegExp(
  '\\b(4k|uhd|hd|pro|plus|premium|family|individual|student|duo|team|teams|business|' +
    'enterprise|standard|basic|annual|monthly|quarterly|yearly|pass|vip|subscription|' +
    'membership|cloud|services|service|app|all apps|one|personal|starter|tier \\d+)\\b',
  'gi',
);

// Comprehensive dictionary of brand domains across Entertainment, Music, Software, Cloud, Productivity, Gaming, Education, Fitness, Shopping, Finance
const KNOWN_DOMAINS: Record<string, string> = {
  // Entertainment & OTT
  netflix: 'netflix.com',
  spotify: 'spotify.com',
  primevideo: 'primevideo.com',
  amazonprime: 'amazon.com',
  amazon: 'amazon.com',
  disneyplus: 'disneyplus.com',
  disney: 'disneyplus.com',
  hotstar: 'hotstar.com',
  jiohotstar: 'hotstar.com',
  sonyliv: 'sonyliv.com',
  zee5: 'zee5.com',
  hulu: 'hulu.com',
  hbo: 'max.com',
  max: 'max.com',
  paramount: 'paramountplus.com',
  peacock: 'peacocktv.com',
  appletv: 'tv.apple.com',
  youtube: 'youtube.com',
  youtubepremium: 'youtube.com',
  youtubemusic: 'music.youtube.com',
  crunchyroll: 'crunchyroll.com',
  twitch: 'twitch.tv',
  vimeo: 'vimeo.com',
  audible: 'audible.com',
  storytel: 'storytel.com',
  pocketcasts: 'pocketcasts.com',

  // Music
  applemusic: 'music.apple.com',
  tidal: 'tidal.com',
  deezer: 'deezer.com',
  soundcloud: 'soundcloud.com',
  gaana: 'gaana.com',
  jiosaavn: 'jiosaavn.com',
  saavn: 'jiosaavn.com',
  wynk: 'wynk.in',
  amazonmusic: 'music.amazon.com',

  // Cloud & Developer Software
  github: 'github.com',
  gitlab: 'gitlab.com',
  vercel: 'vercel.com',
  netlify: 'netlify.com',
  aws: 'aws.amazon.com',
  azure: 'azure.microsoft.com',
  gcp: 'cloud.google.com',
  googlecloud: 'cloud.google.com',
  googleone: 'one.google.com',
  googledrive: 'drive.google.com',
  googleworkspace: 'workspace.google.com',
  google: 'google.com',
  dropbox: 'dropbox.com',
  icloud: 'icloud.com',
  apple: 'apple.com',
  appleone: 'apple.com',
  onedrive: 'onedrive.live.com',
  box: 'box.com',
  digitalocean: 'digitalocean.com',
  heroku: 'heroku.com',
  cloudflare: 'cloudflare.com',
  supabase: 'supabase.com',
  docker: 'docker.com',
  postman: 'postman.com',
  jetbrains: 'jetbrains.com',
  sentry: 'sentry.io',
  datadog: 'datadoghq.com',
  mongodb: 'mongodb.com',

  // AI & Productivity
  chatgpt: 'openai.com',
  openai: 'openai.com',
  claude: 'anthropic.com',
  anthropic: 'anthropic.com',
  midjourney: 'midjourney.com',
  perplexity: 'perplexity.ai',
  copilot: 'github.com',
  notion: 'notion.so',
  figma: 'figma.com',
  canva: 'canva.com',
  adobe: 'adobe.com',
  creativecloud: 'adobe.com',
  photoshop: 'adobe.com',
  slack: 'slack.com',
  zoom: 'zoom.us',
  linear: 'linear.app',
  asana: 'asana.com',
  trello: 'trello.com',
  jira: 'atlassian.com',
  confluence: 'atlassian.com',
  atlassian: 'atlassian.com',
  clickup: 'clickup.com',
  monday: 'monday.com',
  basecamp: 'basecamp.com',
  airtable: 'airtable.com',
  coda: 'coda.io',
  loom: 'loom.com',
  miro: 'miro.com',
  grammarly: 'grammarly.com',
  todoist: 'todoist.com',
  evernote: 'evernote.com',
  roam: 'roamresearch.com',
  obsidian: 'obsidian.md',
  microsoft365: 'office.com',
  office365: 'office.com',
  microsoft: 'microsoft.com',

  // Gaming
  xbox: 'xbox.com',
  playstation: 'playstation.com',
  psplus: 'playstation.com',
  nintendo: 'nintendo.com',
  steam: 'steampowered.com',
  epicgames: 'epicgames.com',
  discord: 'discord.com',
  roblox: 'roblox.com',
  ea: 'ea.com',
  ubisoft: 'ubisoft.com',

  // Education & Learning
  duolingo: 'duolingo.com',
  coursera: 'coursera.org',
  udemy: 'udemy.com',
  skillshare: 'skillshare.com',
  masterclass: 'masterclass.com',
  edx: 'edx.org',
  datacamp: 'datacamp.com',
  codecademy: 'codecademy.com',
  leetcode: 'leetcode.com',
  brilliant: 'brilliant.org',
  quizlet: 'quizlet.com',
  chegg: 'chegg.com',
  linkedin: 'linkedin.com',
  learning: 'linkedin.com',
  medium: 'medium.com',
  substack: 'substack.com',
  nytimes: 'nytimes.com',
  wsj: 'wsj.com',

  // Fitness & Health
  cultfit: 'cult.fit',
  cult: 'cult.fit',
  strava: 'strava.com',
  myfitnesspal: 'myfitnesspal.com',
  whoop: 'whoop.com',
  fitbit: 'fitbit.com',
  headspace: 'headspace.com',
  calm: 'calm.com',
  peloton: 'onepeloton.com',
  zwift: 'zwift.com',
  nike: 'nike.com',
  gymshark: 'gymshark.com',

  // Shopping, Food & Delivery
  swiggy: 'swiggy.com',
  zomato: 'zomato.com',
  blinkit: 'blinkit.com',
  zepto: 'zeptonow.com',
  instacart: 'instacart.com',
  uber: 'uber.com',
  ubereats: 'ubereats.com',
  walmart: 'walmart.com',

  // Finance & Security
  zerodha: 'zerodha.com',
  groww: 'groww.in',
  cred: 'cred.club',
  paytm: 'paytm.com',
  phonepe: 'phonepe.com',
  tradingview: 'tradingview.com',
  nordvpn: 'nordvpn.com',
  expressvpn: 'expressvpn.com',
  surfshark: 'surfshark.com',
  onepassword: '1password.com',
  '1password': '1password.com',
  bitwarden: 'bitwarden.com',
  lastpass: 'lastpass.com',
  proton: 'proton.me',
  protonmail: 'proton.me',
  protonvpn: 'protonvpn.com',
};

/**
 * Extracts a normalized brand name, domain and slug from any subscription name.
 */
export function identifyBrand(rawName: string): { brand: string; domain: string; slug: string } {
  const trimmed = (rawName || '').trim().toLowerCase();

  // 1. Direct domain check
  const domainMatch = trimmed.match(/\b([a-z0-9-]+(?:\.[a-z0-9-]+)+)\b/i);
  if (domainMatch && domainMatch[1].includes('.')) {
    const d = domainMatch[1].toLowerCase();
    const b = d.split('.')[0];
    return {
      brand: b,
      domain: d,
      slug: b.replace(/[^a-z0-9]/g, ''),
    };
  }

  // 2. Strip noise words and punctuation
  let clean = trimmed.replace(NOISE_WORDS, ' ').trim();
  clean = clean.replace(/[^a-z0-9\s.-]/g, '').trim();

  const tokens = clean.split(/\s+/).filter(Boolean);
  const primaryWord = tokens[0] || 'app';
  const combinedSlug = tokens.join('').replace(/[^a-z0-9]/g, '');
  const primarySlug = primaryWord.replace(/[^a-z0-9]/g, '');

  if (KNOWN_DOMAINS[combinedSlug]) {
    return {
      brand: primaryWord,
      domain: KNOWN_DOMAINS[combinedSlug],
      slug: combinedSlug,
    };
  }

  if (KNOWN_DOMAINS[primarySlug]) {
    return {
      brand: primaryWord,
      domain: KNOWN_DOMAINS[primarySlug],
      slug: primarySlug,
    };
  }

  const domain = `${primarySlug || 'app'}.com`;
  return {
    brand: primaryWord || 'app',
    domain,
    slug: primarySlug || 'app',
  };
}

/**
 * Generates an ordered candidate waterfall of real brand logos across Simple Icons, Google 128px favicons, Unavatar, and DuckDuckGo.
 */
export function getLogoCandidateUrls(domain: string, slug: string): string[] {
  const list: string[] = [];

  // Simple Icons official SVG CDN (works for 3,100+ brands)
  if (slug) {
    list.push(`https://cdn.simpleicons.org/${slug}`);
  }

  // Google High-Resolution 128px Favicon (reliable for any live website globally)
  if (domain) {
    list.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`);
  }

  // Unavatar fallback
  if (domain) {
    list.push(`https://unavatar.io/${encodeURIComponent(domain)}?fallback=false`);
  }

  // DuckDuckGo icon
  if (domain) {
    list.push(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`);
  }

  // Direct favicon
  if (domain) {
    list.push(`https://${domain}/favicon.ico`);
  }

  return list;
}

/**
 * Resolves brand info and candidate URLs for any service name.
 */
export function resolveBrandLogo(name: string): BrandLogoInfo {
  const { brand, domain, slug } = identifyBrand(name);
  const candidateUrls = getLogoCandidateUrls(domain, slug);

  // Check if we previously found a working candidate in cache
  const cacheKey = (name || '').trim().toLowerCase();
  const cachedUrl = memoryCache.get(cacheKey);

  const primaryUrl = cachedUrl || (KNOWN_DOMAINS[slug]
    ? `https://cdn.simpleicons.org/${slug}`
    : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`);

  return {
    brand,
    domain,
    slug,
    logoUrl: primaryUrl,
    candidateUrls,
  };
}

/**
 * Record a successful logo URL in cache for instantaneous future loads.
 */
export function recordWorkingLogo(name: string, url: string): void {
  const key = (name || '').trim().toLowerCase();
  if (key && url) {
    persistCache(key, url);
  }
}
