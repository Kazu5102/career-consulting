
// components/ImportSecurePackageModal.tsx - v6.70 - 2026-07-04 - インポート完了時の相談者自動選択・点滅ハイライト、IMPORTEDバッジ、および完了トースト用成功コールバック(案B)の追加
import React, { useState, useRef } from 'react';
import DatabaseIcon from './icons/DatabaseIcon';
import LockIcon from './icons/LockIcon';
import ImportIcon from './icons/ImportIcon';
import { decryptData } from '../utils/cryptoUtils';
import * as userService from '../services/userService';
import * as conversationService from '../services/conversationService';

interface ImportSecurePackageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataRefresh: () => void;
  onImportSuccess?: (userId: string, nickname: string) => void;
}

const ImportSecurePackageModal: React.FC<ImportSecurePackageModalProps> = ({ isOpen, onClose, onDataRefresh, onImportSuccess }) => {
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
        setFileContent(event.target?.result as string);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!fileContent || !password) return;
    setIsProcessing(true);
    setErrorMsg('');

    try {
        // 案A: 多重パースエンジンによるHTMLパッケージからの暗号化データの抽出
        let encryptedData = '';

        // 1. DOMParserによる高精度なDOM属性・テキストコンテンツの解析 (HTML要素のIDベース)
        try {
            const parser = new DOMParser();
            const doc = parser.parseFromString(fileContent, 'text/html');
            const payloadEl = doc.getElementById('encrypted-backup-payload') || 
                              doc.getElementById('encrypted-payload') ||
                              doc.querySelector('[id*="payload"]');
            if (payloadEl && payloadEl.textContent) {
                encryptedData = payloadEl.textContent.trim();
            }
        } catch (domErr) {
            console.warn("DOMParser option failed, trying regex fallback...", domErr);
        }

        // 2. 正規表現によるコード・テキストレベルでの強力な代替マッチング (表記・改行の揺れを全許容)
        if (!encryptedData) {
            const regexPatterns = [
                /const\s+encryptedData\s*=\s*["'`]([^"'`]+)["'`]/,
                /var\s+encryptedData\s*=\s*["'`]([^"'`]+)["'`]/,
                /let\s+encryptedData\s*=\s*["'`]([^"'`]+)["'`]/,
                /id="encrypted-backup-payload"[^>]*>([^<]+)</,
                /id="encrypted-payload"[^>]*>([^<]+)</,
                /"encryptedData"\s*:\s*["']([^"']+)["']/
            ];

            for (const pattern of regexPatterns) {
                const match = fileContent.match(pattern);
                if (match && match[1]) {
                    encryptedData = match[1].trim();
                    break;
                }
            }
        }

        if (!encryptedData) {
            throw new Error("無効なファイル形式です。セルフコンテインドHTML内に暗号化データが見つかりませんでした。");
        }

        // データの復号
        const decryptedStr = await decryptData(encryptedData, password);
        const data = JSON.parse(decryptedStr);

        if (!data || typeof data !== 'object') {
            throw new Error("無効なデータ形式です。");
        }

        // 3. データ構造の揺れを柔軟にマッピングする統合アダプターの適用
        let meta = data.meta || {};
        let summary = data.summary;
        let chatHistory = data.chatHistory || data.chat_history || data.messages;

        // もし他サイト/エクスポートファイルがHTML閲覧用のバックアップ形式だった場合の対応
        if (data.data && Array.isArray(data.data) && data.data.length > 0) {
            const session = data.data[0];
            meta = {
                userId: data.userInfo?.id || session.userId || 'imported-user',
                nickname: data.userInfo?.nickname || '復元ユーザー',
                aiAgent: session.aiName || 'AIアドバイザー',
                generatedAt: session.updatedAt || session.date || new Date().toISOString()
            };
            summary = session.summary;
            chatHistory = session.messages;
        } else if (!meta.userId && data.userId) {
            // 平坦な古いデータ構造の救済
            meta = {
                userId: data.userId,
                nickname: data.nickname || data.userId,
                aiAgent: data.aiAgent || 'Repotta.LIFE',
                generatedAt: data.generatedAt || new Date().toISOString()
            };
        }

        if (!meta || typeof meta !== 'object' || !meta.userId) {
            throw new Error("必要なメタデータ（ユーザーID等）が見つかりません。");
        }

        // チャット履歴のクレンジング
        let cleanedChatHistory: any[] = [];
        if (Array.isArray(chatHistory)) {
            cleanedChatHistory = chatHistory.filter(m => m && typeof m === 'object').map((m: any) => ({
                id: m.id || Math.random().toString(36).substr(2, 9),
                author: typeof m.author === 'string' ? m.author : (m.sender === 'user' ? 'user' : 'ai'),
                text: typeof m.text === 'string' ? m.text : (m.content != null ? String(m.content) : (m.text != null ? String(m.text) : '')),
                timestamp: typeof m.timestamp === 'string' ? m.timestamp : (m.date || new Date().toISOString())
            }));
        }

        // サマリーのクレンジング
        let cleanedSummary = '';
        if (summary != null) {
            cleanedSummary = typeof summary === 'string' ? summary : JSON.stringify(summary);
        }

        // 1. ユーザーの存在確認とニックネーム復元
        const currentUsers = await userService.getUsers();
        const existingUser = currentUsers.find(u => u.id === meta.userId);
        const userNickname = meta.nickname || meta.userId;
        if (!existingUser) {
            await userService.saveUsers([...currentUsers, { id: meta.userId, nickname: userNickname, pin: '0000' }]);
        } else if (existingUser.nickname === meta.userId && meta.nickname) {
            const updatedUsers = currentUsers.map(u => u.id === meta.userId ? { ...u, nickname: meta.nickname } : u);
            await userService.saveUsers(updatedUsers);
        }

        // 2. 対話セッションの保存
        const conversation = {
            id: Date.now(), // 衝突回避のため新しいタイムスタンプで保存
            userId: meta.userId,
            aiName: meta.aiAgent || 'Repotta.LIFE',
            aiType: 'human' as any,
            aiAvatar: '',
            messages: cleanedChatHistory,
            summary: cleanedSummary,
            date: meta.generatedAt || new Date().toISOString(),
            status: 'completed' as const
        };

        await conversationService.saveConversation(conversation);
        onDataRefresh();
        if (onImportSuccess) {
            onImportSuccess(meta.userId, userNickname);
        }
        onClose();
    } catch (err: any) {
        setErrorMsg("インポートまたは復号に失敗しました。パスワードが間違っているか、ファイル形式が不適合です。");
        console.error(err);
    } finally {
        setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-[300] flex justify-center items-center p-4 backdrop-blur-md" onClick={onClose}>
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
        <header className="p-6 border-b border-slate-100 flex justify-between items-center bg-white">
            <div className="flex items-center gap-3 text-slate-800">
                <LockIcon className="w-6 h-6 text-amber-500" />
                <h2 className="text-xl font-bold tracking-tight text-slate-800">セキュアパッケージ読込</h2>
            </div>
            <button onClick={onClose} className="text-slate-300 hover:text-slate-600 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
            </button>
        </header>

        <div className="p-8 space-y-6">
          <div className="text-center space-y-2">
            <p className="text-sm font-bold text-slate-600">暗号化されたHTML対話データをインポートします。</p>
            <p className="text-[10px] text-slate-400 font-medium">※ユーザー本人から共有されたパスワードが必要です。</p>
          </div>

          <div className="space-y-4">
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={`p-6 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center gap-3 cursor-pointer transition-all ${fileName ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 hover:border-sky-400 bg-slate-50'}`}
              >
                  {fileName ? (
                      <div className="text-center">
                          <p className="text-xs font-black text-emerald-600 uppercase">Selected</p>
                          <p className="text-sm font-bold text-slate-800 truncate max-w-[200px]">{fileName}</p>
                      </div>
                  ) : (
                      <>
                        <ImportIcon className="w-8 h-8 text-slate-300" />
                        <span className="text-xs font-bold text-slate-500">HTMLファイルをアップロード</span>
                      </>
                  )}
                  <input type="file" ref={fileInputRef} onChange={handleFileChange} accept=".html" className="hidden" />
              </div>

              {fileContent && (
                  <div className="space-y-3 animate-in fade-in duration-500">
                      <label className="block text-xs font-black text-slate-400 uppercase tracking-widest pl-1">パスワード</label>
                      <input 
                        type="password" 
                        placeholder="復号パスワードを入力..." 
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full p-4 bg-slate-100 rounded-2xl border border-slate-200 focus:outline-none focus:ring-4 focus:ring-sky-500/20 text-center font-bold"
                      />
                      {errorMsg && <p className="text-xs text-rose-500 font-bold text-center">{errorMsg}</p>}
                  </div>
              )}
          </div>

          <button 
            disabled={!fileContent || !password || isProcessing}
            onClick={handleImport}
            className="w-full py-4 bg-slate-900 text-white font-black rounded-2xl shadow-lg hover:bg-black disabled:bg-slate-300 transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            {isProcessing ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <DatabaseIcon className="w-5 h-5" />}
            {isProcessing ? '復号中...' : 'データを統合する'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImportSecurePackageModal;
