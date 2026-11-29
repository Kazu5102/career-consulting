
// components/AIAvatar.tsx - v7.13 - 2026-11-29 - 案A: 虎徹「両手枠外飛び出し」立体ポップアウトアバター導入・透過レイヤー実装
import React from 'react';
import { APP_VERSION } from '../constants';

export type Mood = 'neutral' | 'happy' | 'curious' | 'thinking' | 'reassure';

interface AvatarComponentProps {
  mood?: Mood;
  isLoading?: boolean;
  isCompact?: boolean;
}

const getHeadTransform = (mood?: Mood) => {
  if (mood === 'curious') return 'rotate(-8deg)';
  if (mood === 'thinking') return 'rotate(5deg) translateY(2px)';
  return 'none';
};

const DynamicEyes: React.FC<{ cx1: number; cx2: number; cy: number; mood: Mood; color?: string }> = ({ cx1, cx2, cy, mood, color = "#27272a" }) => {
  if (mood === 'happy') {
    return (
      <g stroke={color} strokeWidth="4" fill="none" strokeLinecap="round">
        <path d={`M ${cx1-12},${cy+4} Q ${cx1},${cy-7} ${cx1+12},${cy+4}`} />
        <path d={`M ${cx2-13},${cy+5} Q ${cx2},${cy-10} ${cx2+13},${cy+5}`} />
      </g>
    );
  }
  if (mood === 'reassure') {
    return (
      <g stroke={color} strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.85">
        <path d={`M ${cx1-12},${cy} Q ${cx1},${cy+6} ${cx1+12},${cy}`} />
        <path d={`M ${cx2-11},${cy+1} Q ${cx2},${cy+9} ${cx2+11},${cy+1}`} />
      </g>
    );
  }
  return (
    <g>
      {/* 瞳を少し大きくして親しみやすい愛らしさを演出 */}
      <circle cx={cx1} cy={cy} r="9.5" fill={color}/>
      <circle cx={cx2} cy={cy} r="9.8" fill={color}/>
      {/* メインのハイライト */}
      <circle cx={cx1-3.2} cy={cy-3.2} r="3.8" fill="#fff"/>
      <circle cx={cx2-1.2} cy={cy-4.2} r="4.2" fill="#fff"/>
      {/* サブの柔らかいハイライト */}
      <circle cx={cx1+3.8} cy={cy+3.2} r="1.8" fill="#fff" opacity="0.45"/>
      <circle cx={cx2-1} cy={cy+4} r="1.5" fill="#fff" opacity="0.6"/>
      {/* 第3のうるおい光沢（極小ハイライト）を追加 */}
      <circle cx={cx1-4} cy={cy+3.5} r="1.0" fill="#fff" opacity="0.5"/>
      <circle cx={cx2-4.5} cy={cy+3} r="1.0" fill="#fff" opacity="0.5"/>
    </g>
  );
};

const DynamicEyebrows: React.FC<{ cx1: number; cx2: number; cy: number; mood: Mood; color?: string }> = ({ cx1, cx2, cy, mood, color = "#4b2c20" }) => {
  const tilt = mood === 'curious' ? -8 : mood === 'thinking' ? 8 : 0;
  return (
    <g stroke={color} strokeWidth="3.2" fill="none" strokeLinecap="round" opacity="0.7">
      <path d={`M ${cx1-13},${cy} Q ${cx1},${cy-5} ${cx1+13},${cy}`} transform={`rotate(${tilt}, ${cx1}, ${cy})`} />
      <path d={`M ${cx2-13},${cy-1} Q ${cx2},${cy-6} ${cx2+13},${cy-1}`} transform={`rotate(${-tilt}, ${cx2}, ${cy})`} />
    </g>
  );
};

const DynamicMouth: React.FC<{ cx: number; cy: number; mood: Mood; color?: string }> = ({ cx, cy, mood, color = "#27272a" }) => {
  if (mood === 'happy') {
    return <path d={`M ${cx-15},${cy} Q ${cx},${cy+20} ${cx+15},${cy}`} fill="none" stroke={color} strokeWidth="4.2" strokeLinecap="round" />;
  }
  if (mood === 'thinking') {
    return <path d={`M ${cx-10},${cy+6} Q ${cx},${cy+4} ${cx+10},${cy+6}`} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />;
  }
  // 通常時の微笑みをほんの少しふっくらさせて、親しみやすさをさらに引き出す
  return <path d={`M ${cx-12},${cy+5} Q ${cx},${cy+14.5} ${cx+12},${cy+5}`} fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" />;
};

const DynamicBlush: React.FC<{ cx1: number; cx2: number; cy: number; mood: Mood }> = ({ cx1, cx2, cy, mood }) => (
  <g opacity={mood === 'happy' ? "0.7" : "0.38"}>
    <ellipse cx={cx1} cy={cy} rx="15" ry="9" fill="#fb7185" />
    <ellipse cx={cx2} cy={cy} rx="15" ry="9" fill="#fb7185" />
  </g>
);

const HumanBase: React.FC<{ skin: string; mood: Mood; backHair?: React.ReactNode; body?: React.ReactNode; children: React.ReactNode }> = ({ skin, mood, backHair, body, children }) => (
    <g style={{ transform: getHeadTransform(mood), transformOrigin: '100px 110px', transition: 'all 0.5s ease-out' }}>
        {/* Layer 1: Body/Shoulders (Deeper than neck) */}
        {body}
        {/* Layer 2: Back Hair */}
        {backHair}
        {/* Layer 3: Neck (Tapered) */}
        <path d="M 88,145 L 82,185 Q 100,195 118,185 L 112,145 Z" fill={skin} opacity="0.9" />
        <path d="M 88,145 L 82,155 Q 100,165 118,155 L 112,145" fill="none" stroke="#000" strokeWidth="0.5" opacity="0.1" />
        {/* Layer 4: Face (Tapered Anatomical Contour) */}
        <path d="M 52,90 C 52,55 74,40 100,40 C 126,40 148,55 148,90 C 148,125 125,155 100,155 C 75,155 52,125 52,90" fill={skin} />
        {children}
    </g>
);

const HairGradient: React.FC<{ id: string; color1: string; color2: string }> = ({ id, color1, color2 }) => (
    <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color1} />
            <stop offset="100%" stopColor={color2} />
        </linearGradient>
    </defs>
);

export const FemaleAvatar1: React.FC<AvatarComponentProps> = ({ mood = 'neutral' }) => (
    <svg viewBox="0 0 200 200" className="w-full h-full">
        <HairGradient id="grad_f1" color1="#3d2b1f" color2="#1e140d" />
        <HumanBase skin="#ffedd5" mood={mood as Mood} 
            body={
                <g>
                    <path d="M 40,200 Q 100,155 160,200 Z" fill="#475569" />
                    <path d="M 85,145 L 100,172 L 115,145 Z" fill="#ffedd5" />
                    <path d="M 94,145 L 100,158 L 106,145" fill="none" stroke="#eab308" strokeWidth="1.5" />
                    <circle cx="100" cy="160" r="3" fill="#ef4444" stroke="#eab308" strokeWidth="0.8" />
                </g>
            }
            backHair={
                <path d="M 35,90 C 35,20 165,20 165,90 L 165,160 Q 100,185 35,160 Z" fill="url(#grad_f1)" />
            }>
            <DynamicEyebrows cx1={80} cx2={120} cy={82} mood={mood as Mood} color="#2d1d1d" />
            <DynamicBlush cx1={75} cx2={125} cy={122} mood={mood as Mood} />
            {/* まつ毛 */}
            <g stroke="#2d1d1d" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.8">
                <path d="M 71,98 Q 78,92 84,97" />
                <path d="M 129,98 Q 122,92 116,97" />
            </g>
            <DynamicEyes cx1={82} cx2={118} cy={102} mood={mood as Mood} />
            <DynamicMouth cx={100} cy={135} mood={mood as Mood} />
            {/* パールのイヤリング */}
            <circle cx="48" cy="115" r="4.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            <circle cx="152" cy="115" r="4.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
            {/* Front Fringe with strands */}
            <path d="M 40,95 Q 65,35 110,55 Q 155,75 160,105 L 160,85 Q 140,30 100,30 Q 60,30 40,85 Z" fill="url(#grad_f1)" />
            <path d="M 42,90 Q 55,50 85,55" fill="none" stroke="#ffffff22" strokeWidth="2" strokeLinecap="round" />
        </HumanBase>
    </svg>
);

export interface AvatarImageMap {
    neutral: string;
    happy?: string;
    curious?: string;
    thinking?: string;
    reassure?: string;
}

export const MINA_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/mina_neutral.png',
    happy: '/assets/avatars/mina_happy.png',
    curious: '/assets/avatars/mina_curious.png',
    thinking: '/assets/avatars/mina_thinking.png',
    reassure: '/assets/avatars/mina_reassure.png',
};

export const BAN_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/ban_neutral.png',
    happy: '/assets/avatars/ban_happy.png',
    curious: '/assets/avatars/ban_curious.png',
    thinking: '/assets/avatars/ban_thinking.png',
    reassure: '/assets/avatars/ban_reassure.png',
};

export const KOTETSU_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/kotetsu_neutral.png',
    happy: '/assets/avatars/kotetsu_happy.png',
    curious: '/assets/avatars/kotetsu_curious.png',
    thinking: '/assets/avatars/kotetsu_thinking.png',
    reassure: '/assets/avatars/kotetsu_reassure.png',
};

export const SORA_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/sora_neutral.png',
    happy: '/assets/avatars/sora_happy.png',
    curious: '/assets/avatars/sora_curious.png',
    thinking: '/assets/avatars/sora_thinking.png',
    reassure: '/assets/avatars/sora_reassure.png',
};

export const MOCHI_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/mochi_neutral.png',
    happy: '/assets/avatars/mochi_happy.png',
    curious: '/assets/avatars/mochi_curious.png',
    thinking: '/assets/avatars/mochi_thinking.png',
    reassure: '/assets/avatars/mochi_reassure.png',
};

export const COCO_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/coco_neutral.png',
    happy: '/assets/avatars/coco_happy.png',
    curious: '/assets/avatars/coco_curious.png',
    thinking: '/assets/avatars/coco_thinking.png',
    reassure: '/assets/avatars/coco_reassure.png',
};

export const LEO_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/leo_neutral.png',
    happy: '/assets/avatars/leo_happy.png',
    curious: '/assets/avatars/leo_curious.png',
    thinking: '/assets/avatars/leo_thinking.png',
    reassure: '/assets/avatars/leo_reassure.png',
};

export const MARON_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/maron_neutral.png',
    happy: '/assets/avatars/maron_happy.png',
    curious: '/assets/avatars/maron_curious.png',
    thinking: '/assets/avatars/maron_thinking.png',
    reassure: '/assets/avatars/maron_reassure.png',
};

export interface AvatarFramingConfig {
    scale?: number;
    translateX?: string;
    translateY?: string;
    rotateDeg?: number;
    compactScale?: number;
    compactTranslateX?: string;
    compactTranslateY?: string;
    compactRotateDeg?: number;
}

interface MultiExpressionImageAvatarProps extends AvatarComponentProps {
    name: string;
    images: AvatarImageMap;
    accent?: 'sky' | 'violet' | 'amber';
    enableBlinkOverlay?: boolean;
    framing?: AvatarFramingConfig;
    popOutMoods?: Mood[];
}

export const MultiExpressionImageAvatar: React.FC<MultiExpressionImageAvatarProps> = ({
    name,
    images,
    mood = 'neutral',
    isLoading = false,
    isCompact = false,
    accent = 'sky',
    enableBlinkOverlay = false,
    framing,
    popOutMoods,
}) => {
    const uniqueImageEntries = React.useMemo(() => {
        const seen = new Set<string>();
        const list: { key: Mood; src: string }[] = [];
        (['neutral', 'happy', 'curious', 'thinking', 'reassure'] as Mood[]).forEach((m) => {
            const src = images[m];
            if (src && !seen.has(src)) {
                seen.add(src);
                list.push({ key: m, src });
            }
        });
        return list;
    }, [images]);

    const resolvedSrc = React.useMemo(() => {
        if (isLoading) return images.thinking || images.neutral;
        return images[mood] || images.neutral;
    }, [images, mood, isLoading]);

    // 感情や状態に応じたフィルター
    const getFilter = (m?: Mood, loading?: boolean) => {
        if (loading || m === 'thinking') return 'brightness(0.98) contrast(1.03) saturate(1.06)';
        if (m === 'happy') return 'brightness(1.05) contrast(1.02) saturate(1.05)';
        if (m === 'reassure') return 'brightness(1.03) contrast(1.01)';
        if (m === 'curious') return 'brightness(1.04) saturate(1.03)';
        return 'brightness(1.0) contrast(1.0)';
    };

    // 感情・状態に応じたアニメーションクラス名
    const getAnimationClass = () => {
        if (isLoading || mood === 'thinking') {
            return 'animate-ban-thinking';
        }
        if (mood === 'happy' || mood === 'reassure') {
            return 'animate-ban-nod';
        }
        if (mood === 'curious') {
            return 'animate-ban-curious';
        }
        return 'animate-ban-breathe';
    };

    const isViolet = accent === 'violet';
    const isAmber = accent === 'amber';
    const baseBgClass = isAmber ? 'bg-white' : isViolet ? 'bg-violet-50' : 'bg-sky-50';
    const ringClass = isLoading || mood === 'thinking'
        ? (isAmber ? 'ring-4 ring-amber-400/50 opacity-100 animate-pulse' : isViolet ? 'ring-4 ring-violet-400/45 opacity-100 animate-pulse' : 'ring-4 ring-sky-400/40 opacity-100 animate-pulse')
        : mood === 'happy'
        ? 'ring-4 ring-amber-300/45 opacity-100 animate-pulse'
        : mood === 'reassure'
        ? (isAmber ? 'ring-4 ring-orange-300/50 opacity-100' : isViolet ? 'ring-4 ring-rose-300/45 opacity-100' : 'ring-4 ring-emerald-300/40 opacity-100')
        : mood === 'curious'
        ? (isAmber ? 'ring-4 ring-amber-300/45 opacity-100' : isViolet ? 'ring-4 ring-indigo-300/40 opacity-100' : 'ring-4 ring-sky-300/40 opacity-100')
        : (isAmber ? 'ring-2 ring-amber-300/45 opacity-85 animate-ban-ring' : isViolet ? 'ring-2 ring-violet-200/40 opacity-80 animate-ban-ring' : 'ring-2 ring-sky-200/30 opacity-70 animate-ban-ring');

    const effectiveScale = isCompact
        ? (framing?.compactScale ?? framing?.scale ?? 1)
        : (framing?.scale ?? 1);
    const effectiveX = isCompact
        ? (framing?.compactTranslateX ?? framing?.translateX ?? '0%')
        : (framing?.translateX ?? '0%');
    const effectiveY = isCompact
        ? (framing?.compactTranslateY ?? framing?.translateY ?? '0%')
        : (framing?.translateY ?? '0%');
    const effectiveRotate = isCompact
        ? (framing?.compactRotateDeg ?? framing?.rotateDeg ?? 0)
        : (framing?.rotateDeg ?? 0);
    const framingTransform = `translate(${effectiveX}, ${effectiveY}) scale(${effectiveScale}) rotate(${effectiveRotate}deg)`;

    const activeMoodKey: Mood = isLoading ? 'thinking' : mood;
    const popOutSet = React.useMemo(() => new Set<Mood>(popOutMoods || []), [popOutMoods]);
    const hasPopOutImages = !isCompact && popOutSet.size > 0;
    const isPopOutActive = hasPopOutImages && popOutSet.has(activeMoodKey);
    const innerEntries = hasPopOutImages
        ? uniqueImageEntries.filter(({ key }) => !popOutSet.has(key))
        : uniqueImageEntries;
    const popOutEntries = hasPopOutImages
        ? uniqueImageEntries.filter(({ key }) => popOutSet.has(key))
        : [];

    return (
        <div className={`w-full h-full relative flex items-center justify-center rounded-full select-none ${baseBgClass} shadow-inner group ${hasPopOutImages ? 'overflow-visible' : 'overflow-hidden'}`}>
            {/* 円枠内レイヤー（背景・オーラ・通常クリップ表情） */}
            <div className="relative w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                {/* 生命感あふれる外周オーラ（呼吸連動） */}
                <div className={`absolute inset-0 rounded-full transition-opacity duration-700 pointer-events-none z-20 ${ringClass}`} />

                {/* メインアバター画像（キャラクター別円枠内ポジショニング ＋ 自然な呼吸・うなずき・首かしげ ＋ マルチ表情クロスフェード） */}
                <div
                    className="w-full h-full relative flex items-center justify-center transition-transform duration-500 ease-out"
                    style={{ transform: framingTransform }}
                >
                    <div className={`w-full h-full relative flex items-center justify-center ${getAnimationClass()}`}>
                        {innerEntries.map(({ key, src }) => (
                            <img
                                key={key}
                                src={src}
                                alt={name}
                                className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-500 ease-out ${
                                    src === resolvedSrc ? 'opacity-100' : 'opacity-0 pointer-events-none'
                                }`}
                                style={{
                                    filter: getFilter(mood, isLoading),
                                }}
                            />
                        ))}

                        {/* 単一静止画向け擬似まばたきオーバーレイ */}
                        {enableBlinkOverlay && (
                            <div
                                className="absolute top-[32%] left-[42%] w-[24%] h-[6%] pointer-events-none rounded-full bg-gradient-to-b from-[#2d1d1d]/30 to-transparent opacity-0 animate-ban-blink"
                                title="blink overlay"
                            />
                        )}
                    </div>
                </div>

                {/* 感情・状態オーラオーバーレイ */}
                {(isLoading || mood === 'thinking') && (
                    <div className={`absolute inset-0 bg-gradient-to-t ${isAmber ? 'from-amber-400/20 via-orange-300/10' : isViolet ? 'from-violet-500/15 via-indigo-400/10' : 'from-sky-600/20 via-sky-400/10'} to-transparent pointer-events-none animate-pulse transition-opacity duration-500`} />
                )}
                {mood === 'happy' && (
                    <div className="absolute inset-0 bg-gradient-to-t from-amber-400/20 via-rose-400/10 to-transparent pointer-events-none animate-pulse transition-opacity duration-500" />
                )}
                {mood === 'reassure' && (
                    <div className={`absolute inset-0 bg-gradient-to-t ${isAmber ? 'from-rose-300/20 via-amber-200/15' : isViolet ? 'from-rose-400/20 via-violet-300/10' : 'from-emerald-400/20 via-sky-400/10'} to-transparent pointer-events-none transition-opacity duration-500`} />
                )}
                {mood === 'curious' && (
                    <div className={`absolute inset-0 bg-gradient-to-t ${isAmber ? 'from-amber-300/20 via-yellow-200/10' : isViolet ? 'from-amber-300/15 via-violet-300/10' : 'from-amber-400/15 via-sky-300/10'} to-transparent pointer-events-none transition-opacity duration-500`} />
                )}
            </div>

            {/* 立体ポップアウトレイヤー（円枠の手前に両手・耳が飛び出す透過PNG専用レイヤー） */}
            {popOutEntries.length > 0 && (
                <div
                    className={`absolute -inset-[10%] pointer-events-none z-30 flex items-center justify-center transition-opacity duration-500 ease-out ${
                        isPopOutActive ? 'opacity-100' : 'opacity-0'
                    }`}
                >
                    <div className={`w-full h-full relative flex items-center justify-center ${getAnimationClass()}`}>
                        {popOutEntries.map(({ key, src }) => (
                            <img
                                key={key}
                                src={src}
                                alt={name}
                                className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-500 ease-out ${
                                    src === resolvedSrc ? 'opacity-100' : 'opacity-0'
                                }`}
                                style={{
                                    filter: `${getFilter(mood, isLoading)} drop-shadow(0 5px 8px rgba(120, 53, 15, 0.18))`,
                                }}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* スタイル定義（自然な呼吸、思考首かしげ、共感うなずき、擬似まばたき） */}
            <style dangerouslySetInnerHTML={{ __html: `
                @keyframes banBreathe {
                    0%, 100% { transform: scale(1.0) translateY(0); }
                    50% { transform: scale(1.02) translateY(-2px); }
                }
                @keyframes banThinking {
                    0%, 100% { transform: rotate(2deg) scale(1.03) translateY(-2px); }
                    50% { transform: rotate(3deg) scale(1.04) translateY(-3px); }
                }
                @keyframes banNod {
                    0%, 100% { transform: translateY(0) scale(1.02); }
                    25% { transform: translateY(3.5px) scale(1.015); }
                    50% { transform: translateY(-0.5px) scale(1.025); }
                    75% { transform: translateY(2px) scale(1.02); }
                }
                @keyframes banCurious {
                    0%, 100% { transform: rotate(-2.5deg) scale(1.025) translateY(-1px); }
                    50% { transform: rotate(-3.5deg) scale(1.035) translateY(-2px); }
                }
                @keyframes banBlink {
                    0%, 94%, 98%, 100% { opacity: 0; transform: scaleY(0.1); }
                    96% { opacity: 0.85; transform: scaleY(1.0); }
                }
                @keyframes banRingPulse {
                    0%, 100% { transform: scale(1.0); opacity: 0.5; }
                    50% { transform: scale(1.03); opacity: 0.85; }
                }
                .animate-ban-breathe {
                    animation: banBreathe 4s ease-in-out infinite;
                }
                .animate-ban-thinking {
                    animation: banThinking 2.5s ease-in-out infinite;
                }
                .animate-ban-nod {
                    animation: banNod 2.2s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
                }
                .animate-ban-curious {
                    animation: banCurious 3s ease-in-out infinite;
                }
                .animate-ban-blink {
                    animation: banBlink 4.2s infinite;
                }
                .animate-ban-ring {
                    animation: banRingPulse 4s ease-in-out infinite;
                }
            `}} />
        </div>
    );
};

export const BanImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="BAN"
        images={BAN_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="sky"
        enableBlinkOverlay={false}
    />
);

export const MinaImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="MINA"
        images={MINA_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="violet"
        enableBlinkOverlay={false}
    />
);

const KOTETSU_FRAMING: AvatarFramingConfig = {
    scale: 1,
    compactScale: 1.08,
    compactTranslateY: '2%',
};

export const KotetsuImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="虎徹"
        images={KOTETSU_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="amber"
        enableBlinkOverlay={false}
        framing={KOTETSU_FRAMING}
        popOutMoods={['neutral']}
    />
);

const SORA_FRAMING: AvatarFramingConfig = {
    scale: 1.07,
    translateX: '-7%',
    translateY: '4%',
    rotateDeg: 3,
    compactScale: 1.06,
    compactTranslateX: '-4%',
    compactTranslateY: '2%',
    compactRotateDeg: 2,
};

export const SoraImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="ソラ"
        images={SORA_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="amber"
        enableBlinkOverlay={false}
        framing={SORA_FRAMING}
    />
);

const MOCHI_FRAMING: AvatarFramingConfig = {
    scale: 1.14,
    translateX: '7%',
    translateY: '5%',
    rotateDeg: -3,
    compactScale: 1.09,
    compactTranslateX: '4%',
    compactTranslateY: '2%',
    compactRotateDeg: -2,
};

export const MochiImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="モチ"
        images={MOCHI_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="amber"
        enableBlinkOverlay={false}
        framing={MOCHI_FRAMING}
    />
);

const COCO_FRAMING: AvatarFramingConfig = {
    scale: 1.02,
    translateX: '-1%',
    translateY: '2%',
    rotateDeg: -1.5,
    compactScale: 1.03,
    compactTranslateX: '0%',
    compactTranslateY: '1%',
    compactRotateDeg: -1,
};

export const CocoImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="ココ"
        images={COCO_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="amber"
        enableBlinkOverlay={false}
        framing={COCO_FRAMING}
    />
);

const LEO_FRAMING: AvatarFramingConfig = {
    scale: 1.07,
    translateX: '1%',
    translateY: '2%',
    rotateDeg: 1,
    compactScale: 1.05,
    compactTranslateX: '0%',
    compactTranslateY: '1%',
    compactRotateDeg: 0.5,
};

export const LeoImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="レオ"
        images={LEO_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="amber"
        enableBlinkOverlay={false}
        framing={LEO_FRAMING}
    />
);

const MARON_FRAMING: AvatarFramingConfig = {
    scale: 1.05,
    translateX: '-3%',
    translateY: '3%',
    rotateDeg: -2,
    compactScale: 1.07,
    compactTranslateX: '-1%',
    compactTranslateY: '2%',
    compactRotateDeg: -1,
};

export const MaronImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="マロン"
        images={MARON_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="amber"
        enableBlinkOverlay={false}
        framing={MARON_FRAMING}
    />
);

export const MaleAvatar1: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <BanImageAvatar mood={mood} isLoading={isLoading} isCompact={isCompact} />
);

export const FemaleAvatar2: React.FC<AvatarComponentProps> = ({ mood = 'neutral' }) => (
    <svg viewBox="0 0 200 200" className="w-full h-full">
        {/* Growth Catalyst: Professional Voluminous Waves */}
        <HairGradient id="grad_f2" color1="#5b21b6" color2="#2e1065" />
        <HumanBase skin="#fff7ed" mood={mood as Mood}
            body={
                <g>
                    <path d="M 25,200 Q 100,150 175,200" fill="#be185d" opacity="0.8" />
                    <path d="M 85,145 L 100,172 L 115,145 Z" fill="#fff7ed" />
                    <path d="M 92,145 L 100,158 L 108,145" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
                    <circle cx="100" cy="161" r="3.5" fill="#ec4899" stroke="#fbbf24" strokeWidth="0.8" />
                </g>
            }
            backHair={
                <g fill="url(#grad_f2)">
                    <path d="M 30,100 C 30,20 170,20 170,100 C 170,140 185,185 150,190 Q 100,200 50,190 C 15,185 30,140 30,100 Z" />
                    {/* Wavy accents */}
                    <path d="M 35,120 Q 10,150 25,185" fill="none" stroke="url(#grad_f2)" strokeWidth="14" strokeLinecap="round" />
                    <path d="M 165,120 Q 190,150 175,185" fill="none" stroke="url(#grad_f2)" strokeWidth="14" strokeLinecap="round" />
                </g>
            }>
            <DynamicEyebrows cx1={80} cx2={120} cy={82} mood={mood as Mood} color="#4c1d95" />
            <DynamicBlush cx1={75} cx2={125} cy={125} mood={mood as Mood} />
            {/* まつ毛 */}
            <g stroke="#4c1d95" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.8">
                <path d="M 71,101 Q 78,95 84,100" />
                <path d="M 129,101 Q 122,95 116,100" />
            </g>
            <DynamicEyes cx1={82} cx2={118} cy={105} mood={mood as Mood} />
            <DynamicMouth cx={100} cy={138} mood={mood as Mood} />
            {/* 耳飾り（花柄） */}
            <g fill="#ec4899" stroke="#db2777" strokeWidth="0.5">
                <circle cx="48" cy="115" r="2.5" />
                <circle cx="45" cy="112" r="1.5" fill="#fbcfe8" />
                <circle cx="51" cy="112" r="1.5" fill="#fbcfe8" />
                <circle cx="45" cy="118" r="1.5" fill="#fbcfe8" />
                <circle cx="51" cy="118" r="1.5" fill="#fbcfe8" />
                
                <circle cx="152" cy="115" r="2.5" />
                <circle cx="149" cy="112" r="1.5" fill="#fbcfe8" />
                <circle cx="155" cy="112" r="1.5" fill="#fbcfe8" />
                <circle cx="149" cy="118" r="1.5" fill="#fbcfe8" />
                <circle cx="155" cy="118" r="1.5" fill="#fbcfe8" />
            </g>
            {/* Elegant front wave */}
            <path d="M 45,90 Q 75,30 120,60 Q 165,90 175,85" fill="none" stroke="url(#grad_f2)" strokeWidth="18" strokeLinecap="round" />
            <path d="M 172,90 Q 145,55 90,45 Q 45,55 35,100" fill="none" stroke="url(#grad_f2)" strokeWidth="10" strokeLinecap="round" opacity="0.6" />
        </HumanBase>
    </svg>
);

export const MaleAvatar2: React.FC<AvatarComponentProps> = ({ mood = 'neutral' }) => (
    <svg viewBox="0 0 200 200" className="w-full h-full">
        <HairGradient id="grad_m2" color1="#1e1b4b" color2="#020617" />
        <HumanBase skin="#ffedd5" mood={mood as Mood}
            body={
                <g>
                    {/* 肩/ジャケット本体 */}
                    <path d="M 35,200 C 35,165 65,155 100,155 S 165,165 165,200 Z" fill="#0369a1" />
                    {/* シャツ of Vゾーン */}
                    <path d="M 86,155 L 100,185 L 114,155 Z" fill="#f8fafc" />
                    {/* 赤ネクタイ */}
                    <path d="M 97,163 L 103,163 L 105,195 L 100,200 L 95,195 Z" fill="#e11d48" />
                    {/* ラペル */}
                    <path d="M 78,155 L 90,185 L 78,198" fill="none" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
                    <path d="M 122,155 L 110,185 L 122,198" fill="none" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
                </g>
            }
            backHair={
                <path d="M 52,92 C 52,35 148,35 148,92 L 148,108 Q 100,104 52,108 Z" fill="url(#grad_m2)" />
            }>
            <DynamicEyebrows cx1={80} cx2={120} cy={82} mood={mood as Mood} color="#1e1b4b" />
            <DynamicBlush cx1={75} cx2={125} cy={125} mood={mood as Mood} />
            <DynamicEyes cx1={82} cx2={118} cy={105} mood={mood as Mood} />
            <g stroke="#1e1b4b" strokeWidth="2" fill="none" opacity="0.6">
                <rect x="68" y="102" width="28" height="18" rx="3" />
                <rect x="104" y="102" width="28" height="18" rx="3" />
                <path d="M 96,111 H 104" />
            </g>
            <DynamicMouth cx={100} cy={140} mood={mood as Mood} />
            {/* すっきりとしたショートヘア（眼鏡に似合うスマートカット） */}
            <path d="M 55,80 Q 100,25 145,80" fill="none" stroke="url(#grad_m2)" strokeWidth="16" strokeLinecap="round" />
            <path d="M 85,42 Q 105,38 115,50" fill="none" stroke="url(#grad_m2)" strokeWidth="8" strokeLinecap="round" />
        </HumanBase>
    </svg>
);

export const FemaleAvatar3: React.FC<AvatarComponentProps> = ({ mood = 'neutral' }) => (
    <svg viewBox="0 0 200 200" className="w-full h-full">
        <HairGradient id="grad_f3" color1="#44403c" color2="#1c1917" />
        <HumanBase skin="#fef3c7" mood={mood as Mood}
            body={
                <g>
                    {/* ジャケット */}
                    <path d="M 30,200 Q 100,160 170,200 Z" fill="#52525b" />
                    {/* ローズ色のインナー */}
                    <path d="M 85,150 L 100,180 L 115,150 Z" fill="#fda4af" />
                    {/* デコルテ */}
                    <path d="M 88,150 L 100,165 L 112,150 Z" fill="#fef3c7" />
                    {/* シルバーネックレス */}
                    <path d="M 92,150 Q 100,160 108,150" fill="none" stroke="#e2e8f0" strokeWidth="1.5" />
                    <circle cx="100" cy="160" r="2.5" fill="#38bdf8" stroke="#e2e8f0" strokeWidth="0.5" />
                </g>
            }
            backHair={
                <g>
                    {/* Sophisticated Long Hair */}
                    <path d="M 25,100 C 25,10 175,10 175,100 C 175,160 185,180 160,195 Q 100,210 40,195 C 15,180 25,160 25,100 Z" fill="url(#grad_f3)" />
                </g>
            }>
            <DynamicEyebrows cx1={80} cx2={120} cy={82} mood={mood as Mood} color="#27272a" />
            <DynamicBlush cx1={75} cx2={125} cy={130} mood={mood as Mood} />
            {/* まつ毛 */}
            <g stroke="#1c1917" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.8">
                <path d="M 71,106 Q 78,100 84,105" />
                <path d="M 129,106 Q 122,100 116,105" />
            </g>
            <DynamicEyes cx1={82} cx2={118} cy={110} mood={mood as Mood} />
            <DynamicMouth cx={100} cy={142} mood={mood as Mood} />
            {/* 揺れるパールピアス */}
            <g stroke="#cbd5e1" strokeWidth="1">
                <line x1="48" y1="118" x2="48" y2="126" />
                <circle cx="48" cy="127" r="3.5" fill="#ffffff" />
                <line x1="152" y1="118" x2="152" y2="126" />
                <circle cx="152" cy="127" r="3.5" fill="#ffffff" />
            </g>
            {/* Elegant Side-swept Bangs */}
            <path d="M 30,120 Q 20,40 100,35 Q 180,40 170,120 L 165,120 Q 160,60 100,55 Q 40,60 35,120 Z" fill="url(#grad_f3)" />
            {/* Hair Shine */}
            <path d="M 40,70 Q 70,40 110,45" fill="none" stroke="#ffffff15" strokeWidth="3" strokeLinecap="round" />
        </HumanBase>
    </svg>
);

export const MaleAvatar3: React.FC<AvatarComponentProps> = ({ mood = 'neutral' }) => (
    <svg viewBox="0 0 200 200" className="w-full h-full">
        <HairGradient id="grad_m3" color1="#334155" color2="#0f172a" />
        <HumanBase skin="#fffbeb" mood={mood as Mood}
            body={
                <g>
                    {/* 肩/ジャケット本体 */}
                    <path d="M 30,200 L 170,200 L 100,155 Z" fill="#1e293b" />
                    {/* シャツのVゾーン */}
                    <path d="M 86,155 L 100,185 L 114,155 Z" fill="#f8fafc" />
                    {/* イエロー/ゴールドネクタイ */}
                    <path d="M 97,163 L 103,163 L 105,195 L 100,200 L 95,195 Z" fill="#d97706" />
                    {/* ラペル */}
                    <path d="M 75,155 L 90,185 L 75,198" fill="none" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
                    <path d="M 125,155 L 110,185 L 125,198" fill="none" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
                </g>
            }
            backHair={
                <path d="M 52,95 C 52,38 148,38 148,95 L 148,112 Q 100,108 52,112 Z" fill="url(#grad_m3)" />
            }>
            <DynamicEyebrows cx1={80} cx2={120} cy={82} mood={mood as Mood} color="#020617" />
            <DynamicBlush cx1={75} cx2={125} cy={125} mood={mood as Mood} />
            <DynamicEyes cx1={82} cx2={118} cy={105} mood={mood as Mood} />
            <DynamicMouth cx={100} cy={140} mood={mood as Mood} />
            {/* アップバング風の爽やかなスマートショート */}
            <path d="M 58,80 Q 100,32 142,80" fill="none" stroke="url(#grad_m3)" strokeWidth="18" strokeLinecap="round" />
            <path d="M 70,68 Q 100,42 130,68" fill="none" stroke="#ffffff15" strokeWidth="4" strokeLinecap="round" />
            <path d="M 90,48 Q 100,35 112,48" fill="none" stroke="url(#grad_m3)" strokeWidth="8" strokeLinecap="round" />
        </HumanBase>
    </svg>
);

export const ShibaAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MochiImageAvatar mood={mood} isLoading={isLoading} isCompact={isCompact} />
);

export const PoodleAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <CocoImageAvatar mood={mood} isLoading={isLoading} isCompact={isCompact} />
);

export const CorgiAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <SoraImageAvatar mood={mood} isLoading={isLoading} isCompact={isCompact} />
);

export const RetrieverAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <LeoImageAvatar mood={mood} isLoading={isLoading} isCompact={isCompact} />
);

export const HuskyAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MaronImageAvatar mood={mood} isLoading={isLoading} isCompact={isCompact} />
);

export const PugAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral' }) => (
    <svg viewBox="0 0 200 200" className="w-full h-full transition-transform duration-500" style={{ transform: getHeadTransform(mood as Mood) }}>
        <circle cx="100" cy="110" r="58" fill="#e7d5c0" stroke="#78350f" strokeWidth="2.5"/>
        <path d="M 55,65 C 40,55 30,80 40,100 Z M 145,65 C 160,55 170,80 160,100 Z" fill="#451a03"/>
        <DynamicEyes cx1={78} cx2={122} cy={95} mood={mood as Mood} />
        <DynamicBlush cx1={70} cx2={130} cy={110} mood={mood as Mood} />
        <DynamicMouth cx={100} cy={120} mood={mood as Mood} />
    </svg>
);

export const KotetsuAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <KotetsuImageAvatar mood={mood} isLoading={isLoading} isCompact={isCompact} />
);

interface AIAvatarProps {
  avatarKey: string;
  aiName: string;
  isLoading: boolean;
  mood?: Mood;
  isCompact?: boolean;
}

const AIAvatar: React.FC<AIAvatarProps> = ({ avatarKey, aiName, isLoading, mood = 'neutral', isCompact = false }) => {
  const activeMood: Mood = (mood as Mood) || 'neutral';

  const IMAGE_AVATAR_KEYS = new Set(['human_male_1', 'human_female_1', 'dog_kotetsu', 'dog_corgi_1', 'dog_shiba_1', 'dog_poodle_1', 'dog_retriever_1', 'dog_husky_1']);
  const isImageAvatar = IMAGE_AVATAR_KEYS.has(avatarKey);

  const renderAvatar = () => {
    switch (avatarKey) {
      case 'human_female_1': return <MinaImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'human_male_1': return <MaleAvatar1 mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'human_female_2': return <FemaleAvatar2 mood={activeMood} />;
      case 'human_male_2': return <MaleAvatar2 mood={activeMood} />;
      case 'human_female_3': return <FemaleAvatar3 mood={activeMood} />;
      case 'human_male_3': return <MaleAvatar3 mood={activeMood} />;
      case 'dog_shiba_1': return <MochiImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_poodle_1': return <CocoImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_corgi_1': return <SoraImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_retriever_1': return <LeoImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_husky_1': return <MaronImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_pug_1': return <PugAvatar mood={activeMood} />;
      case 'dog_kotetsu': return <KotetsuImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      default: return <MinaImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
    }
  };

  if (isCompact) {
    return (
      <div className="w-full h-full bg-rose-50 flex items-center justify-center relative overflow-hidden rounded-full shadow-inner border border-rose-200/50">
        <div className="absolute inset-0 bg-grid-slate-200/20 opacity-20"></div>
        <div className={`relative w-full h-full flex items-center justify-center ${isImageAvatar ? 'p-0' : 'p-1'}`}>
          <div className={`w-full h-full flex items-center justify-center ${isImageAvatar ? 'scale-100' : 'transform scale-[1.3] lg:scale-[1.5]'}`}>
            {renderAvatar()}
          </div>
        </div>
        {isLoading && (
          <div className="absolute inset-0 bg-rose-500/20 flex items-center justify-center backdrop-blur-[1px]">
             <div className="w-full h-full border-4 border-rose-400 border-t-transparent rounded-full animate-spin opacity-60"></div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-[400px] bg-white rounded-3xl flex flex-col items-center justify-center p-8 relative overflow-hidden shadow-2xl border border-slate-200">
      <div className="absolute inset-0 bg-grid-slate-100 opacity-50"></div>
      
      <div className="relative w-48 h-48 md:w-64 md:h-64 flex-shrink-0 rounded-full border-8 border-rose-50 shadow-2xl mb-8 bg-rose-50/30 overflow-visible z-10">
        {isLoading && (
          <div className="absolute inset-0 bg-rose-500/10 z-10 flex items-center justify-center backdrop-blur-sm rounded-full">
             <div className="w-24 h-24 border-8 border-rose-400 border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
        <div className={`w-full h-full ${isImageAvatar ? 'scale-100' : 'transform scale-105'}`}>
           {renderAvatar()}
        </div>
      </div>
      
      <div className="z-10 text-center">
          <h2 className="text-3xl font-black text-slate-800 tracking-tight mb-2">{aiName}</h2>
          <div className="px-4 py-1.5 bg-rose-500/5 border border-rose-500/20 rounded-full">
            <p className="text-rose-700 text-sm font-bold transition-all duration-300">
                {(() => {
                  const isDog = avatarKey.startsWith('dog_');
                  if (isLoading) {
                    return isDog ? 'お返事を考えているワン...' : 'お返事を書いています...';
                  }
                  if (activeMood === 'happy') {
                    return isDog ? 'キミの力になりたいワン！' : '心を込めてサポートします';
                  }
                  if (activeMood === 'curious') {
                    return isDog ? 'もっと聞かせてほしいワン' : 'あなたのことを知りたいです';
                  }
                  if (activeMood === 'thinking') {
                    return isDog ? 'しっかり考えているワン...' : '丁寧に向き合っています';
                  }
                  return isDog ? 'キミのペースで大丈夫だワン' : 'あなたのペースで大丈夫です';
                })()}
            </p>
          </div>
      </div>

      <div className="absolute bottom-6 right-6 text-sm font-mono font-bold text-slate-300 select-none bg-white px-2 py-1 rounded border border-slate-100">
        Ver {APP_VERSION}
      </div>
    </div>
  );
};

export default AIAvatar;
