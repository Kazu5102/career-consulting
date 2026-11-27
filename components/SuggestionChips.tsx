
// components/SuggestionChips.tsx - v6.86 - 2026-08-13 - 4つのヒント（HINT）手動折りたたみトグルと心理的自由度保障（特願2026-68312案1）
import React, { useState, useEffect } from 'react';
import LightbulbIcon from './icons/LightbulbIcon';

interface SuggestionChipsProps {
  suggestions: string[];
  onSuggestionClick: (suggestion: string) => void;
  isVisible?: boolean; 
}

const SuggestionChips: React.FC<SuggestionChipsProps> = ({ suggestions, onSuggestionClick, isVisible }) => {
  const [isFolded, setIsFolded] = useState(false);

  // ヒントの内容が更新された場合は、折りたたみを解いて新しいヒントを提示する
  useEffect(() => {
    if (suggestions.length > 0) {
      setIsFolded(false);
    }
  }, [suggestions]);

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className={`w-full px-4 pt-2 pb-2 transition-all duration-500 ease-out ${
      isVisible 
        ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto' 
        : 'opacity-0 translate-y-2 scale-95 pointer-events-none'
    }`}>
      {/* 折りたたみ状態時の控えめなピル表示（心理的自由度の保障） */}
      {isFolded ? (
        <button
          onClick={() => setIsFolded(false)}
          className="w-full flex items-center justify-between px-3.5 py-2 bg-sky-50/90 border border-sky-200/80 rounded-xl text-sky-700 text-xs font-bold hover:bg-sky-100 transition-all shadow-sm group"
        >
          <div className="flex items-center gap-2">
            <span className="text-sky-500 animate-pulse">
              <LightbulbIcon className="w-3.5 h-3.5" />
            </span>
            <span>思考ヒントを表示する（{suggestions.length}件）</span>
          </div>
          <span className="text-[10px] text-sky-600 bg-white px-2 py-0.5 rounded-full border border-sky-200 group-hover:bg-sky-600 group-hover:text-white transition-colors">
            ひらく
          </span>
        </button>
      ) : (
        <>
          <div className="flex items-center justify-between mb-2 px-1">
            <div className="flex items-center gap-1.5">
              <div className="text-sky-500 animate-pulse">
                <LightbulbIcon className="w-4 h-4" />
              </div>
              <p className="text-[11px] font-black text-sky-600 uppercase tracking-widest">
                NEXT STEP HINT
              </p>
            </div>
            {/* 思考を妨げない「そっと隠す」トグルボタン */}
            <button
              onClick={() => setIsFolded(true)}
              className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors"
              title="自分のペースで内省に集中するため、ヒントを一時的に隠します"
            >
              <span>そっと隠す</span>
              <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
              </svg>
            </button>
          </div>
          <div className="flex flex-col gap-2.5">
            {suggestions.map((suggestion, index) => (
              <button
                key={index}
                onClick={() => onSuggestionClick(suggestion)}
                className="w-full text-left p-4 bg-white border-2 border-sky-100 rounded-2xl shadow-[0_4px_12px_rgba(0,0,0,0.05)] hover:bg-sky-50 hover:border-sky-300 hover:shadow-lg transition-all duration-200 group active:scale-[0.97]"
                style={{ 
                  animationName: isVisible ? 'popInSuggestion' : 'none',
                  animationDuration: '0.4s',
                  animationTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
                  animationFillMode: 'forwards',
                  animationDelay: `${index * 60}ms`
                }}
              >
                <div className="flex items-center gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center group-hover:bg-sky-600 group-hover:text-white transition-colors">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7" />
                    </svg>
                  </span>
                  <span className="text-sm font-bold text-slate-700 leading-tight group-hover:text-slate-900">
                    {suggestion}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes popInSuggestion {
          0% { opacity: 0; transform: translateY(10px) scale(0.9); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}} />
    </div>
  );
};

export default SuggestionChips;
