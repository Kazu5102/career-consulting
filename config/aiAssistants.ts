
// config/aiAssistants.ts - v7.13 - 2026-11-29 - 案A: 虎徹「両手枠外飛び出し」立体ポップアウトアバター導入・透過レイヤー実装
import React from 'react';
import { AIAssistant } from '../types';
import { 
  BanImageAvatar, BAN_AVATAR_IMAGES, MinaImageAvatar, MINA_AVATAR_IMAGES, FemaleAvatar2, MaleAvatar2, FemaleAvatar3, MaleAvatar3,
  MochiImageAvatar, MOCHI_AVATAR_IMAGES, CocoImageAvatar, COCO_AVATAR_IMAGES, SoraImageAvatar, SORA_AVATAR_IMAGES, LeoImageAvatar, LEO_AVATAR_IMAGES, MaronImageAvatar, MARON_AVATAR_IMAGES, PugAvatar,
  KotetsuImageAvatar, KOTETSU_AVATAR_IMAGES
} from '../components/AIAvatar';

export const ASSISTANTS: AIAssistant[] = [
  // Human Avatars - Fixed Gender-Name Alignment
  { 
    id: 'human_female_1',
    type: 'human', 
    title: "エンパシー・ナビゲーター",
    nameOptions: ['MINA'],
    description: "温かな傾聴力と柔らかな視点であなたの想いに寄り添い、心地よく本音を引き出すキャリアパートナーです。",
    avatarComponent: React.createElement(MinaImageAvatar),
    imageUrl: MINA_AVATAR_IMAGES.neutral,
    avatarImages: MINA_AVATAR_IMAGES,
  },
  { 
    id: 'human_male_1',
    type: 'human', 
    title: "インサイト・アーキテクト",
    nameOptions: ['BAN'],
    description: "あなたの内なる声と言語化されない強みを繋ぎ合わせ、新しいキャリアの設計図を描きます。",
    avatarComponent: React.createElement(BanImageAvatar),
    imageUrl: BAN_AVATAR_IMAGES.neutral,
    avatarImages: BAN_AVATAR_IMAGES,
  },
  { 
    id: 'human_female_2',
    type: 'human', 
    title: "グロース・カタリスト",
    nameOptions: ['ハルカ', 'ナナミ', 'ユイ', 'ミサキ'],
    description: "ポジティブな視座の転換を促し、挑戦への不安を確信へと変える対話を得意とします。",
    avatarComponent: React.createElement(FemaleAvatar2)
  },
  { 
    id: 'human_male_2',
    type: 'human', 
    title: "マーケット・アナリスト",
    nameOptions: ['レン', 'ハルト', 'ユウキ', 'タクミ'],
    description: "市場の動向と個人のポテンシャルを掛け合わせ、最も合理的なキャリアパスを提案します。",
    avatarComponent: React.createElement(MaleAvatar2)
  },
  { 
    id: 'human_female_3',
    type: 'human', 
    title: "リード・メンター",
    nameOptions: ['シオリ', 'マドカ', 'トモコ', 'キョウコ'],
    description: "数多くの事例を経験した叡智に基づき、長期的な視点からあなたの人生の航路を照らします。",
    avatarComponent: React.createElement(FemaleAvatar3)
  },
  { 
    id: 'human_male_3',
    type: 'human', 
    title: "テック・スペシャリスト",
    nameOptions: ['ケンジ', 'シンジ', 'リョウ', 'ダイスケ'],
    description: "専門職やIT業界の潮流に精通し、具体的で実用的なスキルセットの構築を支援します。",
    avatarComponent: React.createElement(MaleAvatar3)
  },
  // Dog Avatars - RESTRICTED FROM CHANGES
  {
    id: 'dog_shiba_1',
    type: 'dog',
    title: "相談わんこ (モチ)",
    nameOptions: ['モチ'],
    description: "チェックのバンダナが似合う、元気いっぱいの柴犬。あたたかな笑顔とポジティブな対話であなたを力強く励まします。",
    avatarComponent: React.createElement(MochiImageAvatar),
    imageUrl: MOCHI_AVATAR_IMAGES.neutral,
    avatarImages: MOCHI_AVATAR_IMAGES,
  },
  {
    id: 'dog_poodle_1',
    type: 'dog',
    title: "相談わんこ (ココ)",
    nameOptions: ['ココ'],
    description: "大きなピンクリボンがチャームポイントのトイプードル。ふわっと優しい笑顔と軽やかな傾聴で、あなたの気持ちを丁寧に受け止めます。",
    avatarComponent: React.createElement(CocoImageAvatar),
    imageUrl: COCO_AVATAR_IMAGES.neutral,
    avatarImages: COCO_AVATAR_IMAGES,
  },
  {
    id: 'dog_corgi_1',
    type: 'dog',
    title: "相談わんこ (ソラ)",
    nameOptions: ['ソラ'],
    description: "チェックのマフラーがお気に入りのミニチュア・シュナウザー。あなたの気持ちに明るく寄り添い、前向きな一歩を応援します。",
    avatarComponent: React.createElement(SoraImageAvatar),
    imageUrl: SORA_AVATAR_IMAGES.neutral,
    avatarImages: SORA_AVATAR_IMAGES,
  },
  {
    id: 'dog_retriever_1',
    type: 'dog',
    title: "相談わんこ (レオ)",
    nameOptions: ['レオ'],
    description: "チェックのマフラーとアーガイル柄ニットが似合うゴールデンレトリバー。知的で穏やかな包容力で、あなたのどんな話も優しく受け止めます。",
    avatarComponent: React.createElement(LeoImageAvatar),
    imageUrl: LEO_AVATAR_IMAGES.neutral,
    avatarImages: LEO_AVATAR_IMAGES,
  },
  {
    id: 'dog_husky_1',
    type: 'dog',
    title: "相談わんこ (マロン)",
    nameOptions: ['マロン'],
    description: "ケーブル編みのケープと肉球ボタンのリボンがチャームポイントのコーギー。豊かな表情と温かな寄り添いで、あなたの気持ちを明るく受け止めます。",
    avatarComponent: React.createElement(MaronImageAvatar),
    imageUrl: MARON_AVATAR_IMAGES.neutral,
    avatarImages: MARON_AVATAR_IMAGES,
  },
  {
    id: 'dog_pug_1',
    type: 'dog',
    title: "相談わんこ (パグ)",
    nameOptions: ['ぷく', 'ゴン', 'まる'],
    description: "癒やしの専門犬。あなたの心をほっこり解きほぐします。",
    avatarComponent: React.createElement(PugAvatar)
  },
  {
    id: 'dog_kotetsu',
    type: 'dog',
    title: "相談わんこ (虎徹)",
    nameOptions: ['虎徹'],
    description: "ちわわ＋プードルのMIX犬（チワプー）。最高レベルの寄り添い力で、あなたの心に優しく深く、ずっと寄り添い続けます。",
    avatarComponent: React.createElement(KotetsuImageAvatar),
    imageUrl: KOTETSU_AVATAR_IMAGES.neutral,
    avatarImages: KOTETSU_AVATAR_IMAGES,
  },
];
