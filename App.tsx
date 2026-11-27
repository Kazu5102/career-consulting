
// App.tsx - v7.11 - 2026-11-26 - 案C: 相談わんこ「レオ」5表情高画質フルフレーム再切り出し・円枠いっぱい配置最適化
import React, { useState, useEffect, useCallback, useRef } from 'react';
import UserView from './views/UserView';
import AdminView from './views/AdminView';
import PasswordModal from './components/PasswordModal';
import LegalConsentModal from './components/LegalConsentModal';
import { checkPassword } from './services/authService';
import { checkServerStatus, useMockService } from './services/index';
import UserSelectionView from './views/UserSelectionView';
import { APP_VERSION, STORAGE_KEYS } from './constants';

type AppMode = 'user' | 'admin';
type ServerStatus = 'checking' | 'ok' | 'error';

const App: React.FC = () => {
    const [mode, setMode] = useState<AppMode>('user');
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
    const [isLegalModalOpen, setIsLegalModalOpen] = useState(false);
    const [serverStatus, setServerStatus] = useState<ServerStatus>('checking');
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);
    const [isFallbackMode, setIsFallbackMode] = useState(false);

    // 管理者モード隠し起動用タップカウンター
    const clickCountRef = useRef(0);
    const clickTimerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        const verifyServer = async () => {
            try { 
                await checkServerStatus(); 
                setServerStatus('ok'); 
            } catch (error) { 
                console.error("Server connection failed, falling back to mock mode.", error);
                useMockService(); // Fallback to mock service
                setIsFallbackMode(true);
                setServerStatus('ok'); // Allow app to proceed
            }
        };
        verifyServer();

        // Protocol 3.0: Strict version-based consent check
        const hasConsented = localStorage.getItem(STORAGE_KEYS.CONSENT);
        if (!hasConsented) {
            setIsLegalModalOpen(true);
        }
    }, []);

    const handleLegalConfirm = useCallback(() => {
        localStorage.setItem(STORAGE_KEYS.CONSENT, 'true');
        setIsLegalModalOpen(false);
    }, []);

    const handleUserSelect = (userId: string) => setCurrentUserId(userId);
    const handleSwitchUser = () => setCurrentUserId(null);

    const handlePasswordSubmit = (password: string): boolean => {
        if (checkPassword(password)) { 
            setMode('admin'); 
            setIsPasswordModalOpen(false); 
            return true; 
        }
        return false;
    };

    const handleExitAdmin = () => {
        setMode('user');
        setCurrentUserId(null);
    };

    const renderMainContent = () => {
        if (serverStatus === 'checking') {
            return (
                <div className="flex flex-col items-center gap-3">
                    <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="font-black text-slate-800 uppercase tracking-widest text-[10px]">Initializing Architecture...</p>
                </div>
            );
        }

        if (mode === 'admin') {
            return <AdminView />;
        }

        if (!currentUserId) {
            return <UserSelectionView onUserSelect={handleUserSelect} />;
        }

        return <UserView userId={currentUserId} onSwitchUser={handleSwitchUser} />;
    };

    const handleVersionBadgeClick = () => {
        clickCountRef.current += 1;
        if (clickTimerRef.current) clearTimeout(clickTimerRef.current);

        if (clickCountRef.current >= 3) {
            clickCountRef.current = 0;
            if (mode === 'user') {
                setIsPasswordModalOpen(true);
            }
        } else {
            clickTimerRef.current = setTimeout(() => {
                clickCountRef.current = 0;
                showProtocolDetail();
            }, 500);
        }
    };

    const showProtocolDetail = () => {
        const baseMsg = `【Secure AI Architecture v${APP_VERSION}】\n\n1. 特許等に基づく独自のAI連携プロトコル\n2. 入力ゆらぎ（打鍵間隔）による内省状態の自動推定\n3. 揮発性メモリ管理によるゼロトラスト・データ設計\n4. AES-GCM暗号化（自己完結型HTML）による専門家連携\n5. キャリアコンサルティングの専門的倫理基準・ガイドライン準拠`;
        const extraMsg = isFallbackMode ? "\n\n⚠️ Debug Mode: AI応答はシミュレーションが優先されます。" : "";
        alert(baseMsg + extraMsg);
    };

    return (
        <div className="flex flex-col min-h-[100dvh] font-sans bg-slate-100 relative overflow-x-hidden">
            <header className={`text-white p-2 shadow-lg z-10 sticky top-0 border-b border-white/10 transition-colors duration-500 ${mode === 'admin' ? 'bg-rose-950' : isFallbackMode ? 'bg-slate-800' : 'bg-slate-900'}`}>
                <div className="max-w-7xl mx-auto px-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="flex flex-col">
                            <div className="flex items-center gap-2">
                                <button 
                                    onClick={handleVersionBadgeClick}
                                    title="アーキテクチャ詳細（3回連続タップで管理者ログイン）"
                                    className={`${isFallbackMode ? 'bg-amber-500 hover:bg-amber-400' : 'bg-sky-500 hover:bg-sky-400'} text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-sm transition-colors flex items-center gap-1 normal-case`}
                                >
                                    <span>{isFallbackMode ? 'Demo Mode' : 'Secured Arch 3.0'}</span>
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                </button>
                                <span 
                                    onClick={handleVersionBadgeClick}
                                    className="text-[10px] font-sans font-bold text-slate-400 tracking-wider cursor-pointer select-none"
                                >
                                    Ver {APP_VERSION}
                                </span>
                            </div>
                        </div>
                    </div>

                    {mode === 'admin' && (
                        <div className="flex items-center gap-4">
                            <span className="hidden sm:inline font-bold text-xs text-rose-300">管理者モード（専門家画面）</span>
                            <button 
                                onClick={handleExitAdmin} 
                                className="px-4 py-1.5 rounded-full text-xs transition-all font-bold tracking-wide shadow-lg bg-rose-600 hover:bg-rose-700 text-white normal-case"
                            >
                                相談画面へ戻る (Exit Admin)
                            </button>
                        </div>
                    )}
                </div>
            </header>
            
            <main className="flex-1 flex flex-col items-center justify-center overflow-auto p-4">
              {renderMainContent()}
            </main>

            <PasswordModal isOpen={isPasswordModalOpen} onClose={() => setIsPasswordModalOpen(false)} onSubmit={handlePasswordSubmit} />
            <LegalConsentModal isOpen={isLegalModalOpen} onConfirm={handleLegalConfirm} />
        </div>
    );
}

export default App;
