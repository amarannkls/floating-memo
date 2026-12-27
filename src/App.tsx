import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { FloatingWidget } from './components/FloatingWidget';
import { NotebookView } from './components/NotebookView';
import { PWAInstallButton } from './components/PWAInstallButton';
import type { AccountRecord, BubblePosition, DraftEntry, TrimConfig } from './types/memo';
import {
  EMPTY_DRAFT,
  generateId,
  getDateKey,
  loadAccounts,
  loadBubblePosition,
  loadDraft,
  loadTrimConfig,
  saveAccounts,
  saveBubblePosition,
  saveDraft,
} from './utils/storage';
import { buildAccountLine } from './utils/tokenTrimmer';

export default function App() {
  const [accounts, setAccounts] = useState<AccountRecord[]>(() => loadAccounts());
  const [draft, setDraft] = useState<DraftEntry>(() => loadDraft());
  const [trimConfig] = useState<TrimConfig>(() => loadTrimConfig());
  const [bubblePos, setBubblePos] = useState<BubblePosition>(() => {
    const saved = loadBubblePosition();
    return { side: saved.side, yRatio: saved.yRatio > 0.5 ? 0.16 : saved.yRatio };
  });
  const [floatingExpanded, setFloatingExpanded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  useEffect(() => {
    saveAccounts(accounts);
  }, [accounts]);

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  useEffect(() => {
    saveBubblePosition(bubblePos);
  }, [bubblePos]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  const handleSaveAccount = useCallback(
    (number: string, password: string, token: string) => {
      const record: AccountRecord = {
        id: generateId(),
        number,
        password,
        token,
        line: buildAccountLine(number, password, token),
        createdAt: Date.now(),
      };
      setAccounts((prev) => [...prev, record]);
      setDraft(EMPTY_DRAFT);
      notify('تم الحفظ في صفحة اليوم');
    },
    [notify]
  );

  const handleClearDay = useCallback((dateKey: string) => {
    setAccounts((prev) => prev.filter((a) => getDateKey(a.createdAt) !== dateKey));
  }, []);

  const hasPausedDraft = Boolean(
    draft.number.trim() || draft.password.trim() || draft.tokenRaw.trim() || draft.tokenClean.trim()
  );

  return (
    <div className="min-h-screen bg-[#07090E] text-slate-100">
      {/* Clean Minimal Obsidian Header — No code viewers or extra clutter */}
      <header className="sticky top-0 z-30 border-b border-[#1E2534] bg-[#07090E]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="VK Iid"
              className="h-7 w-7 rounded-full border border-cyan-400/40 bg-black object-cover"
            />
            <span className="dir-ltr text-base font-bold tracking-tight text-white">VK Iid</span>
            <span className="text-xs text-slate-500 tabular-nums">{accounts.length}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setFloatingExpanded((v) => !v)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
                hasPausedDraft
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
              }`}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
              {hasPausedDraft ? `متابعة (${draft.step}/3)` : 'حساب جديد'}
            </button>
          </div>
        </div>
      </header>

      {/* Pure Daily Memo Sheet */}
      <main className="mx-auto max-w-4xl px-4 pt-5 pb-20">
        <NotebookView
          accounts={accounts}
          onClearDay={handleClearDay}
          onNotify={notify}
        />
      </main>

      {/* Floating Capture Bubble + Compact Top Rectangle */}
      <FloatingWidget
        expanded={floatingExpanded}
        onExpandedChange={setFloatingExpanded}
        draft={draft}
        onDraftChange={setDraft}
        onSaveAccount={handleSaveAccount}
        onResetDraft={() => setDraft(EMPTY_DRAFT)}
        trimConfig={trimConfig}
        position={bubblePos}
        onPositionChange={setBubblePos}
        onNotify={notify}
      />

      {/* Minimal Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 rounded-xl border border-[#242D40] bg-[#151A26] px-4 py-2 text-center text-xs font-medium text-emerald-200 shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
