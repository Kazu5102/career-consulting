
// components/ActionFooter.tsx - v7.20 - 2026-12-22 - 本文の選択肢廃止・HINT集約＆毎ターン引き継ぎ判定実行
import React from 'react';
import InterruptIcon from './icons/InterruptIcon';
import SummarizeIcon from './icons/SummarizeIcon';
import { HANDOFF_UI_LABELS, HandoffEvaluation } from '../config/handoffCriteria.ts';

export const FOOTER_VERSION = "7.20";

interface ActionFooterProps {
  isReady: boolean;
  onSummarize: () => void;
  onInterrupt: () => void;
  isHighlighted?: boolean;
  handoffEvaluation?: HandoffEvaluation;
}

const ActionFooter: React.FC<ActionFooterProps> = ({
  isReady,
  onSummarize,
  onInterrupt,
  isHighlighted = false,
  handoffEvaluation,
}) => {
  const missingLabels = handoffEvaluation?.missingRequired.map((c) => c.shortLabel) ?? [];
  const pendingSubText = handoffEvaluation
    ? missingLabels.length > 0
      ? `必須 ${handoffEvaluation.requiredMetCount}/${handoffEvaluation.requiredTotal}・${HANDOFF_UI_LABELS.FOOTER_PENDING_SUB_PREFIX}: ${missingLabels.slice(0, 2).join('・')}${missingLabels.length > 2 ? ' 他' : ''}`
      : `必須 ${handoffEvaluation.requiredMetCount}/${handoffEvaluation.requiredTotal}・もう少しお話を継続`
    : 'テーマ・状況・お気持ちを整理中';

  const readySubText = handoffEvaluation
    ? isHighlighted
      ? `${HANDOFF_UI_LABELS.FOOTER_HIGHLIGHTED_SUB}（${handoffEvaluation.totalMetCount}/${handoffEvaluation.totalCriteria}）`
      : `引き継ぎOK（必須 ${handoffEvaluation.requiredMetCount}/${handoffEvaluation.requiredTotal}）`
    : isHighlighted
      ? HANDOFF_UI_LABELS.FOOTER_HIGHLIGHTED_SUB
      : HANDOFF_UI_LABELS.FOOTER_READY_SUB;

  return (
    <div className="p-3 border-t border-slate-100 bg-slate-50/50 relative">
      {isReady && isHighlighted && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-sky-600 text-white text-[11px] font-extrabold px-3 py-1 rounded-full shadow-lg border border-sky-500 animate-bounce tracking-wider z-20 flex items-center gap-1 whitespace-nowrap">
          <span>✨</span>
          <span>こちらの【緑色のボタン】を押して要約に進みましょう！</span>
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-sky-600 rotate-45 border-r border-b border-sky-500"></div>
        </div>
      )}
      <div className="max-w-3xl mx-auto flex gap-3">
        <button
          onClick={onInterrupt}
          className="flex-1 flex flex-col items-center justify-center py-2.5 px-2 bg-slate-200 text-slate-700 rounded-xl shadow-sm hover:bg-slate-300 transition-all duration-200 active:scale-95 border border-slate-300/50"
        >
          <span className="flex items-center gap-1.5 text-sm font-bold">
            <InterruptIcon className="w-4 h-4" />
            一時保存して中断
          </span>
          <span className="text-[10px] opacity-70 font-normal mt-0.5">後で再開できます</span>
        </button>
        
        <button
          onClick={onSummarize}
          disabled={!isReady}
          className={`flex-1 flex flex-col items-center justify-center py-2.5 px-2 rounded-xl shadow-md transition-all duration-300 active:scale-95 border relative ${
            isReady 
              ? isHighlighted
                ? 'bg-emerald-500 text-white hover:bg-emerald-600 border-emerald-600 ring-4 ring-emerald-300/80 animate-pulse scale-[1.02] shadow-xl shadow-emerald-200'
                : 'bg-emerald-500 text-white hover:bg-emerald-600 border-emerald-600 ring-2 ring-emerald-100' 
              : 'bg-slate-300 text-slate-500 cursor-not-allowed border-slate-300 opacity-70'
          }`}
        >
          <span className="flex items-center gap-1.5 text-sm font-bold">
            <SummarizeIcon className="w-4 h-4" />
            {isReady ? HANDOFF_UI_LABELS.FOOTER_READY_TITLE : HANDOFF_UI_LABELS.FOOTER_PENDING_TITLE}
          </span>
          <span className="text-[10px] opacity-80 font-normal mt-0.5 truncate max-w-full px-1">
            {isReady ? readySubText : pendingSubText}
          </span>
        </button>
      </div>
    </div>
  );
};

export default ActionFooter;
