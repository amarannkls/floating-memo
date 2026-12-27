export type MainView = 'notebook' | 'trimmer' | 'apk';

export type FloatingStep = 1 | 2 | 3;

export interface AccountRecord {
  id: string;
  number: string;
  password: string;
  token: string;
  line: string;
  createdAt: number;
}

export interface DraftEntry {
  step: FloatingStep;
  number: string;
  password: string;
  tokenRaw: string;
  tokenClean: string;
  updatedAt: number | null;
}

export interface TrimConfig {
  startMarker: string;
  endMarker: string;
  keepStartMarker: boolean;
  collapseAfterSave: boolean;
  caseSensitive: boolean;
}

export interface TrimResult {
  matched: boolean;
  cleaned: string;
  prefixRemoved: string;
  suffixRemoved: string;
  matchedEndMarker: string | null;
  reason: 'matched_end' | 'matched_to_eof' | 'not_found' | 'empty';
}

export interface BubblePosition {
  side: 'left' | 'right';
  yRatio: number;
}

export interface AndroidKitFile {
  path: string;
  filename: string;
  label: string;
  language: string;
  description: string;
  content: string;
}
