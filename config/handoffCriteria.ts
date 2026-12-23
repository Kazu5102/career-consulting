// config/handoffCriteria.ts - v7.20 - 2026-12-22 - 本文の選択肢廃止・HINT集約＆毎ターン引き継ぎ判定実行

export type HandoffCriterionId =
  | 'theme'
  | 'situation'
  | 'values'
  | 'constraints'
  | 'specificity';

export interface HandoffCriterionDefinition {
  id: HandoffCriterionId;
  label: string;
  shortLabel: string;
  required: boolean;
  description: string;
  evaluationHint: string;
}

export interface HandoffChecklist {
  theme: boolean;
  situation: boolean;
  values: boolean;
  constraints: boolean;
  specificity: boolean;
}

export interface HandoffEvaluation {
  checklist: HandoffChecklist;
  requiredMetCount: number;
  requiredTotal: number;
  optionalMetCount: number;
  optionalTotal: number;
  totalMetCount: number;
  totalCriteria: number;
  isReady: boolean;
  isHighlighted: boolean;
  isChipVisible: boolean;
  readinessScore: number;
  missingRequired: HandoffCriterionDefinition[];
}

interface MessageLike {
  author: string;
  text: string;
}

/**
 * キャリアコンサルタント引き継ぎ基準（単一の信頼ソース）
 * ※ここを編集するだけで、フロントUI・AI判定プロンプト・モック評価・進捗計算がすべて同期されます。
 */
export const HANDOFF_CRITERIA: readonly HandoffCriterionDefinition[] = [
  {
    id: 'theme',
    label: '相談テーマ（主訴）',
    shortLabel: 'テーマ',
    required: true,
    description: '何について相談したいか（転職・現職の悩み・適性・今後の方向性など）が把握できている',
    evaluationHint: '相談したい主題・悩み・知りたいテーマが明示されていれば true',
  },
  {
    id: 'situation',
    label: '現状・背景（事実）',
    shortLabel: '現状・背景',
    required: true,
    description: '現在の立場・環境・職種や、直近で起きている具体的な出来事が把握できている',
    evaluationHint: '仕事・学業・家庭・環境などの現在の状況や出来事（事実）が語られていれば true',
  },
  {
    id: 'values',
    label: '感情・価値観（本音）',
    shortLabel: '感情・価値観',
    required: true,
    description: '今どう感じているか（不安・納得感・楽しさ等）や、大切にしたいことが把握できている',
    evaluationHint: '気持ち・感情・やりがい・違和感・大事にしたい価値観の表現があれば true',
  },
  {
    id: 'constraints',
    label: '希望・制約条件',
    shortLabel: '希望・制約',
    required: false,
    description: 'これからの希望、時期、働き方、家庭事情などの現実的な条件や制約が把握できている',
    evaluationHint: '今後の希望・目標・時期・場所・時間・育児介護・収入などの条件に触れていれば true',
  },
  {
    id: 'specificity',
    label: '本人の言葉（具体性）',
    shortLabel: '具体性',
    required: false,
    description: '番号選択や挨拶だけでなく、具体的な場面やエピソードを本人の言葉で語れている',
    evaluationHint: '単なる数字・相づち・定型チップだけでなく具体的なエピソードや自分の言葉があれば true',
  },
] as const;

export const HANDOFF_RULES = {
  /** 必須項目が揃っていても最低限必要なユーザー発話回数 */
  MIN_USER_MESSAGES_FOR_READY: 2,
  /** 補助項目を含め「充実・強調表示」にするための補助充足数 */
  HIGHLIGHT_OPTIONAL_MET_COUNT: 1,
  /** 万が一必須項目が揃わないまま会話が長引いた場合の安全網（まとめチップ表示） */
  SAFETY_NET_USER_MESSAGES: 12,
  /** 具体性（ローカル簡易推定）の合計文字数目安 */
  MIN_USER_CHARS_FOR_SPECIFICITY: 45,
  /** 1発話あたり具体性ありとみなす非選択テキスト文字数目安 */
  MIN_SUBSTANTIVE_MESSAGE_CHARS: 14,
  /** サーバー・プロンプト評価に送る最大直近メッセージ数 */
  EVALUATION_HISTORY_WINDOW: 20,
} as const;

export const HANDOFF_UI_LABELS = {
  CHIP_READY: 'ここまでの話をまとめる',
  CHIP_HIGHLIGHTED: '✨ ここまでの話をまとめる',
  FOOTER_READY_TITLE: '相談を終了して整理する',
  FOOTER_READY_SUB: '引き継ぎOK・振り返りシート作成',
  FOOTER_HIGHLIGHTED_SUB: '十分な情報が揃いました',
  FOOTER_PENDING_TITLE: '要約の準備中',
  FOOTER_PENDING_SUB_PREFIX: 'あと確認',
} as const;

export const createEmptyHandoffChecklist = (): HandoffChecklist => ({
  theme: false,
  situation: false,
  values: false,
  constraints: false,
  specificity: false,
});

export const normalizeHandoffChecklist = (raw: unknown): HandoffChecklist => {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    theme: Boolean(obj.theme),
    situation: Boolean(obj.situation),
    values: Boolean(obj.values),
    constraints: Boolean(obj.constraints),
    specificity: Boolean(obj.specificity),
  };
};

/** 過去のターンで充足済みと確認された項目を維持しつつ最新判定を統合 */
export const mergeHandoffChecklist = (
  prev: HandoffChecklist,
  next?: Partial<HandoffChecklist> | null
): HandoffChecklist => {
  if (!next) return { ...prev };
  return {
    theme: Boolean(prev.theme || next.theme),
    situation: Boolean(prev.situation || next.situation),
    values: Boolean(prev.values || next.values),
    constraints: Boolean(prev.constraints || next.constraints),
    specificity: Boolean(prev.specificity || next.specificity),
  };
};

/** チェックリストから引き継ぎ準備度（スコア・OK判定・強調表示・不足必須項目）を算出 */
export const evaluateHandoffReadiness = (
  checklist: HandoffChecklist,
  userMessageCount: number
): HandoffEvaluation => {
  const requiredItems = HANDOFF_CRITERIA.filter((c) => c.required);
  const optionalItems = HANDOFF_CRITERIA.filter((c) => !c.required);

  const missingRequired = requiredItems.filter((c) => !checklist[c.id]);
  const requiredMetCount = requiredItems.length - missingRequired.length;
  const optionalMetCount = optionalItems.filter((c) => checklist[c.id]).length;

  const requiredRatio = requiredItems.length > 0 ? requiredMetCount / requiredItems.length : 1;
  const optionalRatio = optionalItems.length > 0 ? optionalMetCount / optionalItems.length : 1;
  const readinessScore = Number((requiredRatio * 0.7 + optionalRatio * 0.3).toFixed(2));

  const isReady =
    userMessageCount >= HANDOFF_RULES.MIN_USER_MESSAGES_FOR_READY &&
    requiredMetCount === requiredItems.length;

  const isHighlighted =
    isReady && optionalMetCount >= HANDOFF_RULES.HIGHLIGHT_OPTIONAL_MET_COUNT;

  const isChipVisible =
    isReady || userMessageCount >= HANDOFF_RULES.SAFETY_NET_USER_MESSAGES;

  return {
    checklist,
    requiredMetCount,
    requiredTotal: requiredItems.length,
    optionalMetCount,
    optionalTotal: optionalItems.length,
    totalMetCount: requiredMetCount + optionalMetCount,
    totalCriteria: HANDOFF_CRITERIA.length,
    isReady,
    isHighlighted,
    isChipVisible,
    readinessScore,
    missingRequired,
  };
};

/** Geminiプロンプト埋め込み用の引き継ぎ基準セクションを自動生成 */
export const buildHandoffCriteriaPromptSection = (): string => {
  const requiredLines = HANDOFF_CRITERIA.filter((c) => c.required)
    .map((c) => `- ${c.id}（必須: ${c.label}）: ${c.evaluationHint}`)
    .join('\n');
  const optionalLines = HANDOFF_CRITERIA.filter((c) => !c.required)
    .map((c) => `- ${c.id}（補助: ${c.label}）: ${c.evaluationHint}`)
    .join('\n');

  return `【キャリアコンサルタント引き継ぎチェックリスト（handoffChecklist）の判定基準】
対話履歴全体を通して、クライアント（ユーザー）側の発言に以下の情報が含まれているかを各キーごとに厳格に true / false で判定してください（AIの勝手な推測だけで true にしないこと）。
${requiredLines}
${optionalLines}

【進捗度（readinessScore）の基準】
必須3項目（theme, situation, values）の充足率を70%、補助2項目（constraints, specificity）の充足率を30%として 0.0〜1.0 で算出してください。`;
};

const isTriggerOrChoiceOnly = (text: string): boolean => {
  const t = text.trim();
  if (!t) return true;
  if (/^[1-5①-⑤1️⃣2️⃣3️⃣4️⃣5️⃣]+(番)?$/.test(t)) return true;
  if (
    t.includes('ここまでの話をまとめる') ||
    t === '終了' ||
    t === '完了' ||
    t === 'はい' ||
    t === 'いいえ' ||
    t === 'お願いします'
  ) {
    return true;
  }
  return false;
};

/** モック実行時および選択肢抽出ターン用の軽量ローカル推定 */
export const inferHandoffChecklistHeuristically = (
  messages: MessageLike[]
): HandoffChecklist => {
  const userTexts = messages
    .filter((m) => m.author === 'user')
    .map((m) => (m.text || '').trim())
    .filter(Boolean);

  const joined = userTexts.join('\n');
  const substantiveTexts = userTexts.filter((t) => !isTriggerOrChoiceOnly(t));
  const substantiveChars = substantiveTexts.reduce((sum, t) => sum + t.length, 0);

  const theme =
    /(転職|退職|キャリア|仕事|職場|職種|異動|昇進|今後|将来|強み|適性|悩み|迷い|相談|進路|方向性|働き方|人間関係|評価|やりがい|スキル)/.test(
      joined
    );
  const situation =
    /(今|現在|現職|今の|働いて|担当|営業|事務|エンジニア|管理|チーム|上司|同僚|会社|部署|年|ヶ月|最近|先週|毎日|残業|忙し|環境|状況|立場|プロジェクト|業務|学生|主婦|育児|介護)/.test(
      joined
    );
  const values =
    /(不安|モヤモヤ|辛い|つらい|しんどい|疲れた|嬉し|楽し|好き|嫌|苦手|得意|大切|大事|重視|こだわり|納得|達成|感謝|安心|焦り|イライラ|満足|不満|気持ち|本音|思い|感じ|違和感|やりがい)/.test(
      joined
    );
  const constraints =
    /(希望|したい|なりたい|目指|年収|給与|給料|場所|都内|在宅|リモート|出社|時間|時短|休み|土日|残業|時期|来月|来年|ヶ月以内|家庭|子供|子ども|親|介護|資格|条件|制約|譲れない|無理)/.test(
      joined
    );
  const specificity =
    substantiveChars >= HANDOFF_RULES.MIN_USER_CHARS_FOR_SPECIFICITY ||
    substantiveTexts.filter((t) => t.length >= HANDOFF_RULES.MIN_SUBSTANTIVE_MESSAGE_CHARS).length >= 2;

  return {
    theme,
    situation,
    values,
    constraints,
    specificity,
  };
};
