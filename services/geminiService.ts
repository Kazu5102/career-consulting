
// services/geminiService.ts - v7.21 - 2026-12-22 - 3段階モデル縮退・途中切断救済・モック品質改善
import { ChatMessage, StoredConversation, AnalysisData, AIType, TrajectoryAnalysisData, HiddenPotentialData, SkillMatchingResult, GroundingMetadata, UserProfile, FactSummaryData, SuggestionsResponse } from '../types';
import { evaluateHandoffReadiness, inferHandoffChecklistHeuristically, normalizeHandoffChecklist } from '../config/handoffCriteria.ts';
import * as directMockService from './mockGeminiService';

const PROXY_API_ENDPOINT = '/api/gemini-proxy';
const STREAM_CHUNK_TIMEOUT_MS = 20000;

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

const readChunkWithTimeout = async (reader: ReadableStreamDefaultReader<Uint8Array>, timeoutMs: number = STREAM_CHUNK_TIMEOUT_MS): Promise<ReadableStreamReadResult<Uint8Array>> => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const readPromise = reader.read();
    // タイムアウト後の遅延rejectによる未処理Promise Rejectionを防止
    readPromise.catch(() => {});
    try {
        return await Promise.race([
            readPromise,
            new Promise<ReadableStreamReadResult<Uint8Array>>((_, reject) => {
                timer = setTimeout(() => {
                    try { reader.cancel(); } catch {}
                    reject(new Error(`STREAM_IDLE_TIMEOUT_${timeoutMs}ms`));
                }, timeoutMs);
            })
        ]);
    } finally {
        if (timer) clearTimeout(timer);
    }
};

async function fetchFromProxy(action: string, payload: any, isStreaming: boolean = false, timeout: number = 20000, maxRetries: number = 2, externalSignal?: AbortSignal): Promise<any> {
    let attempt = 0;
    while (attempt < maxRetries) {
        attempt++;
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const onExternalAbort = () => {
            controller.abort();
        };
        if (externalSignal) {
            if (externalSignal.aborted) {
                controller.abort();
            } else {
                externalSignal.addEventListener('abort', onExternalAbort, { once: true });
            }
        }

        try {
            const response = await fetch(PROXY_API_ENDPOINT, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, payload }),
                signal: controller.signal,
            });
        
            clearTimeout(timeoutId);
            if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);

            if (!response.ok) {
                if (response.status === 429 || response.status >= 500) {
                    throw new Error(`RETRY_TARGET_${response.status}`);
                }
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `Server error: ${response.status}`);
            }
            
            if (isStreaming) return response;
            return await response.json();
        } catch (error: any) {
            clearTimeout(timeoutId);
            if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
            
            // 外部からの明示的キャンセル時はリトライせず即時中断
            if (externalSignal?.aborted) {
                throw error;
            }

            const isRetryTarget = error.message && error.message.includes('RETRY_TARGET_');
            const isAbort = error instanceof DOMException && error.name === 'AbortError';

            if (attempt < maxRetries && (isRetryTarget || isAbort)) {
                await delay(1200 * attempt);
                continue;
            }
            throw error;
        }
    }
}

// Helper to fetch stream and accumulate text until done
async function fetchStreamAndAccumulateJSON(action: string, payload: any): Promise<any> {
    const response = await fetchFromProxy(action, payload, true, 50000, 1);
    
    if (!response.body) throw new Error("No response body");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';
    let buffer = '';

    const processBlocks = (blocks: string[]): boolean => {
        for (const block of blocks) {
            const trimmed = block.trim();
            if (!trimmed) continue;
            for (const subLine of trimmed.split(/\r?\n/)) {
                const line = subLine.trim();
                if (!line.startsWith('data: ')) continue;
                const dataStr = line.slice(6).trim();
                if (dataStr === '[DONE]') return true;

                try {
                    const data = JSON.parse(dataStr);
                    if (data.error) throw new Error(data.error);
                    if (data.text) fullText += data.text;
                } catch (parseError: any) {
                    if (parseError.message && (parseError.message.includes('RETRY_TARGET') || !parseError.message.includes('JSON'))) {
                        throw parseError;
                    }
                }
            }
        }
        return false;
    };

    while (true) {
        const { done, value } = await readChunkWithTimeout(reader, 35000);
        if (done) {
            buffer += decoder.decode();
            if (buffer.trim()) {
                processBlocks(buffer.split(/\r?\n\r?\n/));
            }
            break;
        }
        
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() || '';
        if (processBlocks(blocks)) break;
    }
    
    try {
        // Extract JSON using broad match if needed
        const jsonContent = fullText.includes('{') ? fullText.substring(fullText.indexOf('{'), fullText.lastIndexOf('}') + 1) : fullText;
        return JSON.parse(jsonContent);
    } catch (e) {
        console.error("Accumulated text was not valid JSON:", fullText);
        throw new Error("AI応答の解析に失敗しました。");
    }
}

export const getStreamingChatResponse = async (messages: ChatMessage[], aiType: AIType, aiName: string, profile?: UserProfile): Promise<ReadableStream<StreamUpdate> | null> => {
    try {
        // サーバー側3段階モデル縮退完了を許容する40秒・1試行（無期限待機を防止しつつ安定受信）
        const response = await fetchFromProxy('getStreamingChatResponse', { messages, aiType, aiName, profile }, true, 40000, 1);
        const rawStream = response.body;
        if (!rawStream) return null;

        const reader = rawStream.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const enqueueBlocks = (blocks: string[], controller: ReadableStreamDefaultController<StreamUpdate>): boolean => {
            for (const block of blocks) {
                const trimmed = block.trim();
                if (!trimmed) continue;
                for (const subLine of trimmed.split(/\r?\n/)) {
                    const line = subLine.trim();
                    if (!line.startsWith('data: ')) continue;

                    const jsonStr = line.slice(6).trim();
                    if (jsonStr === '[DONE]') {
                        controller.close();
                        return true;
                    }

                    try {
                        const parsed = JSON.parse(jsonStr);
                        if (parsed.status === 'reset') {
                            // サーバー側で途中切断→別モデル再送に切り替わったため本文バッファをクリア
                            controller.enqueue({ reset: true });
                            continue;
                        }
                        if (parsed.status === 'quota_fallback' && !parsed.text) {
                            // サーバー側のモデル自動縮退時は本文へノイズを混入せずサイレント継続
                            continue;
                        }
                        if (parsed.text) {
                            controller.enqueue({ text: parsed.text });
                        } else if (parsed.error) {
                            controller.enqueue({ error: { message: parsed.error } });
                        }
                    } catch { /* ignore partials */ }
                }
            }
            return false;
        };

        return new ReadableStream({
            async pull(controller) {
                try {
                    const { done, value } = await readChunkWithTimeout(reader, STREAM_CHUNK_TIMEOUT_MS);
                    if (done) {
                        buffer += decoder.decode();
                        if (buffer.trim()) {
                            const closed = enqueueBlocks(buffer.split(/\r?\n\r?\n/), controller);
                            if (closed) return;
                        }
                        controller.close();
                        return;
                    }

                    buffer += decoder.decode(value, { stream: true });
                    const blocks = buffer.split(/\r?\n\r?\n/);
                    buffer = blocks.pop() || '';
                    enqueueBlocks(blocks, controller);
                } catch (e: any) {
                    controller.error(e);
                }
            },
            cancel() {
                reader.cancel();
            }
        });
    } catch (error: any) {
        return new ReadableStream({
            start(controller) {
                controller.enqueue({ error: { message: error.message } });
                controller.close();
            }
        });
    }
};

export const checkServerStatus = async (): Promise<{status: string; mode?: string}> => {
    try {
        const response = await fetch(PROXY_API_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'healthCheck', payload: {} }),
        });
        if (!response.ok) return { status: 'error' };
        return await response.json();
    } catch (error) { return { status: 'error' }; }
};

export interface StreamUpdate {
    text?: string;
    reset?: boolean;
    error?: { message: string; code?: string; };
}

export const generateSummary = async (chatHistory: ChatMessage[], aiType: AIType, aiName: string, profile?: UserProfile): Promise<string> => {
    const data = await fetchFromProxy('generateSummary', { chatHistory, aiType, aiName, profile }, false, 45000, 1);
    return data.text || "";
};

export const analyzeTrajectory = async (conversations: StoredConversation[], userId: string): Promise<TrajectoryAnalysisData> => {
    try {
        return await fetchStreamAndAccumulateJSON('analyzeTrajectory', { conversations, userId });
    } catch (e) {
        return await directMockService.analyzeTrajectory(conversations, userId);
    }
};

export const performSkillMatching = async (conversations: StoredConversation[]): Promise<SkillMatchingResult> => {
    try {
        return await fetchStreamAndAccumulateJSON('performSkillMatching', { conversations });
    } catch (e) {
        return await directMockService.performSkillMatching(conversations);
    }
};

export const reviseSummary = async (originalSummary: string, correctionRequest: string): Promise<string> => {
    try {
        const data = await fetchFromProxy('reviseSummary', { originalSummary, correctionRequest });
        return data.text || "";
    } catch (e) {
        return "";
    }
};

export const analyzeConversations = async (summaries: StoredConversation[]): Promise<AnalysisData> => {
    try {
        return await fetchStreamAndAccumulateJSON('analyzeConversations', { summaries });
    } catch (e) {
        return await directMockService.analyzeConversations(summaries);
    }
};

export const findHiddenPotential = async (conversations: StoredConversation[], userId: string): Promise<HiddenPotentialData> => {
    try {
        return await fetchStreamAndAccumulateJSON('findHiddenPotential', { conversations, userId });
    } catch (e) {
        return await directMockService.findHiddenPotential(conversations, userId);
    }
};

export const generateSummaryFromText = async (textToAnalyze: string): Promise<string> => {
    try {
        const data = await fetchFromProxy('generateSummaryFromText', { textToAnalyze });
        return data.text || "";
    } catch (e) {
        return "";
    }
};

export const generateSuggestions = async (messages: ChatMessage[], currentDraft?: string, signal?: AbortSignal): Promise<SuggestionsResponse> => {
    try {
        const res = await fetchFromProxy('generateSuggestions', { messages, currentDraft }, false, 16000, 2, signal);
        if (res && Array.isArray(res.suggestions) && res.suggestions.length > 0) {
            const handoffChecklist = res.handoffChecklist
                ? normalizeHandoffChecklist(res.handoffChecklist)
                : inferHandoffChecklistHeuristically(messages);
            const userMsgCount = messages.filter(m => m.author === 'user').length;
            const evalResult = evaluateHandoffReadiness(handoffChecklist, userMsgCount);
            return {
                suggestions: res.suggestions,
                readinessScore: evalResult.readinessScore,
                handoffChecklist
            };
        }
        console.warn('[generateSuggestions] Empty proxy result; falling back to mock suggestions.');
        return await directMockService.generateSuggestions(messages, currentDraft, signal);
    } catch (e: any) {
        if (signal?.aborted || (e instanceof DOMException && e.name === 'AbortError')) {
            throw e; // キャンセル時は呼び出し元で認知させる
        }
        console.warn('[generateSuggestions] Proxy failed; falling back to mock suggestions:', e?.message || e);
        return await directMockService.generateSuggestions(messages, currentDraft, signal);
    }
};

export const generateFactSummary = async (conversations: StoredConversation[]): Promise<FactSummaryData> => {
    try {
        return await fetchStreamAndAccumulateJSON('generateFactSummary', { conversations });
    } catch (e) {
        return await directMockService.generateFactSummary(conversations);
    }
};
