import type { TrimConfig, TrimResult } from '../types/memo';

export const DEFAULT_TRIM_CONFIG: TrimConfig = {
  startMarker: 'vk1',
  endMarker: '&',
  keepStartMarker: true,
  collapseAfterSave: false,
  caseSensitive: false,
};

export const END_MARKER_PRESETS: Array<{ label: string; value: string; hint: string }> = [
  { label: '&', value: '&', hint: 'نهاية رابط OAuth (الافتراضي)' },
  { label: '&expires_in', value: '&expires_in', hint: 'قبل مدة الصلاحية' },
  { label: 'مسافة', value: ' ', hint: 'عند أول فراغ' },
  { label: 'سطر جديد', value: '\n', hint: 'نهاية السطر' },
  { label: ';', value: ';', hint: 'فاصلة منقوطة' },
  { label: '|', value: '|', hint: 'خط عمودي' },
  { label: ',', value: ',', hint: 'فاصلة' },
  { label: '"', value: '"', hint: 'علامة تنصيص' },
];

export function formatEndMarkerLabel(marker: string): string {
  if (marker === ' ') return 'مسافة';
  if (marker === '\n') return 'سطر جديد';
  if (marker === '\t') return 'Tab';
  if (marker === '') return 'نهاية النص';
  return marker;
}

/**
 * Cleans a raw pasted token/URL string starting at `startMarker` (e.g., `vk1.`)
 * and ending right before `endMarker` (e.g., `&`).
 */
export function trimTokenText(rawInput: string, config: TrimConfig): TrimResult {
  const raw = rawInput.trim();
  if (!raw) {
    return {
      matched: false,
      cleaned: '',
      prefixRemoved: '',
      suffixRemoved: '',
      matchedEndMarker: null,
      reason: 'empty',
    };
  }

  const startMarker = config.startMarker;
  if (!startMarker) {
    return {
      matched: true,
      cleaned: raw,
      prefixRemoved: '',
      suffixRemoved: '',
      matchedEndMarker: null,
      reason: 'matched_to_eof',
    };
  }

  const haystack = config.caseSensitive ? raw : raw.toLowerCase();
  const needle = config.caseSensitive ? startMarker : startMarker.toLowerCase();
  const startIndex = haystack.indexOf(needle);

  if (startIndex === -1) {
    return {
      matched: false,
      cleaned: raw,
      prefixRemoved: '',
      suffixRemoved: '',
      matchedEndMarker: null,
      reason: 'not_found',
    };
  }

  const sliceStart = config.keepStartMarker ? startIndex : startIndex + startMarker.length;
  const prefixRemoved = raw.slice(0, sliceStart);
  const afterStart = raw.slice(sliceStart);

  // Determine end boundary from explicit endMarker first, then fallback to whitespace/newline if endMarker is '&'
  let endIndex = -1;
  let matchedEndMarker: string | null = null;

  if (config.endMarker) {
    const endHaystack = config.caseSensitive ? afterStart : afterStart.toLowerCase();
    const endNeedle = config.caseSensitive ? config.endMarker : config.endMarker.toLowerCase();
    const idx = endHaystack.indexOf(endNeedle);
    if (idx !== -1) {
      endIndex = idx;
      matchedEndMarker = config.endMarker;
    }
  }

  // If the configured endMarker is '&' or similar non-whitespace and wasn't found,
  // still stop cleanly at whitespace/newline if the pasted text contains extra trailing words.
  if (endIndex === -1 && config.endMarker !== '\n' && config.endMarker !== ' ') {
    const wsMatch = afterStart.search(/[\r\n]/);
    if (wsMatch !== -1) {
      endIndex = wsMatch;
      matchedEndMarker = '\n';
    }
  }

  if (endIndex !== -1) {
    const cleaned = afterStart.slice(0, endIndex).trim();
    const suffixRemoved = afterStart.slice(endIndex);
    return {
      matched: true,
      cleaned,
      prefixRemoved,
      suffixRemoved,
      matchedEndMarker,
      reason: 'matched_end',
    };
  }

  return {
    matched: true,
    cleaned: afterStart.trim(),
    prefixRemoved,
    suffixRemoved: '',
    matchedEndMarker: null,
    reason: 'matched_to_eof',
  };
}

export function buildAccountLine(number: string, password: string, token: string): string {
  return `${number.trim()}:${password.trim()}:${token.trim()}`;
}

export function buildDraftPreview(number: string, password: string, tokenClean: string, step: 1 | 2 | 3): string {
  const n = number.trim();
  const p = password.trim();
  const t = tokenClean.trim();

  if (step === 1) {
    return n || '';
  }
  if (step === 2) {
    return `${n}:${p}`;
  }
  return `${n}:${p}:${t}`;
}

export const SAMPLE_VK_RESPONSE =
  'https://oauth.vk.com/blank.html#access_token=vk1.a.SampleToken_98xK2pLmN4qR7tVwXyZ1234567890_abCDEfGhIjKlMnOpQrStUvWxYz&expires_in=86400&user_id=712345678';
