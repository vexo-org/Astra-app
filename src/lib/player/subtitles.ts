export interface SubtitleCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

export interface ParsedExternalSubtitle {
  id: string;
  title: string;
  language: string;
  uri: string;
  cues: SubtitleCue[];
}

function parseTimestamp(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]) || 0;
    const m = Number(parts[1]) || 0;
    const s = Number(parts[2]) || 0;
    return h * 3600 + m * 60 + s;
  }
  if (parts.length === 2) {
    const m = Number(parts[0]) || 0;
    const s = Number(parts[1]) || 0;
    return m * 60 + s;
  }
  return Number(clean) || 0;
}

const NEWLINE = String.fromCharCode(10);

export function parseSubtitleContent(
  content: string,
  defaultTitle = 'External Subtitle',
  uri = '',
): ParsedExternalSubtitle | null {
  if (!content || typeof content !== 'string') return null;
  const normalized = content
    .split(String.fromCharCode(13, 10))
    .join(NEWLINE)
    .split(String.fromCharCode(13))
    .join(NEWLINE)
    .trim();
  if (!normalized) return null;

  const blocks = normalized
    .replace(/^\uFEFF/, '')
    .replace(/^WEBVTT[^\n]*\n+/i, '')
    .split(/\n\s*\n/);
  const cues: SubtitleCue[] = [];

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i].trim();
    if (!block || /^NOTE(?:\s|$)/i.test(block)) continue;

    const lines = block.split(NEWLINE);
    for (let l = 0; l < lines.length; l += 1) {
      if (!lines[l].includes('-->')) continue;
      const [startStr, endStrRaw] = lines[l].split('-->');
      const endStr = endStrRaw?.trim().split(/\s+/)[0] ?? '';
      const start = parseTimestamp(startStr);
      const end = parseTimestamp(endStr);
      const textLines = lines.slice(l + 1).join(NEWLINE).trim();

      if (Number.isFinite(start) && Number.isFinite(end) && textLines) {
        cues.push({
          id: `cue_${i}_${l}_${start}`,
          start,
          end: Math.max(start + 0.5, end),
          text: textLines,
        });
      }
    }
  }

  if (cues.length === 0) return null;
  cues.sort((a, b) => a.start - b.start);

  return {
    id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: defaultTitle,
    language: 'und',
    uri,
    cues,
  };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatPreciseTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const LANGUAGE_MAP: Record<string, string> = {
  hin: 'Hindi',
  hi: 'Hindi',
  eng: 'English',
  en: 'English',
  twi: 'Twi',
  tw: 'Twi',
  jpn: 'Japanese',
  ja: 'Japanese',
  spa: 'Spanish',
  es: 'Spanish',
  fre: 'French',
  fra: 'French',
  fr: 'French',
  ger: 'German',
  deu: 'German',
  de: 'German',
  ita: 'Italian',
  it: 'Italian',
  kor: 'Korean',
  ko: 'Korean',
  chi: 'Chinese',
  zho: 'Chinese',
  zh: 'Chinese',
  rus: 'Russian',
  ru: 'Russian',
  por: 'Portuguese',
  pt: 'Portuguese',
  tam: 'Tamil',
  ta: 'Tamil',
  tel: 'Telugu',
  te: 'Telugu',
  mal: 'Malayalam',
  ml: 'Malayalam',
  kan: 'Kannada',
  kn: 'Kannada',
  ben: 'Bengali',
  bn: 'Bengali',
  pan: 'Punjabi',
  pa: 'Punjabi',
  mar: 'Marathi',
  mr: 'Marathi',
  guj: 'Gujarati',
  gu: 'Gujarati',
  urd: 'Urdu',
  ur: 'Urdu',
  ara: 'Arabic',
  ar: 'Arabic',
  ind: 'Indonesian',
  id: 'Indonesian',
  tha: 'Thai',
  th: 'Thai',
  vie: 'Vietnamese',
  vi: 'Vietnamese',
  tur: 'Turkish',
  tr: 'Turkish',
  sin: 'Sinhala',
  si: 'Sinhala',
  nep: 'Nepali',
  ne: 'Nepali',
  nld: 'Dutch',
  dut: 'Dutch',
  nl: 'Dutch',
  swe: 'Swedish',
  sv: 'Swedish',
  nor: 'Norwegian',
  no: 'Norwegian',
  dan: 'Danish',
  da: 'Danish',
  fin: 'Finnish',
  fi: 'Finnish',
  pol: 'Polish',
  pl: 'Polish',
  ces: 'Czech',
  cze: 'Czech',
  cs: 'Czech',
  ell: 'Greek',
  gre: 'Greek',
  el: 'Greek',
  heb: 'Hebrew',
  he: 'Hebrew',
  fas: 'Persian',
  per: 'Persian',
  fa: 'Persian',
  msa: 'Malay',
  may: 'Malay',
  ms: 'Malay',
  fil: 'Filipino',
  tgl: 'Tagalog',
  tl: 'Tagalog',
  ukr: 'Ukrainian',
  uk: 'Ukrainian',
  ron: 'Romanian',
  rum: 'Romanian',
  ro: 'Romanian',
  hun: 'Hungarian',
  hu: 'Hungarian',
};

/** Display only: keep the original language codes for track selection. */
export function languageLabel(language?: string, fallback = ''): string {
  const value = language?.trim();
  if (!value || ['und', 'unknown'].includes(value.toLowerCase())) return fallback;
  const code = value.toLowerCase().replace(/_/g, '-');
  if (LANGUAGE_MAP[code]) return LANGUAGE_MAP[code];
  const [base, ...variants] = code.split('-');
  if (LANGUAGE_MAP[base]) {
    return `${LANGUAGE_MAP[base]} (${variants.join('-').toUpperCase()})`;
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}