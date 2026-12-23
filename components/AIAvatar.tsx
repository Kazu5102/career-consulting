
// components/AIAvatar.tsx - v7.20 - 2026-12-22 - 本文の選択肢廃止・HINT集約＆毎ターン引き継ぎ判定実行
import React from 'react';
import { APP_VERSION } from '../constants';

export type Mood = 'neutral' | 'happy' | 'curious' | 'thinking' | 'reassure';

interface AvatarComponentProps {
  mood?: Mood;
  isLoading?: boolean;
  isCompact?: boolean;
}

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

export const SARA_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/sara_neutral.png',
    happy: '/assets/avatars/sara_happy.png',
    curious: '/assets/avatars/sara_curious.png',
    thinking: '/assets/avatars/sara_thinking.png',
    reassure: '/assets/avatars/sara_reassure.png',
};

export const KEN_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/ken_neutral.png',
    happy: '/assets/avatars/ken_happy.png',
    curious: '/assets/avatars/ken_curious.png',
    thinking: '/assets/avatars/ken_thinking.png',
    reassure: '/assets/avatars/ken_reassure.png',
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

export const BISCUIT_AVATAR_IMAGES: AvatarImageMap = {
    neutral: '/assets/avatars/biscuit_neutral.png',
    happy: '/assets/avatars/biscuit_happy.png',
    curious: '/assets/avatars/biscuit_curious.png',
    thinking: '/assets/avatars/biscuit_thinking.png',
    reassure: '/assets/avatars/biscuit_reassure.png',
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
    accent?: 'sky' | 'violet' | 'rose' | 'emerald' | 'amber';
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
    const isRose = accent === 'rose';
    const isEmerald = accent === 'emerald';
    const isAmber = accent === 'amber';
    const baseBgClass = isAmber ? 'bg-white' : isEmerald ? 'bg-emerald-50' : isRose ? 'bg-rose-50' : isViolet ? 'bg-violet-50' : 'bg-sky-50';
    const ringClass = isLoading || mood === 'thinking'
        ? (isAmber ? 'ring-4 ring-amber-400/50 opacity-100 animate-pulse' : isEmerald ? 'ring-4 ring-emerald-400/45 opacity-100 animate-pulse' : isRose ? 'ring-4 ring-rose-400/45 opacity-100 animate-pulse' : isViolet ? 'ring-4 ring-violet-400/45 opacity-100 animate-pulse' : 'ring-4 ring-sky-400/40 opacity-100 animate-pulse')
        : mood === 'happy'
        ? 'ring-4 ring-amber-300/45 opacity-100 animate-pulse'
        : mood === 'reassure'
        ? (isAmber ? 'ring-4 ring-orange-300/50 opacity-100' : isEmerald ? 'ring-4 ring-teal-300/45 opacity-100' : isRose ? 'ring-4 ring-pink-300/45 opacity-100' : isViolet ? 'ring-4 ring-rose-300/45 opacity-100' : 'ring-4 ring-emerald-300/40 opacity-100')
        : mood === 'curious'
        ? (isAmber ? 'ring-4 ring-amber-300/45 opacity-100' : isEmerald ? 'ring-4 ring-emerald-300/40 opacity-100' : isRose ? 'ring-4 ring-rose-300/40 opacity-100' : isViolet ? 'ring-4 ring-indigo-300/40 opacity-100' : 'ring-4 ring-sky-300/40 opacity-100')
        : (isAmber ? 'ring-2 ring-amber-300/45 opacity-85 animate-ban-ring' : isEmerald ? 'ring-2 ring-emerald-200/45 opacity-80 animate-ban-ring' : isRose ? 'ring-2 ring-rose-200/45 opacity-80 animate-ban-ring' : isViolet ? 'ring-2 ring-violet-200/40 opacity-80 animate-ban-ring' : 'ring-2 ring-sky-200/30 opacity-70 animate-ban-ring');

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
                    <div className={`absolute inset-0 bg-gradient-to-t ${isAmber ? 'from-amber-400/20 via-orange-300/10' : isEmerald ? 'from-emerald-500/15 via-teal-300/10' : isRose ? 'from-rose-400/15 via-pink-300/10' : isViolet ? 'from-violet-500/15 via-indigo-400/10' : 'from-sky-600/20 via-sky-400/10'} to-transparent pointer-events-none animate-pulse transition-opacity duration-500`} />
                )}
                {mood === 'happy' && (
                    <div className="absolute inset-0 bg-gradient-to-t from-amber-400/20 via-rose-400/10 to-transparent pointer-events-none animate-pulse transition-opacity duration-500" />
                )}
                {mood === 'reassure' && (
                    <div className={`absolute inset-0 bg-gradient-to-t ${isAmber ? 'from-rose-300/20 via-amber-200/15' : isEmerald ? 'from-teal-400/20 via-emerald-200/10' : isRose ? 'from-pink-300/20 via-rose-200/15' : isViolet ? 'from-rose-400/20 via-violet-300/10' : 'from-emerald-400/20 via-sky-400/10'} to-transparent pointer-events-none transition-opacity duration-500`} />
                )}
                {mood === 'curious' && (
                    <div className={`absolute inset-0 bg-gradient-to-t ${isAmber ? 'from-amber-300/20 via-yellow-200/10' : isEmerald ? 'from-emerald-300/15 via-sky-200/10' : isRose ? 'from-amber-200/15 via-rose-200/10' : isViolet ? 'from-amber-300/15 via-violet-300/10' : 'from-amber-400/15 via-sky-300/10'} to-transparent pointer-events-none transition-opacity duration-500`} />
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

const SARA_FRAMING: AvatarFramingConfig = {
    scale: 1.03,
    translateX: '0%',
    translateY: '1%',
    rotateDeg: 0,
    compactScale: 1.06,
    compactTranslateX: '0%',
    compactTranslateY: '1%',
    compactRotateDeg: 0,
};

export const SaraImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="SARA"
        images={SARA_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="rose"
        enableBlinkOverlay={false}
        framing={SARA_FRAMING}
    />
);

const KEN_FRAMING: AvatarFramingConfig = {
    scale: 1.03,
    translateX: '0%',
    translateY: '1%',
    rotateDeg: 0,
    compactScale: 1.06,
    compactTranslateX: '0%',
    compactTranslateY: '1%',
    compactRotateDeg: 0,
};

export const KenImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="KEN"
        images={KEN_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="emerald"
        enableBlinkOverlay={false}
        framing={KEN_FRAMING}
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
        name="もち"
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

const BISCUIT_FRAMING: AvatarFramingConfig = {
    scale: 1.04,
    translateX: '0%',
    translateY: '1%',
    rotateDeg: 0,
    compactScale: 1.06,
    compactTranslateX: '0%',
    compactTranslateY: '1%',
    compactRotateDeg: 0,
};

export const BiscuitImageAvatar: React.FC<AvatarComponentProps> = ({ mood = 'neutral', isLoading = false, isCompact = false }) => (
    <MultiExpressionImageAvatar
        name="ビスケット"
        images={BISCUIT_AVATAR_IMAGES}
        mood={mood}
        isLoading={isLoading}
        isCompact={isCompact}
        accent="amber"
        enableBlinkOverlay={false}
        framing={BISCUIT_FRAMING}
    />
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

  // 過去の保存履歴・エクスポートHTMLに含まれる旧ID（人間・わんこ）を名前ベース正規化IDへ解決
  const LEGACY_KEY_ALIASES: Record<string, string> = {
    human_female_1: 'human_mina',
    human_female_2: 'human_mina',
    human_female_3: 'human_sara',
    human_male_1: 'human_ban',
    human_male_2: 'human_ban',
    human_male_3: 'human_ken',
    dog_shiba_1: 'dog_mochi',
    dog_poodle_1: 'dog_coco',
    dog_corgi_1: 'dog_sora',
    dog_retriever_1: 'dog_leo',
    dog_husky_1: 'dog_maron',
    dog_pug_1: 'dog_mochi',
  };

  const renderAvatar = () => {
    const resolvedKey = LEGACY_KEY_ALIASES[avatarKey] || avatarKey;
    switch (resolvedKey) {
      case 'human_mina': return <MinaImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'human_sara': return <SaraImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'human_ban': return <BanImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'human_ken': return <KenImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_mochi': return <MochiImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_coco': return <CocoImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_sora': return <SoraImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_leo': return <LeoImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_maron': return <MaronImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_biscuit': return <BiscuitImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      case 'dog_kotetsu': return <KotetsuImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
      default:
        // 過去の保存履歴で未登録IDを参照する場合の安全フォールバック
        return resolvedKey.startsWith('dog_')
          ? <MochiImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />
          : <MinaImageAvatar mood={activeMood} isLoading={isLoading} isCompact={isCompact} />;
    }
  };

  if (isCompact) {
    return (
      <div className="w-full h-full bg-rose-50 flex items-center justify-center relative overflow-hidden rounded-full shadow-inner border border-rose-200/50">
        <div className="absolute inset-0 bg-grid-slate-200/20 opacity-20"></div>
        <div className="relative w-full h-full flex items-center justify-center p-0">
          <div className="w-full h-full flex items-center justify-center scale-100">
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
        <div className="w-full h-full scale-100">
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
