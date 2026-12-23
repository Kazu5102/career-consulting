
// types.ts - v7.20 - 2026-12-22 - 本文の選択肢廃止・HINT集約＆毎ターン引き継ぎ判定実行
import type React from 'react';
import type { HandoffChecklist } from './config/handoffCriteria.ts';

export type { HandoffChecklist };

export interface SuggestionsResponse {
  suggestions: string[];
  readinessScore: number;
  handoffChecklist: HandoffChecklist;
}

export const STORAGE_VERSION = 2;

export interface StoredData {
  version: number;
  data: StoredConversation[];
  users?: UserInfo[];
  userInfo?: UserInfo;
  exportedAt?: string;
  analysisHistory?: AnalysisHistoryEntry[];
}

export interface UserInfo {
  id: string;
  nickname: string;
  pin: string;
}

export interface UserProfile {
  nickname?: string;
  stage?: string;
  age?: string;
  gender?: string;
  complaint?: string;
  lifeRoles?: string[];
  interactionStats?: {
    backCount: number;
    resetCount: number;
    totalTimeSeconds: number;
  };
  typingFluency?: {
    mean: number;
    stdDev: number;
  };
  sessionCount?: number;
}

export enum MessageAuthor {
  USER = 'user',
  AI = 'ai',
}

export interface GroundingChunk {
  web?: {
    uri?: string;
    title?: string;
  };
}

export interface GroundingMetadata {
  groundingChunks?: GroundingChunk[];
  webSearchQueries?: string[];
}

export interface ChatMessage {
  author: MessageAuthor;
  text: string;
  groundingMetadata?: GroundingMetadata;
}

export type AIType = 'human' | 'dog';

export interface StructuredSummary {
  user_summary?: string;
  pro_notes?: string;
  // v5.70 Rich Report Fields
  title?: string;
  core_insight?: string;
  analysis_points?: { category: string; observation: string }[];
  next_inquiry?: string;
  professional_summary?: string;
}

export interface StoredConversation {
  id: number;
  userId: string;
  aiName: string;
  aiType: AIType;
  aiAvatar: string;
  messages: ChatMessage[];
  summary: string;
  date: string;
  status: 'completed' | 'interrupted';
}

export interface AIAssistant {
  id: string;
  type: AIType;
  title: string;
  nameOptions: string[];
  description: string;
  avatarComponent: React.ReactElement;
  imageUrl?: string;
  avatarImages?: {
    neutral: string;
    happy?: string;
    thinking?: string;
    curious?: string;
    reassure?: string;
  };
  /** 犬種ラベル（管理・仕様同期用） */
  breed?: string;
  /** 選出枠種別（未指定は通常枠 regular 扱い） */
  tier?: 'regular' | 'special';
  /** 特別枠の個別出現確率（0〜1）。未指定時は通常枠で均等配分 */
  selectionProbability?: number;
  /** 円枠から飛び出す立体ポップアウト表現を使うか */
  hasPopOut?: boolean;
  /** 選択画面・アバターリングのアクセントテーマ */
  accent?: 'sky' | 'violet' | 'rose' | 'emerald' | 'amber';
}

export interface ChartDataPoint {
  label: string;
  value: number;
}

export interface AnalysisData {
  keyMetrics: {
    totalConsultations: number;
    commonIndustries: string[];
  };
  commonChallenges: ChartDataPoint[];
  careerAspirations: ChartDataPoint[];
  commonStrengths: string[];
  overallInsights: string;
  keyTakeaways: string[];
}

export interface SkillMatchingResult {
  keyTakeaways: string[];
  analysisSummary: string;
  recommendedRoles: RecommendedRole[];
  skillsToDevelop: SkillToDevelop[];
  learningResources: LearningResource[];
}

export interface RecommendedRole {
  role: string;
  reason: string;
  matchScore: number;
}

export interface SkillToDevelop {
  skill: string;
  reason: string;
}

export interface LearningResource {
  title: string;
  type: 'course' | 'book' | 'article' | 'video';
  provider: string;
}

export interface ConsultationEntry {
    dateTime: string;
    estimatedDurationMinutes: number;
}

export interface ReframedSkill {
  userWord: string;
  professionalSkill: string;
  insight: string;
}

export interface TrajectoryAnalysisData {
    keyTakeaways: string[];
    userId: string;
    totalConsultations: number;
    consultations: ConsultationEntry[];
    keyThemes: string[];
    detectedStrengths: string[];
    areasForDevelopment: string[];
    suggestedNextSteps: string[];
    overallSummary: string;
    triageLevel: 'high' | 'medium' | 'low';
    ageStageGap: number; // 0-100
    theoryBasis?: string;
    expertAdvice?: string;
    reframedSkills: ReframedSkill[];
    sessionStarter: string;
    narrativeTimeline?: { topic: string; emotionalTone: number }[];
    // デモ用フィールド
    dialogueDepth?: 'shallow' | 'deep';
    demoScores?: { family_education: number; welfare_protection: number };
    redFlag?: boolean;
    urgencyLevel?: 'medium' | 'high';
    extractedTags?: string[];
    typingFluencySpike?: boolean;
}

export interface HiddenPotentialData {
    hiddenSkills: SkillToDevelop[];
}

export interface FactSummaryData {
  careerHistory: string;          // 客観的な職歴・経歴
  consultationTheme: string;      // 主要な相談テーマ・課題
  constraintsAndPreferences: string; // 希望条件・物理的制約
  confirmedSkills: string;        // 保有スキル・強み・資格
  consultantNotes: string;        // 支援上の留意点・配慮事項
}

export type AnalysisStatus = 'idle' | 'loading' | 'error' | 'success';
export type AnalysisType = 'trajectory' | 'skillMatching' | 'hiddenPotential' | 'factSummary';

export interface AnalysisStateItem<T> {
  status: AnalysisStatus;
  data: T | null;
  error: string | null;
}

export type AnalysesState = {
  trajectory: AnalysisStateItem<TrajectoryAnalysisData>;
  skillMatching: AnalysisStateItem<SkillMatchingResult>;
  hiddenPotential: AnalysisStateItem<HiddenPotentialData>;
  factSummary: AnalysisStateItem<FactSummaryData>;
};

export interface UserAnalysisCache {
    trajectory?: (TrajectoryAnalysisData | { error: string });
    skillMatching?: (SkillMatchingResult | { error: string });
    hiddenPotential?: (HiddenPotentialData | { error: string });
    factSummary?: (FactSummaryData | { error: string });
}

export interface AnalysisHistoryEntry {
    id: string;
    userId: string;
    timestamp: number;
    type: 'trajectory' | 'skillMatching' | 'factSummary';
    data: TrajectoryAnalysisData | SkillMatchingResult | FactSummaryData;
}

export interface SurveyConfig {
  isEnabled: boolean;
  url: string;
  title: string;
  description: string;
}
