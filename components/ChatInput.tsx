
// components/ChatInput.tsx - v7.11 - 2026-11-26 - 案C: 相談わんこ「レオ」5表情高画質フルフレーム再切り出し・円枠いっぱい配置最適化
import React, { useState, useEffect, useRef } from 'react';
import { AIType } from '../types';
import SendIcon from './icons/SendIcon';
import MicrophoneIcon from './icons/MicrophoneIcon';
import SaveIcon from './icons/SaveIcon';
import EditIcon from './icons/EditIcon';

interface ChatInputProps {
  onSubmit: (text: string) => void;
  isLoading: boolean;
  isEditing: boolean;
  initialText: string; 
  clearSignal?: number; // 確実にクリアするための信号
  onCancelEdit: () => void;
  aiName?: string;
  aiType?: AIType;
  onStateChange?: (state: { 
    isFocused: boolean; 
    isTyping: boolean; 
    isSilent: boolean; 
    isDeepSilent: boolean; 
    currentDraft: string;
    fluency?: { mean: number; stdDev: number };
  }) => void;
}

const MAX_TEXTAREA_HEIGHT = 128;
const SILENCE_TIMEOUT = 500; // 通常入力領域（ローカル辞書検索・即応判定）
const TYPING_DECAY_TIMEOUT = 550; // アクティブ打鍵判定の解除待ち
const DEEP_SILENCE_TIMEOUT_DEFAULT = 2000; // 動的学習の初期値（v7.04 案A: 3.0s -> 2.0s へ最適化）
const KEYSTROKE_DEDUPE_MS = 30; // keydown/composition/change の同一打鍵重複記録を除外
const MAX_KEYSTROKE_HISTORY = 24;

const IGNORED_KEYS = new Set([
  'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Escape', 'Tab',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown',
  'KanjiMode', 'Hiragana', 'Katakana', 'Eisu', 'NonConvert', 'Convert', 'Hankaku', 'Zenkaku'
]);

const ChatInput: React.FC<ChatInputProps> = ({ onSubmit, isLoading, isEditing, initialText, clearSignal = 0, onCancelEdit, aiName, aiType, onStateChange }) => {
  const [text, setText] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isSilent, setIsSilent] = useState(false);
  const [isDeepSilent, setIsDeepSilent] = useState(false);
  const [isActiveTyping, setIsActiveTyping] = useState(false); 
  const [isListening, setIsListening] = useState(false);
  const [micError, setMicError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deepSilenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recognitionRef = useRef<any>(null);
  const keystrokesRef = useRef<number[]>([]); // 打鍵時間の記録用
  const isComposingRef = useRef<boolean>(false);
  const onStateChangeRef = useRef(onStateChange);

  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  }, [onStateChange]);

  // 打鍵タイムスタンプの記録（IME変換中のkeydown・compositionupdate・onChangeを統合しつつ重複を排除）
  const recordKeystroke = () => {
    const now = Date.now();
    const strokes = keystrokesRef.current;
    const last = strokes.length > 0 ? strokes[strokes.length - 1] : 0;
    if (last && now - last < KEYSTROKE_DEDUPE_MS) {
      return;
    }
    strokes.push(now);
    if (strokes.length > MAX_KEYSTROKE_HISTORY) {
      strokes.shift();
    }
  };

  const bumpTypingActivity = () => {
    setIsSilent(false);
    setIsDeepSilent(false);
    setIsActiveTyping(true);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      setIsActiveTyping(false);
    }, TYPING_DECAY_TIMEOUT);
  };

  // 打鍵間隔の平均μと標準偏差σに基づく推敲待機時間の動的計算
  const calculateDynamicTimeout = (): number => {
    const strokes = keystrokesRef.current;
    if (strokes.length < 3) return DEEP_SILENCE_TIMEOUT_DEFAULT;

    const intervals: number[] = [];
    for (let i = 1; i < strokes.length; i++) {
       const diff = strokes[i] - strokes[i-1];
       // 1.8秒以上の極端な停止は「推敲」とみなし通常タイピング速度から除外
       if (diff >= KEYSTROKE_DEDUPE_MS && diff < 1800) intervals.push(diff);
    }

    if (intervals.length < 2) return DEEP_SILENCE_TIMEOUT_DEFAULT;

    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const variance = intervals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / intervals.length;
    const stdDev = Math.sqrt(variance);

    // 推敲係数β: 平均 + (標準偏差 * 3)。下限1.5秒・上限2.8秒へ最適化（v7.04 案A）
    const dynamicTimeout = mean + (stdDev * 3);
    return Math.min(Math.max(dynamicTimeout, 1500), 2800);
  };

  // clearSignalが更新されたら問答無用でテキストと打鍵履歴をクリア
  useEffect(() => {
    setText('');
    setIsActiveTyping(false);
    setIsSilent(false);
    setIsDeepSilent(false);
    keystrokesRef.current = [];
  }, [clearSignal]);

  // 編集開始時などの同期
  useEffect(() => {
    if (initialText) {
      setText(initialText);
    }
  }, [initialText]);
  
  // 静止判定ロジックの改善（領域分離アルゴリズム）
  useEffect(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (deepSilenceTimerRef.current) clearTimeout(deepSilenceTimerRef.current);
    
    // 静止判定の対象外
    if (!isFocused || isLoading || isEditing || isListening || isActiveTyping) {
      setIsSilent(false);
      setIsDeepSilent(false);
      return;
    }

    // 第一領域：通常入力領域判定（0.6秒）
    silenceTimerRef.current = setTimeout(() => {
      setIsSilent(true);
    }, SILENCE_TIMEOUT);

    // 第二領域：内省深堀介入領域判定（動的待機時間）
    const dynamicTimeout = calculateDynamicTimeout();
    deepSilenceTimerRef.current = setTimeout(() => {
      setIsDeepSilent(true);
    }, dynamicTimeout);

    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (deepSilenceTimerRef.current) clearTimeout(deepSilenceTimerRef.current);
    };
  }, [isFocused, text, isLoading, isEditing, isListening, isActiveTyping]);

  // 打鍵間隔の統計データを取得
  const getFluencyStats = () => {
    const strokes = keystrokesRef.current;
    if (strokes.length < 3) return undefined;

    const intervals: number[] = [];
    for (let i = 1; i < strokes.length; i++) {
       const diff = strokes[i] - strokes[i-1];
       if (diff >= KEYSTROKE_DEDUPE_MS && diff < 1800) intervals.push(diff);
    }

    if (intervals.length < 2) return undefined;

    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const variance = intervals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / intervals.length;
    const stdDev = Math.sqrt(variance);

    return { mean, stdDev };
  };

  // 状態の外部通知（onStateChangeRef経由で不要な再発火を防止）
  useEffect(() => {
    onStateChangeRef.current?.({
      isFocused,
      isTyping: isActiveTyping || isListening, 
      isSilent,
      isDeepSilent,
      currentDraft: text,
      fluency: getFluencyStats()
    });
  }, [isFocused, isActiveTyping, isListening, isSilent, isDeepSilent, text]);

  useEffect(() => {
    if (textareaRef.current) {
      const textarea = textareaRef.current;
      textarea.style.height = 'auto';
      const scrollHeight = textarea.scrollHeight;
      textarea.style.height = `${Math.min(scrollHeight, MAX_TEXTAREA_HEIGHT)}px`;
      textarea.style.overflowY = scrollHeight > MAX_TEXTAREA_HEIGHT ? 'auto' : 'hidden';
    }
  }, [text]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setText(val);
    recordKeystroke();
    bumpTypingActivity();
  };

  const handleCompositionStart = () => {
    isComposingRef.current = true;
  };

  const handleCompositionUpdate = () => {
    recordKeystroke();
    bumpTypingActivity();
  };

  const handleCompositionEnd = () => {
    isComposingRef.current = false;
  };

  const handleMicClick = () => {
    setMicError('');

    if (isListening) {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognitionAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognitionAPI) {
      try {
          if (recognitionRef.current) {
              try { recognitionRef.current.abort(); } catch (e) {}
          }
          const recognition = new SpeechRecognitionAPI();
          recognition.continuous = false;
          recognition.interimResults = false;
          recognition.lang = 'ja-JP';
          
          recognition.onresult = (event: any) => {
            let finalTranscript = '';
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                }
            }
            if (finalTranscript) {
               setText(prev => (prev ? prev + ' ' : '') + finalTranscript);
            }
          };
          
          recognition.onerror = (event: any) => {
            if (event.error === 'no-speech') {
                setMicError('');
            } else if (event.error === 'not-allowed') {
                setMicError('マイクが許可されていません。設定を確認してください。');
            } else if (event.error === 'network') {
                setMicError('ネットワークエラーで音声認識が停止しました。');
            } else {
                setMicError(`音声認識エラーが発生しました (${event.error})`);
            }
            setIsListening(false);
          };
          
          recognition.onend = () => setIsListening(false);
          
          recognitionRef.current = recognition;
          recognition.start();
          setIsListening(true);
      } catch (err: any) {
          if (err.name === 'NotAllowedError') {
             setMicError('マイクへのアクセスがブロックされています。');
          } else {
             setMicError('マイクを起動できませんでした。リロードしてお試しください。');
          }
          setIsListening(false);
      }
    } else {
      setMicError('お使いのブラウザは音声入力に対応していません。別のブラウザをお試しください。');
    }
  };

  const handleTextSubmit = () => {
    const trimmedText = text.trim();
    if (!trimmedText || isLoading) return;
    onSubmit(trimmedText);
    // 内部でも念の為クリア（次ターンの打鍵解析へ前ターンの履歴を持ち越さない）
    setText('');
    setIsActiveTyping(false);
    setIsSilent(false);
    setIsDeepSilent(false);
    keystrokesRef.current = [];
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (isComposingRef.current || (e.nativeEvent as any)?.isComposing) {
        recordKeystroke();
        bumpTypingActivity();
        return;
      }
      e.preventDefault();
      handleTextSubmit();
      return;
    }

    // 日本語IME変換中（Process等）を含む実打鍵を計測（キーリピート・装飾キーのみ除外）
    if (!e.repeat && !IGNORED_KEYS.has(e.key)) {
      recordKeystroke();
      bumpTypingActivity();
    }
  };

  const getLoadingPlaceholder = () => {
    if (aiType === 'dog') {
      const dogLabel = aiName || 'わんこ';
      return `${dogLabel}がお返事を考えているワン...`;
    }
    const humanLabel = aiName || 'パートナー';
    return `${humanLabel}が書き込み中です...`;
  };

  return (
    <div className="p-4">
       {isEditing && (
        <div className="text-sm text-slate-600 mb-2 px-2 flex justify-between items-center animate-pulse">
          <span className="font-semibold flex items-center gap-2"><EditIcon /> メッセージを編集中...</span>
          <button type="button" onClick={onCancelEdit} className="font-semibold px-2 py-1 rounded-md text-sky-600 hover:bg-sky-100 transition-colors">
            キャンセル
          </button>
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); handleTextSubmit(); }} className="flex items-end gap-3">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleTextChange}
          onCompositionStart={handleCompositionStart}
          onCompositionUpdate={handleCompositionUpdate}
          onCompositionEnd={handleCompositionEnd}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            setIsSilent(false);
          }}
          onKeyDown={handleKeyDown}
          placeholder={isLoading ? getLoadingPlaceholder() : isListening ? "お話しください..." : isEditing ? "メッセージを編集..." : "メッセージを入力してください..."}
          disabled={isLoading || isListening}
          className="flex-1 w-full px-4 py-3 bg-slate-100 rounded-2xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition duration-200 resize-none"
          rows={1}
        />
        <button
          type="button"
          onClick={handleMicClick}
          disabled={isLoading || isEditing}
          className={`flex-shrink-0 w-12 h-12 rounded-full text-white flex items-center justify-center transition-colors duration-200 ${
            isListening ? 'bg-red-500 hover:bg-red-600 animate-pulse' : 'bg-sky-600 hover:bg-sky-700'
          } disabled:bg-slate-400 disabled:cursor-not-allowed`}
        >
          <MicrophoneIcon />
        </button>
        <button
          type="submit"
          disabled={isLoading || !text.trim()}
          className="flex-shrink-0 w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center transition-colors duration-200 hover:bg-emerald-600 disabled:bg-slate-400 disabled:cursor-not-allowed"
        >
          {isEditing ? <SaveIcon /> : <SendIcon />}
        </button>
      </form>
      {micError && <p className="text-xs text-red-500 mt-1.5 px-4">{micError}</p>}
    </div>
  );
};

export default ChatInput;
