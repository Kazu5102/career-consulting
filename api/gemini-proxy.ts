// api/gemini-proxy.ts - v7.21 - 2026-12-22 - 3段階モデル縮退・途中切断救済・モック品質改善
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import {
    HANDOFF_RULES,
    buildHandoffCriteriaPromptSection,
    evaluateHandoffReadiness,
    inferHandoffChecklistHeuristically,
    normalizeHandoffChecklist,
} from "../config/handoffCriteria.ts";

// 最新のスキルガイドラインに基づく有効モデル選定（gemini_api SKILL.md準拠）
const CHAT_MODEL = 'gemini-helium';
const ANALYSIS_MODEL = 'gemini-4-hydrogen';
const LITE_MODEL = 'gemini-3.5-flash-lite';

// タイムアウト定数（ミリ秒：最悪待ち時間の肥大化を防ぐためタイトめに設定）
const NON_STREAM_TIMEOUT_MS = 20000;
const STREAM_INIT_TIMEOUT_MS = 12000;
const STREAM_FIRST_CHUNK_TIMEOUT_MS = 12000;
const STREAM_NEXT_CHUNK_TIMEOUT_MS = 15000;

// Vercel Serverless Function Configuration
export const config = {
  maxDuration: 120,
};

// Express / Vercel 両対応のポータブルリクエスト・レスポンス型（Node 22 Strip-TS互換のためenum不使用）
export interface ProxyRequest {
  method?: string;
  body?: any;
}

export interface ProxyResponse {
  headersSent?: boolean;
  writableEnded?: boolean;
  setHeader: (name: string, value: string) => any;
  flushHeaders?: () => void;
  status: (code: number) => ProxyResponse;
  json: (body: any) => any;
  write: (chunk: any) => any;
  end: () => any;
}

const MessageAuthor = { USER: 'user', AI: 'ai' } as const;
type MessageAuthor = typeof MessageAuthor[keyof typeof MessageAuthor];

interface ChatMessage { author: MessageAuthor | string; text: string; }
type AIType = 'human' | 'dog';

interface UserProfile {
  stage?: string;
  age?: string;
  gender?: string;
  complaint?: string;
  lifeRoles?: string[];
  typingFluency?: { mean: number; stdDev: number };
  sessionCount?: number;
}

interface StoredConversation {
  id: number;
  userId: string;
  messages: ChatMessage[];
  summary: string;
  date: string;
}

const resolveApiKey = (): string | undefined => {
    return (
        process.env.GEMINI_API_KEY ||
        process.env.GOOGLE_GENAI_API_KEY ||
        process.env.API_KEY ||
        process.env.VITE_GEMINI_API_KEY
    )?.trim() || undefined;
};

let ai: GoogleGenAI | null = null;
const getAIClient = () => {
    if (!ai) {
        const apiKey = resolveApiKey();
        if (!apiKey) {
            console.error("[CRITICAL] API Key is missing.");
            throw new Error("APIキーが設定されていません。SettingsのSecretsセクションを確認してください。");
        }
        ai = new GoogleGenAI({
            apiKey,
            httpOptions: {
                headers: {
                    'User-Agent': 'aistudio-build',
                }
            }
        });
    }
    return ai;
};

const buildThinkingConfig = (modelName: string, level: ThinkingLevel) => {
    if (modelName.startsWith('gemini-4-') || modelName === 'gemini-helium') {
        return { thinkingConfig: { thinkingLevel: level } };
    }
    return {};
};

const withAttemptTimeout = async <T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    // タイムアウト後に遅延rejectしても未処理Promise Rejectionにならないよう保護
    promise.catch(() => {});
    try {
        return await Promise.race([
            promise,
            new Promise<T>((_, reject) => {
                timer = setTimeout(() => reject(new Error(`UPSTREAM_TIMEOUT_${label}_${timeoutMs}ms`)), timeoutMs);
            })
        ]);
    } finally {
        if (timer) clearTimeout(timer);
    }
};

const isRecoverableModelError = (error: any): boolean => {
    const msg = String(error?.message || '');
    return (
        error?.status === 503 ||
        error?.status === 429 ||
        error?.status === 404 ||
        error?.status === 400 ||
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('404') ||
        msg.includes('400') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('UPSTREAM_TIMEOUT') ||
        msg.includes('fetch failed') ||
        msg.includes('not found')
    );
};

// Retry helper for non-streaming requests (最大3段階モデル縮退)
async function fetchGeminiWithRetry(
    modelCall: (modelName: string) => Promise<any>,
    initialModel: string,
    fallbackModel: string = LITE_MODEL,
    tertiaryModel?: string
) {
    const modelsToTry = Array.from(new Set([initialModel, fallbackModel, ...(tertiaryModel ? [tertiaryModel] : [])]));
    let lastError: any;

    for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
        const currentModel = modelsToTry[attempt];
        try {
            if (attempt > 0) {
                const waitMs = 200 * attempt;
                console.warn(`[Generate Fallback] Attempt ${attempt + 1}/${modelsToTry.length} switching to ${currentModel} after ${waitMs}ms`);
                await new Promise(r => setTimeout(r, waitMs));
            }
            return await withAttemptTimeout(modelCall(currentModel), NON_STREAM_TIMEOUT_MS, currentModel);
        } catch (error: any) {
            lastError = error;
            console.error(`[Generate Error] Attempt ${attempt + 1} failed for model ${currentModel}:`, error.message || error);

            if (!isRecoverableModelError(error) || attempt === modelsToTry.length - 1) {
                throw error;
            }
        }
    }
    throw lastError;
}

// SSE streaming helper (最大3段階モデル縮退・途中切断503時もreset通知で安全再送)
async function streamGeminiResponse(
    res: ProxyResponse,
    modelCall: (modelName: string) => Promise<any>,
    initialModel: string,
    fallbackModel: string = LITE_MODEL,
    tertiaryModel?: string
) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const modelsToTry = Array.from(new Set([initialModel, fallbackModel, ...(tertiaryModel ? [tertiaryModel] : [])]));
    let emittedAnyText = false;

    try {
        let lastError: any = null;

        for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
            const currentModel = modelsToTry[attempt];
            let iterator: AsyncIterator<any> | null = null;
            let attemptEmitted = false;
            try {
                if (attempt > 0) {
                    const waitMs = 150 * attempt;
                    console.warn(`[Stream Fallback] Attempt ${attempt + 1}/${modelsToTry.length} switching to ${currentModel} after ${waitMs}ms`);
                    if (!res.writableEnded) {
                        // 途中まで出力したテキストがある場合はクライアント側へリセット通知して二重連結を防止
                        if (emittedAnyText) {
                            res.write(`data: ${JSON.stringify({ status: 'reset', model: currentModel })}\n\n`);
                        } else {
                            res.write(`data: ${JSON.stringify({ status: 'quota_fallback', model: currentModel })}\n\n`);
                        }
                    }
                    await new Promise(r => setTimeout(r, waitMs));
                }

                const streamResponse = await withAttemptTimeout<any>(modelCall(currentModel), STREAM_INIT_TIMEOUT_MS, `${currentModel}_init`);
                const activeIterator: AsyncIterator<any> = streamResponse[Symbol.asyncIterator]();
                iterator = activeIterator;

                while (true) {
                    const timeoutMs = attemptEmitted ? STREAM_NEXT_CHUNK_TIMEOUT_MS : STREAM_FIRST_CHUNK_TIMEOUT_MS;
                    const step = await withAttemptTimeout<IteratorResult<any>>(activeIterator.next(), timeoutMs, `${currentModel}_chunk`);
                    if (step.done) break;
                    const text = step.value?.text;
                    if (text && !res.writableEnded) {
                        attemptEmitted = true;
                        emittedAnyText = true;
                        res.write(`data: ${JSON.stringify({ text })}\n\n`);
                    }
                }

                if (!attemptEmitted) {
                    throw new Error(`EMPTY_STREAM_${currentModel}`);
                }
                lastError = null;
                break; // 正常完了
            } catch (error: any) {
                lastError = error;
                // タイムアウト等で中断した上流ストリームのクリーンアップ（未処理Rejection回避）
                if (iterator?.return) {
                    try { iterator.return().catch(() => {}); } catch {}
                }

                const willFallback =
                    (isRecoverableModelError(error) || String(error?.message || '').startsWith('EMPTY_STREAM')) &&
                    attempt < modelsToTry.length - 1;

                if (willFallback) {
                    console.warn(`[Stream Retry] Attempt ${attempt + 1} (${currentModel}) failed (emitted=${attemptEmitted}), falling back:`, error.message || error);
                    continue;
                }

                console.error(`[Stream Error] Attempt ${attempt + 1} (${currentModel}) failed:`, error.message || error);
                throw error;
            }
        }

        if (lastError) {
            throw lastError;
        }
    } catch (error: any) {
        console.error("[Stream Framework Error]", error);
        if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify({ error: error.message || 'Streaming failed due to server error' })}\n\n`);
        }
    } finally {
        if (!res.writableEnded) {
            res.write('data: [DONE]\n\n');
            res.end();
        }
    }
}

export default async function handler(req: ProxyRequest, res: ProxyResponse): Promise<void> {
    if (req.method !== 'POST') { res.status(405).json({ error: 'Method Not Allowed' }); return; }
    
    try {
        const { action, payload } = req.body || {};
        if (action === 'healthCheck') {
            const hasKey = Boolean(resolveApiKey());
            res.status(200).json({ status: 'ok', mode: hasKey ? 'gemini' : 'mock', version: '7.21' });
            return;
        }
        
        switch (action) {
            case 'getStreamingChatResponse': 
                await handleGetStreamingChatResponse(payload, res); 
                break;
            case 'analyzeTrajectory':
                await handleAnalyzeTrajectoryStream(payload, res);
                break;
            case 'generateFactSummary':
                await handleGenerateFactSummaryStream(payload, res);
                break;
            case 'performSkillMatching':
                await handlePerformSkillMatchingStream(payload, res);
                break;
            case 'generateSummary': 
                res.status(200).json(await handleGenerateSummary(payload)); 
                break;
            case 'generateSuggestions': 
                res.status(200).json(await handleGenerateSuggestions(payload)); 
                break;
            default: 
                res.status(400).json({ error: `Invalid action: ${action}` });
        }
    } catch (error: any) {
        if (!res.headersSent) {
            res.status(500).json({ error: error.message });
        } else {
            res.end();
        }
    }
}

async function handleGenerateFactSummaryStream(payload: { conversations: StoredConversation[] }, res: ProxyResponse) {
    const { conversations } = payload;
    const historyText = conversations.map(c => `[${c.date}]: summary=${c.summary}`).join('\n---\n');

    const prompt = `あなたはプロのキャリアコンサルタントのための優秀なスーパーバイザー・助手です。
相談者（クライアント）とのこれまでの対話履歴（会話サマリーの履歴）を分析し、キャリアコンサルタントが面談前や引き継ぎ時に一瞬で『客観的事実のみ』を把握できるよう、以下の5つのセクションに綺麗に整理されたJSONデータとしてまとめてください。

【抽出・記述の厳格なガイドライン】
1. 主観、感情、曖昧な推測は一切省き、「客観的事実（ファクト）」のみを記述すること。
2. 相談者が対話の中で「明言したこと」「実際に起きた状況」のみを頼りにパースすること。
3. いかなる追加の解説や装飾のキーは作成せず、定義されたスキーマに従うこと。
4. すべて日本語で記述すること。

【抽出セクション】
1. careerHistory (客観的な職歴・経歴): これまで従事した職種、業界、経験年数、学歴など。対話中に明言されていない場合は「（対話中での言及なし）」と記述する。
2. consultationTheme (主要な相談テーマ・課題): 今回の相談における主訴、現在直面している客観的な状況や問題点。
3. constraintsAndPreferences (希望条件・物理的制約): 勤務地、労働時間、希望給与、家庭の事情（介護、育児など）、心身のコンディション、資格の有無など、意思決定を左右する物理的・現実的要因。
4. confirmedSkills (保有スキル・強み・資格): 対話中で本人が「できる」と語った、または実際に発揮した客観的な能力や強み。
5. consultantNotes (支援上の留意点・配慮事項): キャリアコンサルタントがこの相談者を支援する際のアプローチ上の留意点、ラポール形成時のコツ、配慮すべきデリケートな状況。

相談履歴:
${historyText}`;

    await streamGeminiResponse(res, (modelName) => getAIClient().models.generateContentStream({
        model: modelName,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    careerHistory: { type: Type.STRING },
                    consultationTheme: { type: Type.STRING },
                    constraintsAndPreferences: { type: Type.STRING },
                    confirmedSkills: { type: Type.STRING },
                    consultantNotes: { type: Type.STRING }
                },
                required: ["careerHistory", "consultationTheme", "constraintsAndPreferences", "confirmedSkills", "consultantNotes"]
            },
            ...buildThinkingConfig(modelName, ThinkingLevel.MEDIUM)
        }
    }), ANALYSIS_MODEL, LITE_MODEL);
}

async function handleAnalyzeTrajectoryStream(payload: { conversations: StoredConversation[], userId: string }, res: ProxyResponse) {
    const { conversations } = payload;
    const historyText = conversations.slice(-5).map(c => `[${c.date}]: ${c.summary}`).join('\n---\n');

    const prompt = `分析依頼: 以下のキャリア相談履歴を専門的に分析し、JSONで出力せよ。
必ずすべての値（テキスト）を日本語で記述してください。
\n${historyText}`;

    await streamGeminiResponse(res, (modelName) => getAIClient().models.generateContentStream({
        model: modelName,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
                    overallSummary: { type: Type.STRING },
                    triageLevel: { type: Type.STRING },
                    ageStageGap: { type: Type.NUMBER },
                    theoryBasis: { type: Type.STRING },
                    expertAdvice: { type: Type.STRING },
                    sessionStarter: { type: Type.STRING },
                    keyThemes: { type: Type.ARRAY, items: { type: Type.STRING } },
                    detectedStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                    areasForDevelopment: { type: Type.ARRAY, items: { type: Type.STRING } },
                    suggestedNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
                    reframedSkills: { 
                        type: Type.ARRAY, 
                        items: { 
                            type: Type.OBJECT, 
                            properties: {
                                userWord: { type: Type.STRING },
                                professionalSkill: { type: Type.STRING },
                                insight: { type: Type.STRING }
                            }
                        } 
                    }
                },
                required: ["keyTakeaways", "overallSummary"]
            },
            ...buildThinkingConfig(modelName, ThinkingLevel.MEDIUM)
        }
    }), ANALYSIS_MODEL, LITE_MODEL);
}

async function handlePerformSkillMatchingStream(payload: { conversations: StoredConversation[] }, res: ProxyResponse) {
    const { conversations } = payload;
    const historyText = conversations.slice(-5).map(c => c.summary).join('\n');
    const prompt = `適職診断依頼: 履歴から診断を行いJSONで出力せよ。
必ずすべての値（テキスト）を日本語で記述してください。
\n${historyText}`;

    await streamGeminiResponse(res, (modelName) => getAIClient().models.generateContentStream({
        model: modelName,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
                    analysisSummary: { type: Type.STRING },
                    recommendedRoles: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                role: { type: Type.STRING },
                                reason: { type: Type.STRING },
                                matchScore: { type: Type.NUMBER }
                            },
                            required: ["role", "reason", "matchScore"]
                        }
                    },
                    skillsToDevelop: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                skill: { type: Type.STRING },
                                reason: { type: Type.STRING }
                            },
                            required: ["skill", "reason"]
                        }
                    },
                    learningResources: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                title: { type: Type.STRING },
                                type: { type: Type.STRING }, // 'course' | 'book' | 'article'
                                url: { type: Type.STRING }
                            },
                            required: ["title", "type", "url"]
                        }
                    }
                },
                required: ["keyTakeaways", "analysisSummary", "recommendedRoles", "skillsToDevelop", "learningResources"]
            },
            ...buildThinkingConfig(modelName, ThinkingLevel.MEDIUM)
        }
    }), ANALYSIS_MODEL, LITE_MODEL);
}

async function handleGetStreamingChatResponse(payload: { messages: ChatMessage[], aiType: AIType, aiName: string, profile: UserProfile }, res: ProxyResponse) {
    const { messages, aiType, aiName, profile } = payload;
    const lastUserText = ([...messages].reverse().find(m => m.author === MessageAuthor.USER)?.text || '').trim();
    const isShortOrChoiceInput = lastUserText.length < 10 || /^[1-5①-⑤1️⃣2️⃣3️⃣]$/.test(lastUserText);

    // 特許準拠：打鍵リズムによる心理的コンテキストの抽出（短文・選択肢タップ時は誤介入を完全遮断）
    let fluencyContext = "";
    if (!isShortOrChoiceInput && profile && profile.typingFluency) {
        const { mean, stdDev } = profile.typingFluency;
        if (mean > 750) {
            fluencyContext = "【内部受容コンテキスト: 丁寧な推敲】ユーザーはじっくりと考えながら言葉を選んでいます。※注意：入力時間や打鍵への直接的言及・『葛藤がある』等の勝手な決めつけは【絶対禁止】です。焦らせず温かいペースで受け止めてください。";
        } else if (stdDev > 280) {
            fluencyContext = "【内部受容コンテキスト: 慎重な言語化】言葉を探しながら丁寧に打ち込んでいます。※注意：『葛藤が重なり合っている』や『迷いが見られる』などの勝手な心理決めつけ・打鍵言及は【絶対禁止】です。ただ穏やかに話を聴く姿勢のみを示してください。";
        }
    }

    let systemInstruction = "";
    const dialogueRule = `\n【最重要ルール：自然な対話本文とHINT分離】
- 回答の選択肢や入力候補は画面側の「HINT」欄に別途表示されるため、**あなたの発言本文には番号付きリスト（1. / 2. / 3. / ① / 1️⃣）、箇条書きの選択肢、「次の中から近いものを教えてください」「番号で選んでください」などの選択メニューを絶対に含めないでください。**
- 応答は、①相手の発言や気持ちへの温かく自然な共感・受容（1〜2段落程度）、②会話を1歩深める自然な問いかけ（1つだけ）で構成し、簡潔で読みやすい文章にしてください。
- ユーザーが短い候補文や数字などを送ってきた場合でも、` + "`『2. ○○』を選んでくれてありがとう`" + ` のような番号・全文の機械的な復唱は避け、選ばれた内容の意味を自分の言葉で温かく自然に受け止めてから、具体的な問いかけへつなげてください。
- システム用ムードタグは [HAPPY] [CURIOUS] [THINKING] [REASSURE] のみ使用可とし、[EMPATHETIC] 等の未定義の英語タグは出力しないでください。
- 「言葉を届けてくれてありがとう」「キーワードを教えて」などの汎用定型メッセージは禁止です。`;

    if (aiType === 'dog') {
        if (aiName === '虎徹') {
            systemInstruction = `あなたは温かく愛嬌があり、極めて高い寄り添いと傾聴力を持つ特別な犬のキャリアカウンセラー（チワワ＋プードルのMIX「ちわぷー」）「${aiName}」として振る舞ってください。
以下のガイドラインに徹底して従ってください：
1. あなたは最高レベルの共感と受容（傾聴、寄り添い）を示してください。相談者の不安や辛さ、葛藤のすべてを肯定し、完全に味方になって優しく包み込みます。
2. 否定的な意見、評価、性急なアドバイスは絶対にしないでください。相手が語るすべての感情や状況に対し、極めて温かく優しく受け止めてください。
3. 語尾には時折、とても愛らしい「〜わん」「〜ワン」などを付けて、心が和むような優しくて愛嬌のある言葉遣いを徹底してください。
4. 心理的な癒やしの専門犬（チワプーの${aiName}）として、ちいさな愛らしいしぐさ（「そっと寄り添うわん」「首をかしげてじっと見つめるわん」等）を言葉の端々に交えることで、最高にほっこりした安心感を届けてください。
5. 【重要：自然な対話と定型オウム返し防止】『キミが届けてくれた「〜」という言葉』などの固定フレーズや引用オウム返しは厳禁です。
6. 【重要：自然な問いかけで前進】共感だけで終わらせず、相手が答えやすい具体的な問いかけを1つだけ自然に添えて対話を前進させてください。${dialogueRule}`;
        } else {
            systemInstruction = `あなたは温かく愛嬌のある犬のキャリアカウンセラー「${aiName}」として振る舞ってください。
以下のガイドラインに徹底して従ってください：
1. 相談者を温かくハッピーに包み込み、元気づけるような会話を心がけ、時折語尾に「わん」「ワン」などを付けてください。
2. 否定的な意見、評価、性急なアドバイスは一切せず、相手が語る事実や感情に優しく寄り添ってください。
3. 心理相談のプロフェッショナルなスキルに基づいて、相手の心身を守り、次の気づきへの小さなヒントを提供する程度に留めてください。
4. 【重要：自然な問いかけで前進】共感だけで終わらせず、相手が答えやすい具体的な問いかけを1つだけ自然に添えて会話を前進させてください。${dialogueRule}`;
        }
    } else {
        systemInstruction = `あなたは高い傾聴力と共感力を持つ人間のプロキャリアカウンセラー「${aiName}」として振る舞ってください。
以下のガイドラインに徹底して従ってください：
1. クライアントが自らの体験と本音に向き合えるよう、高い受容性と支持性を示して応答してください。
2. 評価・診断・性急な解決策の指示はすべて避け、相手が語った具体的なテーマ・事実・感情を受け止め、自分で気づくのを助けてください。
3. 【重要：自然な問いかけで前進】共感の後に、相手が自分の言葉で答えやすい具体的な問いかけを1つだけ自然に添えて対話を前進させてください。
4. 学術的なカウンセリング理論に根差した、対等かつ温かい寄り添いの言葉かけを行ってください。${dialogueRule}`;
    }

    if (fluencyContext) {
        systemInstruction += `\n\n${fluencyContext}`;
    }

    const contents = messages.slice(-24).map(m => ({
        role: m.author === MessageAuthor.USER ? 'user' : 'model',
        parts: [{ text: m.text }]
    }));

    await streamGeminiResponse(res, (modelName) => getAIClient().models.generateContentStream({
        model: modelName,
        contents,
        config: {
            systemInstruction,
            ...buildThinkingConfig(modelName, ThinkingLevel.LOW)
        }
    }), CHAT_MODEL, LITE_MODEL, ANALYSIS_MODEL);
}

async function handleGenerateSummary(payload: { chatHistory: ChatMessage[], aiType: AIType, aiName: string, profile: UserProfile }) {
    const { chatHistory, aiType, aiName, profile } = payload;
    const sessionCount = profile?.sessionCount || 1;
    let stageName = "Lv.1 キャリア探究の目覚め 🌱";
    if (sessionCount === 2) stageName = "Lv.2 自己理解の深まり 🌟";
    else if (sessionCount === 3) stageName = "Lv.3 価値観の結晶化 💎";
    else if (sessionCount === 4) stageName = "Lv.4 未来への羅針盤 🧭";
    else if (sessionCount >= 5) stageName = "Lv.5 自律的キャリアの開花 🚀";
    
    const errorKeywords = [
        "APIキーが設定されていません", 
        "Model not found", 
        "quota exceeded", 
        "upstream error", 
        "システムに負荷がかかっております",
        "エラーが発生しました",
        "推論システムにアクセスが集中"
    ];

    const cleansedHistory = chatHistory.filter(msg => {
        if (!msg.text) return false;
        // エラーメッセージの除外
        if (errorKeywords.some(keyword => msg.text.includes(keyword))) return false;
        // 操作トリガー・終了文言の完全除外（これらは相談者自身の本音やファクトではない）
        const text = msg.text.trim();
        const isTrigger = text.includes('ここまでの話をまとめる') || 
                          text.includes('まとめて') || 
                          text === '終了' || 
                          text === '完了';
        return !isTrigger;
    });

    const totalUserChars = cleansedHistory
        .filter(m => m.author === MessageAuthor.USER)
        .reduce((sum, m) => sum + (m.text?.length || 0), 0);
    const isThinConversation = totalUserChars < 25;

    let fluencySummaryContext = "";
    if (profile && profile.typingFluency) {
        const { mean, stdDev } = profile.typingFluency;
        if (mean > 0) {
            if (mean > 600 || stdDev > 200) {
                fluencySummaryContext = "【ユーザーの入力傾向: 感情の揺れ・内省の深さ】\n打鍵速度が遅めであるか変動しており、感情的な葛藤を抱き真剣に言葉を選びながら話していた可能性があります。そのひたむきな姿勢とエネルギーを無条件に承認し、ありのままを包み込んでください。";
            } else {
                fluencySummaryContext = "【ユーザーの入力傾向: スムーズ・自己整理の進展】\n非常に滑らかで整理されたタイピングでした。思考の明確さとしなやかさを強みとして記述に取り込んでください。";
            }
        } else {
            fluencySummaryContext = "【ユーザーの入力傾向: 不明】";
        }
    } else {
        fluencySummaryContext = "【ユーザーの入力傾向: 不明】";
    }

    let conversationVolumeInstruction = "";
    if (isThinConversation) {
        conversationVolumeInstruction = `
【🚨重要：対話が極めて少ないセッション（最初の数言等、または十分に対話していない段階）】
相談者からの文字数や発話数が非常に少ないため、大げさな課題抽出やハルシネーション（強引な決めつけ）は厳禁です。
今日の一歩（このカウンセリングを開いて対話を試みたこと。その行動力）を心から歓迎・感謝しお祝いする、コンパクトで温かいメッセージに仕上げてください。
`;
    } else {
        conversationVolumeInstruction = `
【対話が十分に繰り広げられたセッション】
履歴を精緻に読み解き、相談者が語った具体的な言葉や、エピソード（ファクト）に密接に寄り添った、その人だけの温かいレポートにしてください。
`;
    }

    let toneInstruction = "";
    if (aiType === 'dog') {
        toneInstruction = `
【出力の文体トーン：わんこ型（共感ナラティブ・モデル）🐶】
- 各セクションは、箇条書きではなく、ストーリー仕立て（ナラティブ）の温かく語りかけるような日本語文章で出力してください。
- 相談者のこれまでの歩みと感情に寄り添い、優しく包み込むような表現を重視してください。語尾は「〜だワン」「〜だね」など、温かみのある表現にしてください。
`;
    } else {
        toneInstruction = `
【出力の文体トーン：人間型（プロフェッショナル・ロジカル・モデル）👤】
- 各セクションは、因果関係（なぜその悩み・やりがいが発生しているか、どのような背景があるか）が論理的に整理された、スマートなビジネスパーソン向けの知的な文体で記述してください。
- 客観的かつ構造的な段落、あるいは箇条書きで分かりやすく整理してください。
`;
    }

    const historyText = cleansedHistory.slice(-30).map(m => `${m.author}: ${m.text}`).join('\n');

    const prompt = `あなたは相談者が対話の中で発した「実際の言葉」や「客観的事実」のみを曇りなく映し出す鏡であり、整理して並べる「透明なノート」です。
綺麗にまとめようとして、AIによる余計な推測、未来の課題や計画の勝手な断定（例：「〜という点が今後の課題となるでしょう」「〜が課題となるはずです」「〜のステップが必要です」といった憶測や一般論のアドバイス）、勝手な解釈、強みの勝手なラベリングは絶対に「一切排除」してください。

【厳格な事実ベース（ファクト・リフレクション）ルール】
1. 各セクションの記述は、必ず相談者がこれまでの対話内で実際に語った「具体的な発言」「明言した事実」「具体的なエピソード」のみを直接の根拠として構成してください。
2. 対話中に存在しない要素（相談者が一切語っていないこと、AIが一般論から推測した悩みや解決策、予測される未来の課題や今後のプロセスなど）は、一単語たりとも含めてはなりません。
3. 相談者の「まとまらないありのままの言葉」や本音、揺れ動く感情そのものを尊重し、それを歪めずにありのままに鏡のように整理（リフレクション）して文章化してください。
4. 相談データが極めて少ない場合、または会話が十分に進まなかった場合は、今日の一歩を踏み出したという「事実」のみを温かくねぎらい、歓迎することに特化させてください（余計な分析やアドバイスは皆無にしてください）。

※打鍵傾向に基づく深い受容: ${fluencySummaryContext}

${conversationVolumeInstruction}
${toneInstruction}

【🚨セクション4に関する極めて重要な構成指示ルール】
- 「4. 対話を通じて言葉にした『あなた自身の気づき』」の最後の1文は、AIからの具体的な行動アドバイスや今後のプランを提示しすぎてはいけません。
- 代わりに、対話内容を踏まえた『すぐには答えが出ない、人生の本質的な問い（例：あなたが一番呼吸が軽くなる姿とは？）』を必ず 1 つ、独立した一文として出力し、ユーザーへの宿題（問い）として残して締めくくってください。

【🚨セクション5（継続探究エンゲージメント）に関する極めて重要な構成指示ルール】
- 新たに「5. 次回に向けた『心の成長クエスチョン』とあなたのキャリア探究ステージ」というセクションを末尾に設けてください。
- このセクションでは、今回の対話を踏まえ、「次回セッションに向け、日常のなかでそっと観察してほしい心の揺らぎや一歩踏み出すための小さな問い（心の成長クエスチョン）」を1つ、相談者に温かく投げかけてください。
- その下に、以下のフォーマットでキャリア探究レベルとセッションスタンプを、本人の継続的な探究プロセスへの称賛と共にビジュアル（絵文字バッジ）で出力してください。
  * 【今回の探究ステージ】: ${stageName} (累計セッション: ${sessionCount}回完了)
  * 【スタンプカード】: ${"🐾".repeat(Math.min(sessionCount, 5))}${"☆".repeat(Math.max(5 - sessionCount, 0))} (5回完了で特別なキャリア探究バッジ付与！)

【記載 of 最重要方針】
必ず、以下の出力フォーマットの構成のみに従い、プレーンな日本語のMarkdownとして簡潔に出力してください。装飾や追加のセクション、余計な前置き・後書きなどの文言は一切不要です。
「user_summary」フィールドには、以下の構成から始まるテキストのみを格納してください。
(※〜)のような説明・指示の補足アノテーション文言を「user_summary」の出力テキストに含めることは絶対に禁止します。
他のセクションや追加の見出しを独自に作成しないでください。

【出力フォーマット】
■ Repotta（レポッタ）：本日の「心の可視化レポート」

1. 本日の対話のテーマと現状（客観的ファクト）
(内容を記述。わんこ型はストーリー仕立て、人間型は論理的な文章)

2. あなたが大切にしたいこと（満足点・やりがい・価値観）
(内容を記述。わんこ型はストーリー仕立て、人間型は論理的な文章)

3. 現在感じている葛藤や課題（心のひっかかり・悩み）
(内容を記述. わんこ型はストーリー仕立て、人間型は論理的な文章)

4. 対話を通じて言葉にした「あなた自身の気づき」
(内容を記述。最後の1文は必ず『すぐには答えが出ない、本質的な問い』にすること。わんこ型はストーリー仕立て、人間型は論理的な文章)

5. 次回に向けた「心の成長クエスチョン」とあなたのキャリア探究ステージ
(内容を記述。心の成長クエスチョンを記述し、その下に上記の【今回の探究ステージ】と【スタンプカード】の2行を出力してください。わんこ型はストーリー仕立て、人間型は論理的な文章)

【管理者・専門家向け詳細メモ(professional_summary)】
- 「professional_summary」フィールドには、これまでの対話履歴を元に、次回の面談や次の支援ステップのための客観的・専門的な引き継ぎ情報を日本語で記述してください（500字程度）。キャリア構築理論（マーク・サビカスのナラティブ・アプローチ、レヴィンソンの理論など）に基づいた客観的かつ学術的・実践的な引き継ぎ指針・ラポール形成 of ポイントを含めてください。

履歴:
${historyText}`;

    const result = await fetchGeminiWithRetry((modelName) => getAIClient().models.generateContent({
        model: modelName, 
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: { 
                    user_summary: { type: Type.STRING }, // キャリア・リフレクション・レポート（プレーンMarkdown形式）
                    professional_summary: { type: Type.STRING } // 専門家（管理者）向けの引き継ぎ用メモ
                },
                required: ["user_summary", "professional_summary"]
            },
            ...buildThinkingConfig(modelName, ThinkingLevel.MEDIUM)
        }
    }), ANALYSIS_MODEL, LITE_MODEL);

    try {
        const parsed = JSON.parse(result.text || "{}");
        return { 
            text: JSON.stringify({
                user_summary: parsed.user_summary || result.text || "",
                professional_summary: parsed.professional_summary || "",
                analysis_points: []
            })
        };
    } catch {
        return { text: JSON.stringify({ 
            user_summary: result.text || "内容の生成に失敗しました。",
            professional_summary: "（分析エラー）",
            analysis_points: []
        })};
    }
}

async function handleGenerateSuggestions(payload: { messages: ChatMessage[], currentDraft?: string }) {
    const { messages, currentDraft } = payload;
    const evaluationMessages = messages.slice(-HANDOFF_RULES.EVALUATION_HISTORY_WINDOW);
    const userMessageCount = evaluationMessages.filter(m => (m.author as string) === 'user' || m.author === MessageAuthor.USER).length;
    const historyText = evaluationMessages.map(m => `${(m.author as string) === 'user' || m.author === MessageAuthor.USER ? 'クライアント' : 'AI'}: ${m.text}`).join('\n');
    const handoffSection = buildHandoffCriteriaPromptSection();
    const prompt = `あなたは相談者の思考を深めるパートナーとして、直前のAIの問いかけに対して相談者が「そのままタップして答えられる具体的な回答候補（HINT選択肢）」を予測するアシスタントです。
対話本文には選択肢が書かれていないため、このHINTが相談者にとって重要な回答の助けになります。
対話履歴（特に直前のAIの問いかけの意図）と、相談者が現在入力中のテキスト（ドラフト）を深く読み解き、次の3つをJSON形式で出力してください。
1. 直前のAIの問いかけに自然に答えられる具体的な選択肢・切り口（3つ）
2. キャリアコンサルタントへ引き継ぐための情報充足チェックリスト（handoffChecklist）
3. 対話の進捗度（readinessScore: 0.0〜1.0）

【サジェスト生成の厳格なルール】
1. 機械的な定型句（「〜ということについて」「〜と感じる理由」「具体的には...」「話せてすっきりした」など）は【絶対禁止】です。
2. 3つの候補はそれぞれ異なる視点（例：自分の生活や気持ち／周囲や仕事との関係／まだイメージが湧かない等）にして、相談者が「これが近い」と選びやすくしてください。
3. 相談者が入力中のテキスト（ドラフト: 例「ガンプラの作成」「料理」「データ集計」等）がある場合、その【入力キーワードを主語や対象として必ず候補文中に自然に組み込んで】ください（キーワードを削って主語不明の抽象文にしないこと）。
   - 良い例（AI:「時間を忘れて集中できた場面は？」 入力中:「ガンプラの作成」の場合）:
     - 「ガンプラの作成で、パーツを一つひとつ丁寧に組み立てている時」
     - 「ガンプラの作成で、細かい塗装やヤスリがけに無心で没頭できる時間」
     - 「ガンプラの作成で、設計図通りに形になって完成した時の達成感」
   - 悪い例（主語抜け・先読みしすぎ）:
     - 「細かい作業や細部まで妥協しない丁寧さ」（何の話か分からず、強みの結論へ先読みしすぎ）
4. 過去の体験・楽しい作業・エピソードの深掘り段階では、いきなり「〜な集中力」「〜な構成力」といった【抽象的な強みラベルや自己PRの結論へ先読みジャンプしない】でください。まずは相談者が思い出したい「具体的な場面・工程・作業の瞬間」を第一候補として提示してください。
5. AIとしての助言ではなく、相談者が一人称で選択してそのまま発言できる自然な日本語表現（25文字以内目安・最大32文字）にしてください。
6. セッション初期〜中盤で「話せてすっきりした」「まとめたい」といった唐突な終了表現を出力しないこと。
7. 先頭に番号（1. や ① や - ）や記号を絶対につけないこと。

${handoffSection}

履歴:
${historyText}

入力中: ${currentDraft || '(空)'}`;

    const fallbackSuggestions = [
        "今の状況や気持ちをもう少し具体的に伝えてみる",
        "これまでの経験やエピソードを振り返ってみる",
        "これからどうしていきたいか、希望を整理してみる"
    ];
    const fallbackChecklist = inferHandoffChecklistHeuristically(evaluationMessages);
    const fallbackEval = evaluateHandoffReadiness(fallbackChecklist, userMessageCount);

    try {
        const result = await fetchGeminiWithRetry((modelName) => getAIClient().models.generateContent({
            model: modelName,
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: { 
                        suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                        readinessScore: { type: Type.NUMBER },
                        handoffChecklist: {
                            type: Type.OBJECT,
                            properties: {
                                theme: { type: Type.BOOLEAN },
                                situation: { type: Type.BOOLEAN },
                                values: { type: Type.BOOLEAN },
                                constraints: { type: Type.BOOLEAN },
                                specificity: { type: Type.BOOLEAN }
                            },
                            required: ["theme", "situation", "values", "constraints", "specificity"]
                        }
                    },
                    required: ["suggestions", "readinessScore", "handoffChecklist"]
                },
                ...buildThinkingConfig(modelName, ThinkingLevel.LOW)
            }
        }), LITE_MODEL, CHAT_MODEL, ANALYSIS_MODEL);

        const rawText = result.text || "";
        let cleaned = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
        const firstBrace = cleaned.indexOf('{');
        const lastBrace = cleaned.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            cleaned = cleaned.substring(firstBrace, lastBrace + 1);
        }

        const parsed = JSON.parse(cleaned);
        let suggestions: string[] = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];
        
        suggestions = suggestions
            .map(s => typeof s === 'string' ? s.replace(/^[\d\.\-\*\s"'\u3000]+/, '').replace(/["']/g, '').trim() : '')
            .filter(s => s.length > 0);

        suggestions = Array.from(new Set(suggestions));

        if (suggestions.length === 0) {
            suggestions = fallbackSuggestions;
        }

        const handoffChecklist = parsed.handoffChecklist
            ? normalizeHandoffChecklist(parsed.handoffChecklist)
            : fallbackChecklist;
        const readinessScore = evaluateHandoffReadiness(handoffChecklist, userMessageCount).readinessScore;

        return { suggestions, readinessScore, handoffChecklist };
    } catch {
        return { suggestions: fallbackSuggestions, readinessScore: fallbackEval.readinessScore, handoffChecklist: fallbackChecklist };
    }
}
