export type AppTab = 'simulator' | 'notebook' | 'apk' | 'rules';

export interface DraftState {
  item1: string;
  item2: string;
  item3: string;
  item3Raw: string;
  updatedAt: number | null;
}

export interface SavedRecord {
  id: string;
  item1: string;
  item2: string;
  item3: string;
  formatted: string;
  createdAt: number;
}

export type StopReason = 'ampersand' | 'space' | 'newline' | 'end';

export interface ExtractionResult {
  success: boolean;
  extracted: string;
  prefixRemoved: string;
  suffixRemoved: string;
  stopReason: StopReason | null;
  error?: string;
}

export interface BubbleState {
  expanded: boolean;
  visible: boolean;
  x: number;
  y: number;
}

export interface AndroidProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'yaml' | 'properties' | 'markdown' | 'proguard';
  category: 'app' | 'ui' | 'logic' | 'build' | 'ci';
  description: string;
  content: string;
}
