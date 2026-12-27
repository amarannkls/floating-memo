import type { AccountRecord, BubblePosition, DraftEntry, TrimConfig } from '../types/memo';
import { DEFAULT_TRIM_CONFIG } from './tokenTrimmer';

const KEYS = {
  accounts: 'floating_memo_accounts_v1',
  draft: 'floating_memo_draft_v1',
  trimConfig: 'floating_memo_trim_config_v1',
  bubblePos: 'floating_memo_bubble_pos_v1',
  theme: 'floating_memo_theme_v1',
} as const;

export const EMPTY_DRAFT: DraftEntry = {
  step: 1,
  number: '',
  password: '',
  tokenRaw: '',
  tokenClean: '',
  updatedAt: null,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadAccounts(): AccountRecord[] {
  const data = safeRead<AccountRecord[]>(KEYS.accounts, []);
  return Array.isArray(data) ? data : [];
}

export function saveAccounts(accounts: AccountRecord[]): void {
  safeWrite(KEYS.accounts, accounts);
}

export function loadDraft(): DraftEntry {
  const data = safeRead<Partial<DraftEntry>>(KEYS.draft, EMPTY_DRAFT);
  const step = data.step === 2 || data.step === 3 ? data.step : 1;
  return {
    step,
    number: typeof data.number === 'string' ? data.number : '',
    password: typeof data.password === 'string' ? data.password : '',
    tokenRaw: typeof data.tokenRaw === 'string' ? data.tokenRaw : '',
    tokenClean: typeof data.tokenClean === 'string' ? data.tokenClean : '',
    updatedAt: typeof data.updatedAt === 'number' ? data.updatedAt : null,
  };
}

export function saveDraft(draft: DraftEntry): void {
  safeWrite(KEYS.draft, draft);
}

export function loadTrimConfig(): TrimConfig {
  const data = safeRead<Partial<TrimConfig>>(KEYS.trimConfig, DEFAULT_TRIM_CONFIG);
  const rawStart = typeof data.startMarker === 'string' && data.startMarker.trim() ? data.startMarker : DEFAULT_TRIM_CONFIG.startMarker;
  const startMarker = rawStart.toLowerCase() === 'vk1.' ? 'vk1' : rawStart;
  return {
    startMarker,
    endMarker: typeof data.endMarker === 'string' && data.endMarker ? data.endMarker : DEFAULT_TRIM_CONFIG.endMarker,
    keepStartMarker: true,
    collapseAfterSave:
      typeof data.collapseAfterSave === 'boolean'
        ? data.collapseAfterSave
        : DEFAULT_TRIM_CONFIG.collapseAfterSave,
    caseSensitive: false,
  };
}

export function saveTrimConfig(config: TrimConfig): void {
  safeWrite(KEYS.trimConfig, config);
}

export function loadBubblePosition(): BubblePosition {
  const data = safeRead<Partial<BubblePosition>>(KEYS.bubblePos, { side: 'left', yRatio: 0.62 });
  return {
    side: data.side === 'right' ? 'right' : 'left',
    yRatio: typeof data.yRatio === 'number' ? Math.min(0.86, Math.max(0.14, data.yRatio)) : 0.62,
  };
}

export function saveBubblePosition(pos: BubblePosition): void {
  safeWrite(KEYS.bubblePos, pos);
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(KEYS.theme);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `acc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function readFromClipboard(): Promise<string | null> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      return await navigator.clipboard.readText();
    }
  } catch {
    return null;
  }
  return null;
}

export function getDateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayDateKey(): string {
  return getDateKey(Date.now());
}

export function formatPageDate(dateKey: string): string {
  const today = getTodayDateKey();
  const yesterday = getDateKey(Date.now() - 86_400_000);
  const [y, m, d] = dateKey.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  let label = dateKey;
  try {
    label = new Intl.DateTimeFormat('ar', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(dateObj);
  } catch {
    label = dateKey;
  }
  if (dateKey === today) return `اليوم · ${label}`;
  if (dateKey === yesterday) return `أمس · ${label}`;
  return label;
}

export function formatShortPageDate(dateKey: string): string {
  const today = getTodayDateKey();
  const yesterday = getDateKey(Date.now() - 86_400_000);
  if (dateKey === today) return 'اليوم';
  if (dateKey === yesterday) return 'أمس';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  try {
    return new Intl.DateTimeFormat('ar', {
      day: 'numeric',
      month: 'short',
    }).format(dateObj);
  } catch {
    return dateKey;
  }
}

export function formatTimeOnly(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ar', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleTimeString();
  }
}

export function formatTimestamp(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ar', {
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleString();
  }
}
