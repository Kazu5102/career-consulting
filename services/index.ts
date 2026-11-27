// services/index.ts - v7.11 - 2026-11-26 - 案C: 相談わんこ「レオ」5表情高画質フルフレーム再切り出し・円枠いっぱい配置最適化
import * as realService from './geminiService';
import * as mockService from './mockGeminiService';
import { trackApiUsage } from './usageTrackingService';
import type { ChatMessage, StoredConversation, AnalysisData, AIType, TrajectoryAnalysisData, HiddenPotentialData, SkillMatchingResult, UserProfile, FactSummaryData } from '../types';
import { StreamUpdate } from './geminiService';

// Mutable service reference to allow runtime fallback (デフォルトはリアルサービスを優先試行)
let activeService: any = realService;
let isMockActive = false;

/**
 * サーバー接続状態の検証と自動昇格/縮退
 * realServiceのヘルスチェックを試行し、APIキー疎通可ならREALを維持、未設定・エラー時は安全にMOCKへ縮退
 */
export const checkServerStatus = async (): Promise<{status: string; mode?: string}> => {
    try {
        const res = await realService.checkServerStatus();
        if (res && res.status === 'ok' && res.mode !== 'mock') {
            activeService = realService;
            isMockActive = false;
            console.log("✅ [API Connected] Using REAL Gemini Service (Express Proxy).");
            return { status: 'ok', mode: 'gemini' };
        }
        console.warn("⚠️ [API Key Missing or Mock Mode] Falling back cleanly to structured MOCK service.");
        activeService = mockService;
        isMockActive = true;
        return { status: 'ok', mode: 'mock' };
    } catch (e) {
        console.warn("⚠️ [Proxy Unavailable] Automatically falling back to MOCK service.", e);
        activeService = mockService;
        isMockActive = true;
        return { status: 'ok', mode: 'mock' }; // アプリを止めず安全にモックで進行
    }
};

/**
 * Forces the application to use the Mock Service.
 * Useful when the backend is unreachable or for demo purposes.
 */
export const useMockService = () => {
    console.warn("⚠️ Switching to Mock Service (Fallback Mode)");
    activeService = mockService;
    isMockActive = true;
};

/**
 * Checks if the application is currently running in Mock Mode.
 */
export const isMockMode = (): boolean => {
    return isMockActive;
};

export const getStreamingChatResponse = (messages: ChatMessage[], aiType: AIType, aiName: string, profile?: UserProfile): Promise<ReadableStream<StreamUpdate> | null> => {
    // 概算の入力テキスト量をトラッキング
    const inputLength = messages.map(m => m.text).join('').length;
    trackApiUsage(messages.map(m => m.text).join(''), '');
    return activeService.getStreamingChatResponse(messages, aiType, aiName, profile);
};

export const generateSummary = async (chatHistory: ChatMessage[], aiType: AIType, aiName: string, profile?: UserProfile): Promise<string> => {
    trackApiUsage(chatHistory.map(m => m.text).join(''), '');
    return activeService.generateSummary(chatHistory, aiType, aiName, profile);
};

export const reviseSummary = (originalSummary: string, correctionRequest: string): Promise<string> => {
    trackApiUsage(originalSummary + correctionRequest, '');
    return activeService.reviseSummary(originalSummary, correctionRequest);
};

export const analyzeConversations = (summaries: StoredConversation[]): Promise<AnalysisData> => {
    trackApiUsage(summaries.map(s => s.summary).join(''), '');
    return activeService.analyzeConversations(summaries);
};

export const analyzeTrajectory = (conversations: StoredConversation[], userId: string): Promise<TrajectoryAnalysisData> => {
    trackApiUsage(conversations.map(s => s.summary).join(''), '');
    return activeService.analyzeTrajectory(conversations, userId);
};

export const findHiddenPotential = (conversations: StoredConversation[], userId: string): Promise<HiddenPotentialData> => {
    trackApiUsage(conversations.map(s => s.summary).join(''), '');
    return activeService.findHiddenPotential(conversations, userId);
};

export const generateSummaryFromText = (textToAnalyze: string): Promise<string> => {
    trackApiUsage(textToAnalyze, '');
    return activeService.generateSummaryFromText(textToAnalyze);
};

export const performSkillMatching = (conversations: StoredConversation[]): Promise<SkillMatchingResult> => {
    trackApiUsage(conversations.map(s => s.summary).join(''), '');
    return activeService.performSkillMatching(conversations);
};

export const generateSuggestions = (messages: ChatMessage[], currentDraft?: string, signal?: AbortSignal): Promise<{ suggestions: string[], readinessScore: number }> => {
    trackApiUsage(messages.map(m => m.text).join('') + (currentDraft || ''), '');
    return activeService.generateSuggestions(messages, currentDraft, signal);
};

export const generateFactSummary = (conversations: StoredConversation[]): Promise<FactSummaryData> => {
    trackApiUsage(conversations.map(s => s.summary).join(''), '');
    return activeService.generateFactSummary(conversations);
};