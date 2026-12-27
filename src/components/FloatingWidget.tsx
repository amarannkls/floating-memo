import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ClipboardPaste, Minimize2, RotateCcw } from 'lucide-react';
import type { BubblePosition, DraftEntry, FloatingStep, TrimConfig } from '../types/memo';
import { readFromClipboard } from '../utils/storage';
import { formatEndMarkerLabel, trimTokenText } from '../utils/tokenTrimmer';

interface FloatingWidgetProps {
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  draft: DraftEntry;
  onDraftChange: (draft: DraftEntry) => void;
  onSaveAccount: (number: string, password: string, token: string) => void;
  onResetDraft: () => void;
  trimConfig: TrimConfig;
  position: BubblePosition;
  onPositionChange: (pos: BubblePosition) => void;
  onNotify: (message: string) => void;
}

export function FloatingWidget({
  expanded,
  onExpandedChange,
  draft,
  onDraftChange,
  onSaveAccount,
  onResetDraft,
  trimConfig,
  position,
  onPositionChange,
  onNotify,
}: FloatingWidgetProps) {
  const [dragCoords, setDragCoords] = useState<{ x: number; y: number } | null>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    pointerId: number;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const tokenRef = useRef<HTMLTextAreaElement | null>(null);

  const hasPausedDraft = Boolean(
    draft.number.trim() || draft.password.trim() || draft.tokenRaw.trim() || draft.tokenClean.trim()
  );

  // Subtle status indicator for trimmed token inside Step 3
  const trimCheck = useMemo(() => {
    const val = draft.tokenRaw || draft.tokenClean;
    return trimTokenText(val, trimConfig);
  }, [draft.tokenRaw, draft.tokenClean, trimConfig]);

  useEffect(() => {
    if (!expanded) return;
    const t = window.setTimeout(() => {
      if (draft.step === 3) {
        tokenRef.current?.focus();
      } else {
        inputRef.current?.focus();
      }
    }, 40);
    return () => window.clearTimeout(t);
  }, [expanded, draft.step]);

  const updateDraft = (patch: Partial<DraftEntry>) => {
    onDraftChange({
      ...draft,
      ...patch,
      updatedAt: Date.now(),
    });
  };

  // Exact 3-button behavior: التالي | مؤقت | حفظ
  const handleNext = () => {
    if (draft.step === 1) {
      if (!draft.number.trim()) {
        onNotify('ضع الرقم أولاً');
        inputRef.current?.focus();
        return;
      }
      updateDraft({ number: draft.number.trim(), step: 2 });
      return;
    }

    if (draft.step === 2) {
      if (!draft.password.trim()) {
        onNotify('ضع كلمة المرور أولاً');
        inputRef.current?.focus();
        return;
      }
      updateDraft({ password: draft.password.trim(), step: 3 });
      return;
    }

    // On Step 3, التالي behaves nicely as quick save if filled
    handleSave();
  };

  const handlePause = () => {
    if (draft.step === 1 && draft.number.trim()) {
      updateDraft({ number: draft.number.trim(), step: 2 });
      onExpandedChange(false);
      return;
    }
    if (draft.step === 2 && draft.password.trim()) {
      updateDraft({ password: draft.password.trim(), step: 3 });
      onExpandedChange(false);
      return;
    }
    onExpandedChange(false);
  };

  const handleSave = () => {
    const cleanNum = draft.number.trim();
    const cleanPass = draft.password.trim();

    if (!cleanNum) {
      updateDraft({ step: 1 });
      onNotify('ضع الرقم أولاً');
      return;
    }
    if (!cleanPass) {
      updateDraft({ step: 2 });
      onNotify('ضع كلمة المرور');
      return;
    }

    const candidate = draft.tokenClean.trim() || draft.tokenRaw.trim();
    if (!candidate) {
      updateDraft({ step: 3 });
      onNotify('الصق التوكن أولاً');
      return;
    }

    const trimmed = trimTokenText(candidate, trimConfig);
    const finalToken = trimmed.matched ? trimmed.cleaned : candidate;

    onSaveAccount(cleanNum, cleanPass, finalToken);
  };

  const handleTokenInputChange = (raw: string) => {
    const trimmed = trimTokenText(raw, trimConfig);
    updateDraft({
      tokenRaw: raw,
      tokenClean: trimmed.matched ? trimmed.cleaned : raw,
    });
  };

  const handlePaste = async () => {
    const text = await readFromClipboard();
    if (!text) {
      onNotify('الصق يدوياً داخل الخانة');
      return;
    }
    if (draft.step === 1) {
      updateDraft({ number: text.trim() });
    } else if (draft.step === 2) {
      updateDraft({ password: text.trim() });
    } else {
      handleTokenInputChange(text);
    }
  };

  // Dragging for the tiny 44px floating circle
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
      pointerId: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) > 6) {
      state.moved = true;
    }
    if (state.moved) {
      const size = 44;
      const nextX = Math.max(8, Math.min(window.innerWidth - size - 8, state.originX + dx));
      const nextY = Math.max(58, Math.min(window.innerHeight - size - 16, state.originY + dy));
      setDragCoords({ x: nextX, y: nextY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    if (state.moved && dragCoords) {
      const side: 'left' | 'right' = dragCoords.x + 22 < window.innerWidth / 2 ? 'left' : 'right';
      const yRatio = Math.min(0.86, Math.max(0.1, (dragCoords.y + 22) / window.innerHeight));
      onPositionChange({ side, yRatio });
    } else {
      onExpandedChange(true);
    }
    setDragCoords(null);
    dragStateRef.current = null;
  };

  // Tiny unobtrusive floating circle near top edge
  if (!expanded) {
    const style: React.CSSProperties = dragCoords
      ? {
          left: `${dragCoords.x}px`,
          top: `${dragCoords.y}px`,
          right: 'auto',
          bottom: 'auto',
          touchAction: 'none',
        }
      : {
          top: `clamp(64px, ${Math.round(position.yRatio * 100)}vh, calc(100vh - 76px))`,
          left: position.side === 'left' ? '12px' : 'auto',
          right: position.side === 'right' ? '12px' : 'auto',
          transform: 'translateY(-50%)',
          touchAction: 'none',
        };

    return (
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={style}
        title={hasPausedDraft ? `إكمال (${draft.step}/3)` : 'فتح الزر العائم'}
        aria-label={hasPausedDraft ? `إكمال الحساب خطوة ${draft.step}` : 'فتح الزر العائم'}
        className={`fixed z-50 flex h-11 w-11 select-none items-center justify-center overflow-hidden rounded-full border shadow-lg backdrop-blur-md transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
          hasPausedDraft
            ? 'border-amber-400/70 bg-amber-500 text-slate-950 shadow-amber-950/60'
            : 'border-cyan-400/60 bg-black shadow-cyan-950/70 hover:border-cyan-300'
        }`}
      >
        {hasPausedDraft ? (
          <span className="font-mono text-[11px] font-bold tabular-nums">{draft.step}/3</span>
        ) : (
          <img
            src="/pwa-192x192.png"
            alt="VK Iid"
            className="h-full w-full rounded-full object-cover pointer-events-none"
          />
        )}
      </button>
    );
  }

  // Compact ~1/4 screen floating rectangle anchored near the top-center (NO full-screen blocker!)
  const stepTitle =
    draft.step === 1 ? 'الرقم' : draft.step === 2 ? 'كلمة المرور' : 'التوكن';

  const breadcrumb =
    draft.step === 2
      ? `${draft.number}:`
      : draft.step === 3
      ? `${draft.number}:${draft.password}:`
      : '';

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="نافذة الحساب العائمة"
      className="fixed top-16 left-1/2 z-50 w-[min(92vw,390px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-[#242D40] bg-[#10141D]/97 shadow-2xl shadow-black/80 backdrop-blur-xl"
    >
      {/* Slim Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-slate-100">{stepTitle}</span>
          <span className="font-mono text-[10px] text-emerald-400 tabular-nums">{draft.step}/3</span>
          {breadcrumb && (
            <span
              className="dir-ltr max-w-[165px] truncate font-mono text-[10.5px] text-slate-500"
              title={breadcrumb}
            >
              {breadcrumb}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasPausedDraft && (
            <button
              type="button"
              onClick={() => {
                onResetDraft();
                onNotify('بدأ حساب جديد');
              }}
              aria-label="حساب جديد"
              title="حساب جديد"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onExpandedChange(false)}
            aria-label="تصغير"
            title="تصغير"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Single Active Input Field (hides previous step automatically) */}
      <div className="px-3.5 pb-3">
        <div className="relative">
          {draft.step < 3 ? (
            <input
              ref={inputRef}
              type="text"
              dir="ltr"
              value={draft.step === 1 ? draft.number : draft.password}
              onChange={(e) =>
                updateDraft(
                  draft.step === 1
                    ? { number: e.target.value }
                    : { password: e.target.value }
                )
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleNext();
                }
              }}
              placeholder={draft.step === 1 ? '48...' : 'كلمة المرور'}
              className="min-h-[44px] w-full rounded-xl border border-[#242D40] bg-[#07090E] pr-3 pl-16 font-mono text-sm text-slate-100 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          ) : (
            <textarea
              ref={tokenRef}
              dir="ltr"
              rows={2}
              value={draft.tokenClean}
              onChange={(e) => handleTokenInputChange(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleSave();
                }
              }}
              placeholder={`الصق التوكن كاملاً (${trimConfig.startMarker}...${formatEndMarkerLabel(trimConfig.endMarker)})`}
              className="w-full resize-none rounded-xl border border-[#242D40] bg-[#07090E] p-2.5 pl-16 font-mono text-[11.5px] leading-relaxed text-emerald-300 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none memo-scroll"
            />
          )}

          <button
            type="button"
            onClick={handlePaste}
            className="absolute top-1/2 left-2 inline-flex h-8 -translate-y-1/2 items-center gap-1 rounded-lg bg-[#1A202E] px-2.5 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-slate-700"
          >
            <ClipboardPaste className="h-3 w-3" aria-hidden="true" />
            لصق
          </button>
        </div>

        {draft.step === 3 && draft.tokenClean.trim() && (
          <div className="mt-1.5 flex items-center justify-between text-[10.5px]">
            <span className={trimCheck.matched ? 'text-emerald-400' : 'text-slate-500'}>
              {trimCheck.matched ? (
                <span className="inline-flex items-center gap-1">
                  <Check className="h-3 w-3" aria-hidden="true" />
                  مقصوص تلقائياً ({trimConfig.startMarker} → قبل {formatEndMarkerLabel(trimConfig.endMarker)})
                </span>
              ) : (
                'قابل للتعديل يدوياً قبل الحفظ'
              )}
            </span>
          </div>
        )}
      </div>

      {/* Exact 3 Buttons Always in One Clean Row: التالي | مؤقت | حفظ */}
      <div className="grid grid-cols-3 gap-2 border-t border-[#1E2534] bg-[#0B0E15] p-2.5">
        <button
          type="button"
          onClick={handleNext}
          className="min-h-[40px] rounded-xl bg-[#1A202E] px-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-[#252D40] active:scale-[0.98]"
        >
          التالي
        </button>

        <button
          type="button"
          onClick={handlePause}
          className="min-h-[40px] rounded-xl border border-amber-500/35 bg-amber-500/12 px-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 active:scale-[0.98]"
        >
          مؤقت
        </button>

        <button
          type="button"
          onClick={handleSave}
          className="min-h-[40px] rounded-xl bg-emerald-500 px-2 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 active:scale-[0.98]"
        >
          حفظ
        </button>
      </div>
    </div>
  );
}
