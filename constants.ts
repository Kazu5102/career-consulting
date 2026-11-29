
// constants.ts
// v7.13 - 2026-11-29 - 案A: 虎徹「両手枠外飛び出し」立体ポップアウトアバター導入・透過レイヤー実装
export const APP_VERSION = "7.13";

/**
 * AI Service Configuration
 * 最新のAI Studioガイドラインに基づき、性能・安定性のバランスが取れたモデルを採用
 */
export const AI_CONFIG = {
    // 対話用: Gemini 4 Hydrogen (ThinkingLevel対応)
    CHAT_MODEL: 'gemini-4-hydrogen',
    // 分析用: Gemini 4 Hydrogen
    ANALYSIS_MODEL: 'gemini-4-hydrogen',
    // 補助・フォールバック用: 低遅延モデル (Gemini 3.1 Flash Lite)
    LITE_MODEL: 'gemini-3.1-flash-lite',
    // ストリーミング接続およびチャンク待機タイムアウト（ミリ秒）
    STREAM_TIMEOUT: 12000,
};

// Feature Toggles (機能の有効/無効の切り替えスイッチ。本番環境への移行時に使用)
export const FEATURES = {
  // trueの場合：API消費の記録を行い、管理者画面にシミュレーターを表示します。
  // falseの場合：完全に隠蔽され、トラッキングの負荷も無効化されます（本番リリース用推奨）。
  ENABLE_USAGE_TRACKING: true,
};

// Storage Keys
export const STORAGE_KEYS = {
    CONSENT: `legal_consent_v${APP_VERSION}`,
    SURVEY_ENABLED: 'survey_enabled_v1',
    ADMIN_PASSWORD: 'adminPassword_v1',
    DEV_LOG: 'devLog_v1',
    USERS: 'careerConsultingUsers_v1',
    CONSULTATIONS: 'careerConsultations',
    ANALYSIS_HISTORY: 'careerAnalysisHistory_v1'
};
