
// views/AvatarSelectionView.tsx - v7.20 - 2026-12-22 - 本文の選択肢廃止・HINT集約＆毎ターン引き継ぎ判定実行
import React, { useMemo } from 'react';
import { AIType } from '../types';
import { ASSISTANTS } from '../config/aiAssistants';

interface AvatarSelection {
    type: AIType;
    avatarKey: string;
}

interface AvatarSelectionViewProps {
  onSelect: (selection: AvatarSelection) => void;
  onBack: () => void;
}

const AvatarSelectionView: React.FC<AvatarSelectionViewProps> = ({ onSelect, onBack }) => {
  const selectedAssistants = useMemo(() => {
    const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);

    const activeHuman = shuffle(ASSISTANTS.filter(a => a.type === 'human'))[0];

    const allDogs = ASSISTANTS.filter(a => a.type === 'dog');
    // config/aiAssistants.ts の tier / selectionProbability に基づく特別枠・通常枠抽選
    const specialDogs = allDogs.filter(a => a.tier === 'special');
    const regularDogs = allDogs.filter(a => a.tier !== 'special');

    const roll = Math.random();
    let cumulative = 0;
    let selectedDog = undefined;
    for (const candidate of specialDogs) {
      cumulative += candidate.selectionProbability ?? 0;
      if (roll < cumulative) {
        selectedDog = candidate;
        break;
      }
    }
    const dog = selectedDog || shuffle(regularDogs)[0] || allDogs[0];

    return { human: activeHuman, dog };
  }, []);

  const humanName = selectedAssistants.human.nameOptions[0] || '';
  const humanAccent = selectedAssistants.human.accent || 'sky';
  const humanThemeMap = {
    violet: {
      cardHover: 'hover:border-violet-200 focus:ring-violet-100',
      ring: 'bg-violet-50 border-violet-50 group-hover:border-violet-100',
      tint: 'from-violet-500/5',
      tagHover: 'group-hover:bg-violet-500 group-hover:text-white',
      badge: 'from-violet-500 to-rose-500',
      titleHover: 'group-hover:text-violet-700',
      buttonHover: 'group-hover:bg-violet-600',
    },
    rose: {
      cardHover: 'hover:border-rose-200 focus:ring-rose-100',
      ring: 'bg-rose-50 border-rose-50 group-hover:border-rose-100',
      tint: 'from-rose-500/5',
      tagHover: 'group-hover:bg-rose-500 group-hover:text-white',
      badge: 'from-rose-500 to-pink-500',
      titleHover: 'group-hover:text-rose-700',
      buttonHover: 'group-hover:bg-rose-600',
    },
    emerald: {
      cardHover: 'hover:border-emerald-200 focus:ring-emerald-100',
      ring: 'bg-emerald-50 border-emerald-50 group-hover:border-emerald-100',
      tint: 'from-emerald-500/5',
      tagHover: 'group-hover:bg-emerald-500 group-hover:text-white',
      badge: 'from-emerald-500 to-teal-600',
      titleHover: 'group-hover:text-emerald-700',
      buttonHover: 'group-hover:bg-emerald-600',
    },
    sky: {
      cardHover: 'hover:border-sky-200 focus:ring-sky-100',
      ring: 'bg-slate-50 border-slate-50 group-hover:border-sky-50',
      tint: 'from-sky-500/5',
      tagHover: 'group-hover:bg-sky-500 group-hover:text-white',
      badge: 'from-sky-500 to-indigo-600',
      titleHover: 'group-hover:text-sky-700',
      buttonHover: 'group-hover:bg-sky-600',
    },
    amber: {
      cardHover: 'hover:border-amber-200 focus:ring-amber-100',
      ring: 'bg-amber-50 border-amber-50 group-hover:border-amber-100',
      tint: 'from-amber-500/5',
      tagHover: 'group-hover:bg-amber-500 group-hover:text-white',
      badge: 'from-amber-500 to-orange-500',
      titleHover: 'group-hover:text-amber-700',
      buttonHover: 'group-hover:bg-amber-600',
    },
  };
  const humanTheme = humanThemeMap[humanAccent] || humanThemeMap.sky;
  const isSpecialDog = selectedAssistants.dog.tier === 'special';
  const hasPopOutDog = Boolean(selectedAssistants.dog.hasPopOut);

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col items-center justify-center p-6 py-8 md:py-16 relative">
      {/* Back Button */}
      <div className="w-full flex justify-start mb-2 md:mb-0 md:absolute md:top-10 md:left-6 z-10">
        <button 
            onClick={onBack} 
            className="flex items-center gap-2 text-slate-400 hover:text-slate-600 transition-colors font-bold text-sm px-3 py-2 rounded-xl hover:bg-slate-100"
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            戻る
        </button>
      </div>

      <div className="flex flex-col items-center mb-10 md:mb-16 animate-in fade-in slide-in-from-top-4 duration-700 mt-4 md:mt-0">
        <div className="inline-block px-3 py-1 bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-widest rounded-full mb-4 shadow-sm">
           Consultation Partner
        </div>
        <h1 className="text-3xl md:text-5xl font-black text-slate-800 tracking-tight text-left w-fit">対話のパートナーを1名選んでください</h1>
        <p className="mt-4 text-slate-500 font-medium max-w-xl leading-relaxed text-left w-fit">
          今日の気分に合わせて、プロフェッショナルな「人間」か、癒やしの「わんこ」かをお選びいただけます。
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-8 w-full items-stretch justify-center">
        {/* Human Partner */}
        <button
          onClick={() => onSelect({ type: 'human', avatarKey: selectedAssistants.human.id })}
          className={`flex-1 group flex flex-col items-center bg-white p-8 md:p-12 rounded-[2.5rem] shadow-xl border border-slate-100 transition-all duration-500 hover:shadow-2xl hover:scale-[1.02] focus:outline-none focus:ring-4 text-left animate-in fade-in slide-in-from-left-4 duration-700 ${humanTheme.cardHover}`}
        >
          <div className={`w-48 h-48 md:w-56 md:h-56 mb-8 rounded-full overflow-hidden border-8 transition-all relative shadow-inner ${humanTheme.ring}`}>
            <div className={`absolute inset-0 bg-gradient-to-tr ${humanTheme.tint} to-transparent`}></div>
            <div className="w-full h-full transition-transform duration-700 scale-100 group-hover:scale-105">
              {selectedAssistants.human.avatarComponent}
            </div>
          </div>
          <div className="w-full space-y-4 text-center md:text-left">
              <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start">
                <span className={`inline-block px-3 py-1 bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest rounded-full transition-all ${humanTheme.tagHover}`}>Professional Agent</span>
                {humanName && (
                  <span className={`inline-block px-2.5 py-0.5 bg-gradient-to-r ${humanTheme.badge} text-white text-[10px] font-black rounded-full shadow-sm animate-pulse`}>✨ 表情連動アバター ({humanName})</span>
                )}
              </div>
              <h3 className={`text-2xl font-black text-slate-800 tracking-tight transition-colors ${humanTheme.titleHover}`}>
                {humanName ? `${humanName} (${selectedAssistants.human.title})` : selectedAssistants.human.title}
              </h3>
              <p className="text-slate-500 text-sm font-medium leading-relaxed min-h-[3rem]">{selectedAssistants.human.description}</p>
          </div>
          <div className={`mt-10 w-full px-8 py-4 bg-slate-900 text-white font-black text-lg rounded-2xl shadow-lg group-hover:translate-y-[-4px] transition-all text-center ${humanTheme.buttonHover}`}>
            このパートナーと相談
          </div>
        </button>

        <div className="flex items-center justify-center py-4">
            <span className="text-slate-300 font-black text-xl italic">OR</span>
        </div>

        {/* Dog Partner */}
        <button 
          onClick={() => onSelect({ type: 'dog', avatarKey: selectedAssistants.dog.id })}
          className="flex-1 group flex flex-col items-center bg-white p-8 md:p-12 rounded-[2.5rem] shadow-xl border border-slate-100 transition-all duration-500 hover:shadow-2xl hover:scale-[1.02] hover:border-amber-200 focus:outline-none focus:ring-4 focus:ring-amber-100 text-left animate-in fade-in slide-in-from-right-4 duration-700"
        >
          <div className={`w-48 h-48 md:w-56 md:h-56 mb-8 rounded-full border-8 transition-all relative shadow-inner bg-white border-amber-100 group-hover:border-amber-200 ${
            hasPopOutDog ? 'overflow-visible' : 'overflow-hidden'
          }`}>
            <div className="absolute inset-0 rounded-full overflow-hidden bg-gradient-to-tr from-amber-500/5 to-transparent"></div>
            <div className="w-full h-full transition-transform duration-700 scale-100 group-hover:scale-105">
              {selectedAssistants.dog.avatarComponent}
            </div>
          </div>
          <div className="w-full space-y-4 text-center md:text-left">
              <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start">
                <span className="inline-block px-3 py-1 bg-amber-50 text-amber-600 text-[10px] font-black uppercase tracking-widest rounded-full group-hover:bg-amber-500 group-hover:text-white transition-all">Supportive Animal</span>
                {isSpecialDog ? (
                  <span className="inline-block px-2.5 py-0.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black rounded-full shadow-sm animate-pulse">✨ プレミアム表情連動 ({selectedAssistants.dog.nameOptions[0]})</span>
                ) : (
                  <span className="inline-block px-2.5 py-0.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black rounded-full shadow-sm animate-pulse">✨ 表情連動アバター ({selectedAssistants.dog.nameOptions[0]})</span>
                )}
              </div>
              <h3 className="text-2xl font-black text-slate-800 tracking-tight group-hover:text-amber-700 transition-colors">{selectedAssistants.dog.title}</h3>
              <p className="text-slate-500 text-sm font-medium leading-relaxed min-h-[3rem]">{selectedAssistants.dog.description}</p>
          </div>
          <div className="mt-10 w-full px-8 py-4 bg-slate-900 text-white font-black text-lg rounded-2xl shadow-lg group-hover:bg-amber-600 group-hover:translate-y-[-4px] transition-all text-center">
             このパートナーと相談
          </div>
        </button>
      </div>

      <div className="mt-16 text-slate-300 text-xs font-bold uppercase tracking-[0.3em] animate-pulse">
         Discover your next step with empathy
      </div>
    </div>
  );
};

export default AvatarSelectionView;
