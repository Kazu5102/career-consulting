
// components/SecuritySettingsModal.tsx - v6.50 - 2026-07-03 - 管理者パスワードのローカルストレージ優先＆初期・デフォルトへのリセット復旧ロジックの実装（案2）
import React, { useState, useEffect } from 'react';
import { setPassword, resetToDefaultPassword } from '../services/authService';
import LockIcon from './icons/LockIcon';
import CheckIcon from './icons/CheckIcon';
import ClipboardIcon from './icons/ClipboardIcon';

interface SecuritySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SecuritySettingsModal: React.FC<SecuritySettingsModalProps> = ({ isOpen, onClose }) => {
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  
  // 初期状態をfalseに固定
  const [isSurveyEnabled, setIsSurveyEnabled] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('survey_enabled_v1');
    if (saved !== null) {
      setIsSurveyEnabled(saved === 'true');
    } else {
      // 初回訪問時は明示的にfalseを保存し、表示を抑制する
      localStorage.setItem('survey_enabled_v1', 'false');
      setIsSurveyEnabled(false);
    }
  }, [isOpen]);

  const toggleSurvey = () => {
    const newValue = !isSurveyEnabled;
    setIsSurveyEnabled(newValue);
    localStorage.setItem('survey_enabled_v1', String(newValue));
  };

  if (!isOpen) return null;

  const handleReset = (e: React.MouseEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!currentPwd) {
      setError('パスワードを初期状態に戻すには、現在のパスワードの入力が必要です。');
      return;
    }

    const confirmReset = window.confirm('管理者パスワードを初期設定（デフォルト）にリセットしますか？\nリセット後は「1qazxcv」などの初期パスワードでログイン可能になります。');
    if (!confirmReset) return;

    const result = resetToDefaultPassword(currentPwd);
    if (result.success) {
      setSuccess(true);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setTimeout(() => {
          setSuccess(false);
      }, 3000);
    } else {
      setError(result.message);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    if (!currentPwd) {
      setError('現在のパスワードを入力してください。');
      return;
    }

    if (!newPwd) {
      setError('新しいパスワードを入力してください。');
      return;
    }

    if (newPwd !== confirmPwd) {
      setError('新しいパスワードが一致しません。');
      return;
    }

    const result = setPassword(newPwd, currentPwd);
    if (result.success) {
      setSuccess(true);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setTimeout(() => {
          setSuccess(false);
      }, 3000);
    } else {
      setError(result.message);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 z-[300] flex justify-center items-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
        <header className="p-8 border-b border-slate-100 flex justify-between items-center bg-white">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-50 rounded-xl text-rose-600">
                <LockIcon className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-black text-slate-800 tracking-tight">System & Security</h2>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-slate-600 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </header>

        <div className="p-8 space-y-8">
          <section className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
            <div className="flex items-center gap-2 text-[10px] font-black text-sky-600 uppercase tracking-widest mb-4">
               <ClipboardIcon className="w-3.5 h-3.5" /> Governance Setting
            </div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800">アンケート表示設定</h3>
                <p className="text-[10px] text-slate-500 mt-1">要約生成中のアンケート介入を制御します</p>
              </div>
              <button 
                onClick={toggleSurvey}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${isSurveyEnabled ? 'bg-sky-600' : 'bg-slate-300'}`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isSurveyEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
            <div className="mt-4 p-3 bg-white/50 rounded-xl border border-white">
              <p className="text-[10px] font-bold text-slate-400">Status: {isSurveyEnabled ? 'ENABLED (アンケートを表示します)' : 'DISABLED (要約へ直通します)'}</p>
            </div>
          </section>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-[10px] font-black text-rose-600 uppercase tracking-widest mb-2">
               <LockIcon className="w-3.5 h-3.5" /> Identity Management
            </div>
            
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">現在のパスワード</label>
                <input
                  type="password"
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  placeholder="現在のパスワードを入力"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">新しいパスワード</label>
                <input
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  placeholder="新しいパスワード（4文字以上）"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all text-slate-800"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">新しいパスワードの確認</label>
                <input
                  type="password"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  placeholder="もう一度入力してください"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all text-slate-800"
                />
              </div>

              {error && (
                <div className="p-3.5 bg-rose-50 text-rose-600 rounded-2xl border border-rose-100 text-xs font-bold leading-relaxed">
                  {error}
                </div>
              )}

              {success && (
                <div className="p-3.5 bg-emerald-50 text-emerald-700 rounded-2xl border border-emerald-100 text-xs font-bold flex items-center gap-2">
                  <CheckIcon className="w-4 h-4 shrink-0" />
                  <span>パスワードが正常に更新されました。</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 mt-4">
                <button
                  type="button"
                  onClick={handleReset}
                  className="py-3 px-4 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-600 font-bold rounded-2xl text-xs transition-colors border border-slate-200"
                >
                  初期設定にリセット
                </button>
                <button
                  type="submit"
                  className="py-3 px-4 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold rounded-2xl text-xs transition-colors shadow-sm shadow-rose-600/10"
                >
                  パスワードを変更
                </button>
              </div>
            </div>
          </form>
        </div>
        
        <footer className="p-6 bg-slate-50 border-t border-slate-100 text-center">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                Protocol 3.0 Identity & Governance
            </p>
        </footer>
      </div>
    </div>
  );
};

export default SecuritySettingsModal;
