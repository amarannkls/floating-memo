import { useMemo, useState } from 'react';
import { Check, Copy, Download, Trash2 } from 'lucide-react';
import type { AccountRecord } from '../types/memo';
import {
  copyToClipboard,
  downloadTextFile,
  formatShortPageDate,
  getDateKey,
  getTodayDateKey,
} from '../utils/storage';

interface NotebookViewProps {
  accounts: AccountRecord[];
  onClearDay: (dateKey: string) => void;
  onNotify: (msg: string) => void;
}

export function NotebookView({ accounts, onClearDay, onNotify }: NotebookViewProps) {
  const todayKey = getTodayDateKey();
  const [selectedDay, setSelectedDay] = useState<string>(todayKey);
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const dayPages = useMemo(() => {
    const map = new Map<string, AccountRecord[]>();
    map.set(todayKey, []);
    for (const acc of accounts) {
      const k = getDateKey(acc.createdAt);
      const bucket = map.get(k);
      if (bucket) bucket.push(acc);
      else map.set(k, [acc]);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([dateKey, items]) => ({
        dateKey,
        items: items.sort((a, b) => a.createdAt - b.createdAt),
      }));
  }, [accounts, todayKey]);

  const activePage = dayPages.find((p) => p.dateKey === selectedDay) ?? dayPages[0];
  // Strictly stacked lines with ZERO blank lines between accounts
  const memoText = useMemo(
    () => activePage.items.map((a) => a.line).join('\n'),
    [activePage]
  );

  const handleCopy = async () => {
    if (!memoText) {
      onNotify('الصفحة فارغة');
      return;
    }
    const ok = await copyToClipboard(memoText);
    if (ok) {
      setCopied(true);
      onNotify(`تم نسخ ${activePage.items.length} حساب`);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  const handleExport = () => {
    if (!memoText) {
      onNotify('الصفحة فارغة');
      return;
    }
    downloadTextFile(`${activePage.dateKey}.txt`, `${memoText}\n`);
    onNotify(`تم تحميل ${activePage.dateKey}.txt`);
  };

  return (
    <section className="space-y-4">
      {/* Compact Horizontal Day Pages Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 memo-scroll">
        {dayPages.map((page) => {
          const active = page.dateKey === activePage.dateKey;
          return (
            <button
              key={page.dateKey}
              type="button"
              onClick={() => {
                setSelectedDay(page.dateKey);
                setConfirmClear(false);
              }}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-300'
                  : 'border-[#1E2534] bg-[#10141D] text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              <span>{formatShortPageDate(page.dateKey)}</span>
              <span className="dir-ltr font-mono text-[10.5px] opacity-60">{page.dateKey.slice(5)}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-90">{page.items.length}</span>
            </button>
          );
        })}
      </div>

      {/* Pure Dark Memo Sheet */}
      <div className="overflow-hidden rounded-2xl border border-[#1E2534] bg-[#10141D] shadow-xl shadow-black/40">
        {/* Subtle Memo Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1E2534] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="dir-ltr font-mono text-xs font-semibold text-slate-200">
              {activePage.dateKey}.txt
            </span>
            <span className="text-slate-700" aria-hidden="true">·</span>
            <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
              {activePage.items.length} حساب
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!memoText}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-35"
            >
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              نسخ
            </button>

            <button
              type="button"
              onClick={handleExport}
              disabled={!memoText}
              title="تصدير ملف TXT"
              aria-label="تصدير ملف TXT"
              className="inline-flex h-[34px] items-center gap-1 rounded-lg border border-[#242D40] bg-[#151A26] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-[#1E2534] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              TXT
            </button>

            {activePage.items.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                title="مسح صفحة اليوم"
                aria-label="مسح صفحة اليوم"
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[#242D40] bg-[#151A26] text-slate-400 transition-colors hover:border-red-500/40 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}

            {confirmClear && (
              <div className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/60 px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearDay(activePage.dateKey);
                    setConfirmClear(false);
                    onNotify('تم مسح الصفحة');
                  }}
                  className="rounded px-2 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/20"
                >
                  تأكيد
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded px-1.5 py-1 text-[11px] text-slate-400 hover:text-slate-200"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Notebook Lines Area — Zero blank lines between accounts */}
        {activePage.items.length === 0 ? (
          <div className="flex min-h-[52vh] flex-col items-center justify-center px-6 py-16 text-center">
            <p className="text-sm font-medium text-slate-400">
              صفحة {formatShortPageDate(activePage.dateKey)} فارغة
            </p>
            <p className="mt-1.5 text-xs text-slate-600">
              اضغط على الدائرة الصغيرة في الأعلى لإضافة أول حساب بصيغة{' '}
              <span className="dir-ltr font-mono text-slate-500">48...:pass:vk1...</span>
            </p>
          </div>
        ) : (
          <textarea
            readOnly
            dir="ltr"
            aria-label={`مذكرة ${activePage.dateKey}`}
            value={memoText}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-[60vh] w-full resize-none bg-[#0B0E15] p-4 font-mono text-[12.5px] leading-7 text-emerald-50/95 focus:outline-none memo-scroll"
          />
        )}
      </div>
    </section>
  );
}
