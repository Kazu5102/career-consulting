
// views/AvatarSelectionView.tsx - v7.13 - 2026-11-29 - 案A: 虎徹「両手枠外飛び出し」立体ポップアウトアバター導入・透過レイヤー実装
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

const IMAGE_HUMAN_IDS = ['human_female_1', 'human_male_1'] as const;

const AvatarSelectionView: React.FC<AvatarSelectionViewProps> = ({ onSelect, onBack }) => {
  const selectedAssistants = useMemo(() => {
    const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);

    const imageHumans = IMAGE_HUMAN_IDS
      .map(id => ASSISTANTS.find(a => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));

    const activeHuman =
      shuffle(imageHumans)[0] ||
      shuffle(ASSISTANTS.filter(a => a.type === 'human'))[0];

    const allDogs = ASSISTANTS.filter(a => a.type === 'dog');
    // スペシャルアバター「虎徹」は出現率を低く（15%）制限
    const kotetsu = allDogs.find(a => a.id === 'dog_kotetsu');
    const regularDogs = allDogs.filter(a => a.id !== 'dog_kotetsu');

    let dog;
    if (kotetsu && Math.random() < 0.15) {
      dog = kotetsu;
    } else {
      dog = shuffle(regularDogs)[0];
    }

    return { human: activeHuman, dog };
  }, []);

  const isMina = selectedAssistants.human.id === 'human_female_1';
  const isBan = selectedAssistants.human.id === 'human_male_1';
  const isImageHuman = isMina || isBan;
  const displayName = isMina ? 'MINA' : isBan ? 'BAN' : '';
  const isKotetsu = selectedAssistants.dog.id === 'dog_kotetsu';
  const isImageDog = Boolean(selectedAssistants.dog.avatarImages) || isKotetsu;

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
          className={`flex-1 group flex flex-col items-center bg-white p-8 md:p-12 rounded-[2.5rem] shadow-xl border border-slate-100 transition-all duration-500 hover:shadow-2xl hover:scale-[1.02] focus:outline-none focus:ring-4 text-left animate-in fade-in slide-in-from-left-4 duration-700 ${
            isMina
              ? 'hover:border-violet-200 focus:ring-violet-100'
              : 'hover:border-sky-200 focus:ring-sky-100'
          }`}
        >
          <div className={`w-48 h-48 md:w-56 md:h-56 mb-8 rounded-full overflow-hidden border-8 transition-all relative shadow-inner ${
            isMina
              ? 'bg-violet-50 border-violet-50 group-hover:border-violet-100'
              : 'bg-slate-50 border-slate-50 group-hover:border-sky-50'
          }`}>
            <div className={`absolute inset-0 bg-gradient-to-tr ${isMina ? 'from-violet-500/5' : 'from-sky-500/5'} to-transparent`}></div>
            <div className={`w-full h-full transition-transform duration-700 ${
              isImageHuman ? 'scale-100 group-hover:scale-105' : 'transform scale-110 group-hover:scale-125'
            }`}>
              {selectedAssistants.human.avatarComponent}
            </div>
          </div>
          <div className="w-full space-y-4 text-center md:text-left">
              <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start">
                <span className={`inline-block px-3 py-1 bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest rounded-full transition-all ${
                  isMina ? 'group-hover:bg-violet-500 group-hover:text-white' : 'group-hover:bg-sky-500 group-hover:text-white'
                }`}>Professional Agent</span>
                {isMina && (
                  <span className="inline-block px-2.5 py-0.5 bg-gradient-to-r from-violet-500 to-rose-500 text-white text-[10px] font-black rounded-full shadow-sm animate-pulse">✨ 表情連動アバター (MINA)</span>
                )}
                {isBan && (
                  <span className="inline-block px-2.5 py-0.5 bg-gradient-to-r from-sky-500 to-indigo-600 text-white text-[10px] font-black rounded-full shadow-sm animate-pulse">✨ 表情連動アバター (BAN)</span>
                )}
              </div>
              <h3 className={`text-2xl font-black text-slate-800 tracking-tight transition-colors ${
                isMina ? 'group-hover:text-violet-700' : 'group-hover:text-sky-700'
              }`}>
                {displayName ? `${displayName} (${selectedAssistants.human.title})` : selectedAssistants.human.title}
              </h3>
              <p className="text-slate-500 text-sm font-medium leading-relaxed min-h-[3rem]">{selectedAssistants.human.description}</p>
          </div>
          <div className={`mt-10 w-full px-8 py-4 bg-slate-900 text-white font-black text-lg rounded-2xl shadow-lg group-hover:translate-y-[-4px] transition-all text-center ${
            isMina ? 'group-hover:bg-violet-600' : 'group-hover:bg-sky-600'
          }`}>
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
          <div className={`w-48 h-48 md:w-56 md:h-56 mb-8 rounded-full border-8 transition-all relative shadow-inner ${
            isKotetsu ? 'overflow-visible' : 'overflow-hidden'
          } ${
            isImageDog
              ? 'bg-white border-amber-100 group-hover:border-amber-200'
              : 'bg-amber-50 border-amber-50 group-hover:border-amber-100'
          }`}>
            <div className="absolute inset-0 rounded-full overflow-hidden bg-gradient-to-tr from-amber-500/5 to-transparent"></div>
            <div className={`w-full h-full transition-transform duration-700 ${
              isImageDog ? 'scale-100 group-hover:scale-105' : 'transform scale-110 group-hover:scale-125'
            }`}>
              {selectedAssistants.dog.avatarComponent}
            </div>
          </div>
          <div className="w-full space-y-4 text-center md:text-left">
              <div className="flex flex-wrap items-center gap-2 justify-center md:justify-start">
                <span className="inline-block px-3 py-1 bg-amber-50 text-amber-600 text-[10px] font-black uppercase tracking-widest rounded-full group-hover:bg-amber-500 group-hover:text-white transition-all">Supportive Animal</span>
                {isKotetsu ? (
                  <span className="inline-block px-2.5 py-0.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black rounded-full shadow-sm animate-pulse">✨ プレミアム表情連動 (虎徹)</span>
                ) : isImageDog ? (
                  <span className="inline-block px-2.5 py-0.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-black rounded-full shadow-sm animate-pulse">✨ 表情連動アバター ({selectedAssistants.dog.nameOptions[0]})</span>
                ) : null}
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
