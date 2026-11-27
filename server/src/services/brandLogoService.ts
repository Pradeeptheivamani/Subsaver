export interface BrandLogoResult {
  brand: string;
  domain: string;
  logoUrl: string;
  candidateUrls: string[];
}

// In-memory cache for resolved logos to avoid redundant computation
const logoCache = new Map<string, BrandLogoResult>();

// Common noise words found in subscription plan names
const NOISE_WORDS = new RegExp(
  '\\b(4k|uhd|hd|pro|plus|premium|family|individual|student|duo|team|teams|business|' +
    'enterprise|standard|basic|annual|monthly|quarterly|yearly|pass|vip|subscription|' +
    'membership|cloud|services|service|app|all apps|one|personal|starter|tier \\d+)\\b',
  'gi',
);

// High-confidence domain mapping for hundreds of popular subscription services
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
 * Extracts a normalized clean brand identifier and domain from a service or subscription name.
 */
export function extractBrandAndDomain(rawName: string): { brand: string; domain: string; slug: string } {
  const trimmed = (rawName || '').trim().toLowerCase();

  // If the user entered an actual domain directly (e.g. "cult.fit", "linear.app", "notion.so")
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

  // Strip noise words (e.g. "Netflix Premium 4K" -> "Netflix")
  let clean = trimmed.replace(NOISE_WORDS, ' ').trim();
  clean = clean.replace(/[^a-z0-9\s.-]/g, '').trim();

  // Pick first meaningful token or full cleaned string
  const tokens = clean.split(/\s+/).filter(Boolean);
  const primaryWord = tokens[0] || 'app';
  const combinedSlug = tokens.join('').replace(/[^a-z0-9]/g, '');
  const primarySlug = primaryWord.replace(/[^a-z0-9]/g, '');

  // Check known domains dictionary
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

  // Fallback domain deduction: universal fallback
  const domain = `${primarySlug || 'app'}.com`;
  return {
    brand: primaryWord || 'app',
    domain,
    slug: primarySlug || 'app',
  };
}

/**
 * Generates an ordered list of reliable candidate logo URLs across all supported APIs and sources.
 */
export function buildLogoCandidateUrls(domain: string, slug: string): string[] {
  const candidates: string[] = [];

  // 1. Simple Icons CDN (official SVG vector marks for thousands of brands)
  if (slug) {
    candidates.push(`https://cdn.simpleicons.org/${slug}`);
  }

  // 2. Google High-Resolution 128px Favicon CDN (global uptime, caches icons for all live websites)
  if (domain) {
    candidates.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`);
  }

  // 3. Unavatar multi-service aggregator
  if (domain) {
    candidates.push(`https://unavatar.io/${encodeURIComponent(domain)}?fallback=false`);
  }

  // 4. DuckDuckGo Icon service
  if (domain) {
    candidates.push(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`);
  }

  // 5. Direct favicon
  if (domain) {
    candidates.push(`https://${domain}/favicon.ico`);
  }

  return candidates;
}

/**
 * Resolves the primary official brand logo URL for any subscription name.
 */
export function resolveBrandLogo(name: string): BrandLogoResult {
  const normalizedKey = (name || '').trim().toLowerCase();
  const cached = logoCache.get(normalizedKey);
  if (cached) {
    return cached;
  }

  const { brand, domain, slug } = extractBrandAndDomain(name);
  const candidateUrls = buildLogoCandidateUrls(domain, slug);

  // Primary URL defaults to Google High-Res Favicon for maximum universal coverage
  // or Simple Icons if it's a known popular tech/media brand
  const isKnown = Boolean(KNOWN_DOMAINS[slug]);
  const primaryUrl = isKnown
    ? `https://cdn.simpleicons.org/${slug}`
    : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

  const result: BrandLogoResult = {
    brand,
    domain,
    logoUrl: primaryUrl,
    candidateUrls,
  };

  logoCache.set(normalizedKey, result);
  return result;
}
