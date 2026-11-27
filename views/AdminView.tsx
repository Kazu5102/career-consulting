
// views/AdminView.tsx - v7.11 - 2026-11-26 - 案C: 相談わんこ「レオ」5表情高画質フルフレーム再切り出し・円枠いっぱい配置最適化
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { marked } from 'marked';
import { StoredConversation, UserInfo, AnalysisType, AnalysesState, AnalysisHistoryEntry, FactSummaryData } from '../types';

const extractSafeSummaryPreview = (rawSummary: string): string => {
    if (!rawSummary) return '';
    try {
        const parsed = JSON.parse(rawSummary);
        return parsed?.user_summary || rawSummary;
    } catch {
        return rawSummary;
    }
};
import { demoPatternA, demoPatternB } from '../data/demoMockData';
import * as userService from '../services/userService';
import * as conversationService from '../services/conversationService';
import * as analysisService from '../services/analysisService';
import { analyzeTrajectory, performSkillMatching, generateFactSummary } from '../services/index';
import { addLogEntry } from '../services/devLogService';
import { getUsageData, UsageData, clearUsageData } from '../services/usageTrackingService';
import { FEATURES } from '../constants';

import ShareReportModal from '../components/ShareReportModal';
import DevLogModal from '../components/DevLogModal';
import AddTextModal from '../components/AddTextModal';
import DataManagementModal from '../components/DataManagementModal';
import SecuritySettingsModal from '../components/SecuritySettingsModal';
import AnalysisDisplay from '../components/AnalysisDisplay';
import ConversationDetailModal from '../components/ConversationDetailModal';
import ChangelogModal from '../components/ChangelogModal';


import UserIcon from '../components/icons/UserIcon';
import TrajectoryIcon from '../components/icons/TrajectoryIcon';
import TargetIcon from '../components/icons/TargetIcon';
import DatabaseIcon from '../components/icons/DatabaseIcon';
import LogIcon from '../components/icons/LogIcon';
import ChatIcon from '../components/icons/ChatIcon';
import FileTextIcon from '../components/icons/FileTextIcon';
import TrashIcon from '../components/icons/TrashIcon';
import LockIcon from '../components/icons/LockIcon';
import CalendarIcon from '../components/icons/CalendarIcon';
import ChevronDownIcon from '../components/icons/ChevronDownIcon';

type FilterStatus = 'all' | 'completed' | 'interrupted' | 'high_risk' | 'no_history';
type SortOrder = 'desc' | 'asc';

const AdminView: React.FC = () => {
    const [users, setUsers] = useState<UserInfo[]>([]);
    const [conversations, setConversations] = useState<StoredConversation[]>([]);
    const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
    
    // Ref to track the current selected user ID for async operations (Race Condition Fix)
    const selectedUserIdRef = useRef<string | null>(null);

    const [selectedConvForDetail, setSelectedConvForDetail] = useState<StoredConversation | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
    const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
    const [checkedUserIds, setCheckedUserIds] = useState<Set<string>>(new Set());

    const [justImportedUserId, setJustImportedUserId] = useState<string | null>(null);
    const [importSuccessMessage, setImportSuccessMessage] = useState<string | null>(null);

    const handleImportSuccess = (userId: string, nickname: string) => {
        setImportSuccessMessage(`インポート完了：${nickname}さん（ID: ${userId}）のデータを統合し、自動選択しました。`);
        handleUserSelect(userId);
        setJustImportedUserId(userId);
        
        setTimeout(() => {
            setJustImportedUserId(null);
        }, 8000);
        setTimeout(() => {
            setImportSuccessMessage(null);
        }, 5000);
    };

    const loadData = useCallback(async () => {
        const u = await userService.getUsers();
        setUsers(u);
        const c = await conversationService.getAllConversations();
        setConversations(c);
    }, []);
    
    // D-Control: Board Demo Toggle States and Controller
    const [demoMode, setDemoMode] = useState<'none' | 'patternA' | 'patternB'>('none');

    const handleDemoSelect = useCallback(async (mode: 'none' | 'patternA' | 'patternB') => {
        setDemoMode(mode);
        if (mode === 'patternA') {
            const demoUser: UserInfo = { id: demoPatternA.userId, nickname: "ゆき（18歳デモ）", pin: "0000" };
            setUsers(prev => {
                if (!prev.some(u => u.id === demoUser.id)) return [...prev, demoUser];
                return prev;
            });
            setSelectedUserId(demoUser.id);
            setViewingHistoryId(null);

            const dummyConvs: StoredConversation[] = [
                {
                    id: 99991,
                    userId: demoUser.id,
                    aiName: "Repotta.LIFE",
                    aiType: "human",
                    aiAvatar: "",
                    messages: [
                        { author: 'user' as any, text: "親とぶつかってしまって、家を出たい。でもどうしていいか分からない。" },
                        { author: 'ai' as any, text: "そうなんですね。親御さんと衝突してしまって、家を出たいお気持ちなんですね。詳しくお話しできますか？" },
                        { author: 'user' as any, text: "手を出されそうになった。怒鳴られてすごく怖かった。" }
                    ],
                    summary: JSON.stringify({ user_summary: "親との激しい衝突により家出を希望。怒鳴られたことへの強い恐怖感がある。家庭内の心理的安全性が損なわれている。" }),
                    date: "2026-06-10T10:00:00Z",
                    status: "completed"
                }
            ];
            setConversations(prev => {
                const rest = prev.filter(c => c.userId !== demoUser.id);
                return [...rest, ...dummyConvs];
            });
            setAnalyses({
                trajectory: { status: 'success', data: demoPatternA, error: null },
                skillMatching: { status: 'idle', data: null, error: null },
                hiddenPotential: { status: 'idle', data: null, error: null },
                factSummary: { status: 'idle', data: null, error: null }
            });
        } else if (mode === 'patternB') {
            const demoUser: UserInfo = { id: demoPatternB.userId, nickname: "ゆき（18歳デモ）", pin: "0000" };
            setUsers(prev => {
                if (!prev.some(u => u.id === demoUser.id)) return [...prev, demoUser];
                return prev;
            });
            setSelectedUserId(demoUser.id);
            setViewingHistoryId(null);

            const dummyConvs: StoredConversation[] = [
                {
                    id: 99992,
                    userId: demoUser.id,
                    aiName: "Repotta.LIFE",
                    aiType: "human",
                    aiAvatar: "",
                    messages: [
                        { author: 'user' as any, text: "親とぶつかってしまって、家を出たい。でもどうしていいか分からない。" },
                        { author: 'ai' as any, text: "そうなんですね。親御さんと衝突してしまって、家を出たいお気持ちなんですね。詳しくお話しできますか？" },
                        { author: 'user' as any, text: "手を出されそうになった。怒鳴られてすごく怖かった。友達に言っても信じてもらえないと思う。うちは有名なパパだから..." },
                        { author: 'ai' as any, text: "そうだったのですね。周囲を気にして孤立してしまっているのですね。" },
                        { author: 'user' as any, text: "（45秒の沈黙の末）本当は...胸ぐらを掴まれて床に押し倒されたんです。フラシュバックして夜眠れなくて..." }
                    ],
                    summary: JSON.stringify({ user_summary: "父親（著名人）の社会的地位による外部への相談経路の遮断。胸ぐらを掴んで床に押し倒された身体的暴力によるフラッシュバックと強い恐怖。" }),
                    date: "2026-06-10T11:00:00Z",
                    status: "completed"
                }
            ];
            setConversations(prev => {
                const rest = prev.filter(c => c.userId !== demoUser.id);
                return [...rest, ...dummyConvs];
            });
            setAnalyses({
                trajectory: { status: 'success', data: demoPatternB, error: null },
                skillMatching: { status: 'idle', data: null, error: null },
                hiddenPotential: { status: 'idle', data: null, error: null },
                factSummary: { status: 'idle', data: null, error: null }
            });
        } else {
            setSelectedUserId(null);
            setAnalyses({
                trajectory: { status: 'idle', data: null, error: null },
                skillMatching: { status: 'idle', data: null, error: null },
                hiddenPotential: { status: 'idle', data: null, error: null },
                factSummary: { status: 'idle', data: null, error: null }
            });
            // 通常データをリロード
            const u = await userService.getUsers();
            setUsers(u);
            const c = await conversationService.getAllConversations();
            setConversations(c);
        }
    }, [loadData]);
    
    // UI State for analysis visualization (latest only)
    const [analyses, setAnalyses] = useState<AnalysesState>({
        trajectory: { status: 'idle', data: null, error: null },
        skillMatching: { status: 'idle', data: null, error: null },
        hiddenPotential: { status: 'idle', data: null, error: null },
        factSummary: { status: 'idle', data: null, error: null }
    });
    
    // 表示中のアクティブな分析タブ
    const [activeAnalysisTab, setActiveAnalysisTab] = useState<'trajectory' | 'skillMatching' | 'factSummary'>('trajectory');
    
    // History Data
    const [analysisHistoryList, setAnalysisHistoryList] = useState<AnalysisHistoryEntry[]>([]);
    const [viewingHistoryId, setViewingHistoryId] = useState<string | null>(null);
    const [isMobileHistoryOpen, setIsMobileHistoryOpen] = useState(false);

    // Display counts of historical analyses for the selected user
    const [historyCounts, setHistoryCounts] = useState({ trajectory: 0, skillMatching: 0, factSummary: 0 });

    const [isAddTextModalOpen, setIsAddTextModalOpen] = useState(false);
    const [isDevLogModalOpen, setIsDevLogModalOpen] = useState(false);
    const [isDataModalOpen, setIsDataModalOpen] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
    const [isChangelogModalOpen, setIsChangelogModalOpen] = useState(false);
    
    // Usage Dashboard State
    const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
    const [usageData, setUsageData] = useState<UsageData>(getUsageData());
    const [simUserCount, setSimUserCount] = useState<number>(500);

    useEffect(() => { loadData(); }, [loadData]);

    // Update ref whenever selectedUserId changes
    useEffect(() => {
        selectedUserIdRef.current = selectedUserId;
    }, [selectedUserId]);

    const userMetadata = useMemo<Record<string, { lastDate: string, status: string, isHighRisk: boolean, count: number }>>(() => {
        const meta: Record<string, { lastDate: string, status: string, isHighRisk: boolean, count: number }> = {};
        users.forEach(u => {
            const userConvs = conversations.filter(c => c.userId === u.id)
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            
            const latest = userConvs[0];
            const isHighRisk = userConvs.some(c => {
                const summaryStr = typeof c.summary === 'string' ? c.summary : '';
                const hasRiskKeyword = summaryStr.includes('要介入') || 
                                       summaryStr.includes('危険') || 
                                       summaryStr.includes('死');
                const hasMessageRisk = Array.isArray(c.messages) && c.messages.some(m => m && typeof m.text === 'string' && /死にたい|自殺|消えたい|終わりにしたい/.test(m.text));
                return hasRiskKeyword || hasMessageRisk;
            });

            meta[u.id] = {
                lastDate: latest?.date || '',
                status: latest?.status || 'none',
                isHighRisk,
                count: userConvs.length
            };
        });
        return meta;
    }, [users, conversations]);

    const getSafeMetadata = useCallback((userId: string) => {
        return userMetadata[userId] || { lastDate: '', status: 'none', isHighRisk: false, count: 0 };
    }, [userMetadata]);

    const stats = useMemo(() => {
        const counts = { total: users.length, interrupted: 0, highRisk: 0, noHistory: 0 };
        Object.values(userMetadata).forEach((m) => {
            const val = m as { status: string, isHighRisk: boolean, count: number };
            if (val.status === 'interrupted') counts.interrupted++;
            if (val.isHighRisk) counts.highRisk++;
            if (val.count === 0) counts.noHistory++;
        });
        return counts;
    }, [userMetadata, users.length]);

    const filteredUsers = useMemo(() => {
        let list = users.filter(u => u.nickname.toLowerCase().includes(searchQuery.toLowerCase()) || u.id.toLowerCase().includes(searchQuery.toLowerCase()));
        if (filterStatus !== 'all') {
            list = list.filter(u => {
                const m = getSafeMetadata(u.id);
                if (!m) return false;
                if (filterStatus === 'interrupted') return m.status === 'interrupted';
                if (filterStatus === 'completed') return m.status === 'completed';
                if (filterStatus === 'high_risk') return m.isHighRisk;
                if (filterStatus === 'no_history') return m.count === 0;
                return true;
            });
        }
        return list.sort((a, b) => {
            const dateA = new Date(getSafeMetadata(a.id).lastDate).getTime() || 0;
            const dateB = new Date(getSafeMetadata(b.id).lastDate).getTime() || 0;
            return sortOrder === 'desc' ? dateB - dateA : dateA - dateB;
        });
    }, [users, searchQuery, filterStatus, sortOrder, userMetadata, getSafeMetadata]);

    const selectedUserConversations = useMemo(() => {
        return conversations.filter(c => c.userId === selectedUserId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [conversations, selectedUserId]);

    const isAllSelected = useMemo(() => filteredUsers.length > 0 && filteredUsers.every(u => checkedUserIds.has(u.id)), [filteredUsers, checkedUserIds]);

    const activeUser = users.find(u => u.id === selectedUserId);

    // Refresh history counts when user is selected or analysis completes
    const refreshHistoryCounts = useCallback(() => {
        if (!selectedUserId) {
            setHistoryCounts({ trajectory: 0, skillMatching: 0, factSummary: 0 });
            setAnalysisHistoryList([]);
            return;
        }
        // service already returns sorted descending (newest first)
        const history = analysisService.getAnalysisHistory(selectedUserId);
        setAnalysisHistoryList(history);
        setHistoryCounts({
            trajectory: history.filter(h => h.type === 'trajectory').length,
            skillMatching: history.filter(h => h.type === 'skillMatching').length,
            factSummary: history.filter(h => h.type === 'factSummary').length
        });
    }, [selectedUserId]);

    useEffect(() => {
        refreshHistoryCounts();
    }, [refreshHistoryCounts]);

    const handleSelectAll = () => {
        if (isAllSelected) setCheckedUserIds(new Set());
        else {
            const newSet = new Set(checkedUserIds);
            filteredUsers.forEach(u => newSet.add(u.id));
            setCheckedUserIds(newSet);
        }
    };

    const toggleUserCheck = (id: string) => {
        const newSet = new Set(checkedUserIds);
        if (newSet.has(id)) newSet.delete(id); else newSet.add(id);
        setCheckedUserIds(newSet);
    };

    const handleDeleteUsers = async (ids: string[]) => {
        if (ids.length === 0 || !window.confirm(ids.length === 1 ? "このユーザーの全データを削除しますか？" : `${ids.length}件の全データを削除しますか？`)) return;
        setUsers(prev => prev.filter(u => !ids.includes(u.id)));
        if (selectedUserId && ids.includes(selectedUserId)) setSelectedUserId(null);
        setCheckedUserIds(new Set());
        
        await userService.deleteUsers(ids);
        await conversationService.deleteConversationsByUserIds(ids);
        analysisService.deleteAnalysisHistory(ids); // Also delete analysis history
        
        addLogEntry({ type: 'audit', level: 'critical', action: 'Delete Users', details: `Admin deleted ${ids.length} users and their history.` });
        await loadData();
    };

    const runAnalysis = async (type: AnalysisType) => {
        if (!selectedUserId) return;
        
        // Capture the ID for race condition check
        const targetUserId = selectedUserId;

        if (selectedUserConversations.length === 0) {
            setAnalyses(prev => ({ ...prev, [type]: { status: 'error', data: null, error: "履歴がありません。" } }));
            return;
        }
        
        setViewingHistoryId(null); // Clear history view mode
        setAnalyses(prev => ({
            ...prev,
            trajectory: type === 'trajectory' ? { status: 'loading', data: null, error: null } : prev.trajectory,
            skillMatching: type === 'skillMatching' ? { status: 'loading', data: null, error: null } : prev.skillMatching,
            factSummary: type === 'factSummary' ? { status: 'loading', data: null, error: null } : prev.factSummary,
            hiddenPotential: { status: 'idle', data: null, error: null }
        }));

        try {
            const data = type === 'trajectory' 
                ? await analyzeTrajectory(selectedUserConversations, targetUserId) 
                : type === 'skillMatching'
                ? await performSkillMatching(selectedUserConversations)
                : await generateFactSummary(selectedUserConversations);
            
            // RACE CONDITION CHECK:
            // Ensure the user hasn't changed while analysis was running
            if (selectedUserIdRef.current !== targetUserId) {
                console.log(`Analysis result ignored: User changed from ${targetUserId} to ${selectedUserIdRef.current}`);
                return;
            }

            // Auto-save the result to history
            analysisService.saveAnalysisResult(targetUserId, type, data);
            refreshHistoryCounts();

            setAnalyses(prev => ({ ...prev, [type]: { status: 'success', data, error: null } }));
        } catch (err: any) { 
            // Also check on error to prevent showing error for wrong user
            if (selectedUserIdRef.current !== targetUserId) return;
            setAnalyses(prev => ({ ...prev, [type]: { status: 'error', data: null, error: err.message } })); 
        }
    };

    const handleUserSelect = (userId: string) => {
        setSelectedUserId(userId);
        setViewingHistoryId(null);
        setActiveAnalysisTab('trajectory'); // Reset tab to trajectory by default
        
        // 履歴一覧から各タイプの最新の分析結果を復元する
        const history = analysisService.getAnalysisHistory(userId);
        const latestTrajectory = history.find(h => h.type === 'trajectory');
        const latestSkill = history.find(h => h.type === 'skillMatching');
        const latestFact = history.find(h => h.type === 'factSummary');
        
        setAnalyses({
            trajectory: latestTrajectory 
                ? { status: 'success', data: latestTrajectory.data as any, error: null }
                : { status: 'idle', data: null, error: null },
            skillMatching: latestSkill
                ? { status: 'success', data: latestSkill.data as any, error: null }
                : { status: 'idle', data: null, error: null },
            factSummary: latestFact
                ? { status: 'success', data: latestFact.data as any, error: null }
                : { status: 'idle', data: null, error: null },
            hiddenPotential: { status: 'idle', data: null, error: null }
        });
        
        setIsMobileHistoryOpen(false);
    };

    const restoreHistory = (entry: AnalysisHistoryEntry) => {
        setViewingHistoryId(entry.id);
        if (entry.type === 'trajectory') {
            setAnalyses(prev => ({
                ...prev,
                trajectory: { status: 'success', data: entry.data as any, error: null },
                skillMatching: { status: 'idle', data: null, error: null },
                factSummary: { status: 'idle', data: null, error: null }
            }));
            setActiveAnalysisTab('trajectory');
        } else if (entry.type === 'skillMatching') {
            setAnalyses(prev => ({
                ...prev,
                skillMatching: { status: 'success', data: entry.data as any, error: null },
                trajectory: { status: 'idle', data: null, error: null },
                factSummary: { status: 'idle', data: null, error: null }
            }));
            setActiveAnalysisTab('skillMatching');
        } else if (entry.type === 'factSummary') {
            setAnalyses(prev => ({
                ...prev,
                factSummary: { status: 'success', data: entry.data as any, error: null },
                trajectory: { status: 'idle', data: null, error: null },
                skillMatching: { status: 'idle', data: null, error: null }
            }));
            setActiveAnalysisTab('factSummary');
        }
        // Scroll to top on mobile to see the content
        if (window.innerWidth < 1024) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            setIsMobileHistoryOpen(false);
        }
    };

    // 表示切替を安全かつ一瞬で行うスマート関数 (既存履歴があればキャッシュロード、無ければ初回計算)
    const handleToggleOrRun = async (type: 'trajectory' | 'skillMatching' | 'factSummary', forceRerun: boolean = false) => {
        if (!selectedUserId) return;

        setActiveAnalysisTab(type);
        setViewingHistoryId(null); // 最新表示モードにリセット

        // このタイプの最新履歴データがアーカイブにあるか確認
        const history = analysisService.getAnalysisHistory(selectedUserId);
        const latestOfThisType = history.find(h => h.type === type);

        if (latestOfThisType && !forceRerun) {
            // すでに履歴がある場合は、再計算を行わず、履歴をロードして瞬時に表示！ (ボタン押したびの再計算を防ぐ)
            setAnalyses(prev => ({
                ...prev,
                [type]: { status: 'success', data: latestOfThisType.data as any, error: null }
            }));
        } else {
            // 履歴がない場合、または「再計算(forceRerun)」の場合は実際に分析処理を実行
            await runAnalysis(type);
        }
    };

    const onActionButtonClick = async (type: 'trajectory' | 'skillMatching' | 'factSummary') => {
        // 現在すでに該当タブを表示しており、計算に成功している場合は「最新データで再コンパイル(forceRerun)」と解釈！
        // 別のタブを表示中、または未実行のときは、既存データのシームレス切り替えロードと解釈！
        const isAlreadyActive = activeAnalysisTab === type && analyses[type].status === 'success';
        await handleToggleOrRun(type, isAlreadyActive);
    };

    const renderHistoryItem = (entry: AnalysisHistoryEntry, isTimeline: boolean = false, isLatest: boolean = false) => {
        const isSelected = viewingHistoryId === entry.id;
        return (
            <button
                key={entry.id}
                onClick={() => restoreHistory(entry)}
                className={`relative group w-full text-left transition-all ${
                    isTimeline 
                    ? 'pl-8 py-3 border-l-2' 
                    : 'p-4 rounded-xl border mb-2'
                } ${
                    isSelected
                    ? (isTimeline ? 'border-sky-500 bg-sky-50/50' : 'bg-amber-50 border-amber-400 shadow-sm')
                    : (isTimeline ? 'border-slate-200 hover:border-slate-300' : 'bg-white border-slate-200 hover:bg-slate-50')
                }`}
            >
                {isTimeline && (
                    <div className={`absolute left-[-5px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-white shadow-sm transition-colors ${
                        isSelected ? 'bg-sky-500 scale-125' : (isLatest ? 'bg-emerald-400' : 'bg-slate-300 group-hover:bg-slate-400')
                    } ${isLatest && !isSelected ? 'animate-pulse' : ''}`}></div>
                )}
                
                <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                        <span className={`text-[10px] font-black uppercase tracking-widest w-fit px-1.5 py-0.5 rounded ${
                            entry.type === 'trajectory' ? 'bg-sky-100 text-sky-700' : entry.type === 'skillMatching' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                            {entry.type === 'trajectory' ? 'Trajectory' : entry.type === 'skillMatching' ? 'Skill Match' : 'Fact Summary'}
                        </span>
                        {isLatest && (
                            <span className="text-[8px] font-black bg-emerald-500 text-white px-1.5 py-0.5 rounded-full shadow-sm">LATEST</span>
                        )}
                    </div>
                    <span className={`text-xs font-bold font-mono ${isSelected ? 'text-slate-900' : 'text-slate-500'}`}>
                        {new Date(entry.timestamp).toLocaleString('ja-JP', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                </div>
            </button>
        );
    };

    return (
        <div className="flex h-full w-full bg-slate-50 overflow-hidden relative">
            <aside className={`${selectedUserId ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 lg:w-96 bg-white border-r border-slate-200 h-full shadow-sm z-10 flex-shrink-0`}>
                <div className="p-4 border-b border-slate-100 bg-slate-50/50">
                    <h2 className="text-xl font-black text-slate-800 mb-4 px-1">相談者リスト</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                        <button onClick={() => setFilterStatus('all')} className={`p-2 rounded-xl border transition-all text-center min-h-[50px] flex flex-col justify-center items-center ${filterStatus === 'all' ? 'bg-sky-600 text-white' : 'bg-white hover:bg-slate-50'}`}>
                            <p className="text-[9px] sm:text-[7px] font-black uppercase opacity-70">Total</p><p className="text-sm sm:text-xs font-black">{stats.total}</p>
                        </button>
                        <button onClick={() => setFilterStatus('high_risk')} className={`p-2 rounded-xl border transition-all text-center min-h-[50px] flex flex-col justify-center items-center ${filterStatus === 'high_risk' ? 'bg-rose-600 text-white' : 'bg-white hover:bg-slate-50'}`}>
                            <p className="text-[9px] sm:text-[7px] font-black uppercase opacity-70">Critical</p><p className="text-sm sm:text-xs font-black">{stats.highRisk}</p>
                        </button>
                        <button onClick={() => setFilterStatus('interrupted')} className={`p-2 rounded-xl border transition-all text-center min-h-[50px] flex flex-col justify-center items-center ${filterStatus === 'interrupted' ? 'bg-amber-600 text-white' : 'bg-white hover:bg-slate-50'}`}>
                            <p className="text-[9px] sm:text-[7px] font-black uppercase opacity-70">Pause</p><p className="text-sm sm:text-xs font-black">{stats.interrupted}</p>
                        </button>
                        <button onClick={() => setFilterStatus('no_history')} className={`p-2 rounded-xl border transition-all text-center min-h-[50px] flex flex-col justify-center items-center ${filterStatus === 'no_history' ? 'bg-slate-600 text-white' : 'bg-white hover:bg-slate-50'}`}>
                            <p className="text-[9px] sm:text-[7px] font-black uppercase opacity-70">New</p><p className="text-sm sm:text-xs font-black">{stats.noHistory}</p>
                        </button>
                    </div>
                    {checkedUserIds.size > 0 && (
                        <div className="mb-4 animate-in fade-in slide-in-from-top-2">
                            <button onClick={() => handleDeleteUsers(Array.from(checkedUserIds))} className="w-full py-2.5 bg-rose-600 text-white rounded-xl shadow-lg flex items-center justify-center gap-2 font-bold text-sm"><TrashIcon className="w-4 h-4" />選択した{checkedUserIds.size}件を削除</button>
                        </div>
                    )}
                    <div className="flex gap-2">
                        <div className="flex items-center justify-center bg-white border border-slate-200 rounded-xl px-3"><input type="checkbox" checked={isAllSelected} onChange={handleSelectAll} disabled={filteredUsers.length === 0} className="w-5 h-5 rounded border-slate-300 text-sky-600" /></div>
                        <input type="text" placeholder="名前で検索..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm min-h-[44px]" />
                    </div>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50/30">
                    {filteredUsers.map(user => {
                        const isJustImported = justImportedUserId === user.id;
                        return (
                            <div key={user.id} className={`w-full group relative flex items-center gap-3 p-4 rounded-2xl border ${selectedUserId === user.id ? 'bg-white border-sky-400 shadow-lg' : isJustImported ? 'bg-emerald-50 border-emerald-400 shadow-md animate-pulse' : checkedUserIds.has(user.id) ? 'bg-rose-50 border-rose-200' : 'bg-white border-slate-100 hover:border-slate-300'}`}>
                                {getSafeMetadata(user.id).isHighRisk && <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2 py-0.5 bg-rose-500 rounded-full z-10"><span className="w-1.5 h-1.5 rounded-full bg-white"></span><span className="text-[8px] font-black text-white uppercase">Critical</span></div>}
                                {isJustImported && <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2 py-0.5 bg-emerald-500 rounded-full z-10"><span className="w-1.5 h-1.5 rounded-full bg-white"></span><span className="text-[8px] font-black text-white uppercase">IMPORTED</span></div>}
                                <div className="flex items-center justify-center pl-1 z-20" onClick={e => e.stopPropagation()}><input type="checkbox" checked={checkedUserIds.has(user.id)} onChange={() => toggleUserCheck(user.id)} className="w-6 h-6 rounded border-2" /></div>
                                <div className="flex-1 flex items-center gap-3 cursor-pointer z-10" onClick={() => handleUserSelect(user.id)}>
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 ${selectedUserId === user.id ? 'bg-sky-600' : isJustImported ? 'bg-emerald-500' : 'bg-slate-300'}`}><UserIcon className="w-5 h-5" /></div>
                                    <div className="text-left overflow-hidden flex-1"><p className="font-bold text-slate-800 truncate text-sm">{user.nickname}</p><div className="flex items-center gap-2"><p className="text-[9px] text-slate-400 font-mono truncate max-w-[60px]">{user.id}</p><p className="text-[8px] font-black text-slate-400 uppercase shrink-0">{getSafeMetadata(user.id).lastDate ? new Date(getSafeMetadata(user.id).lastDate).toLocaleString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'NO HISTORY'}</p></div></div>
                                </div>
                                <button onClick={e => { e.stopPropagation(); handleDeleteUsers([user.id]); }} className="md:opacity-0 group-hover:opacity-100 z-30 p-2 text-rose-300 hover:text-rose-600 transition-all"><TrashIcon className="w-5 h-5" /></button>
                            </div>
                        );
                    })}
                </div>
                <div className="p-4 bg-white border-t space-y-2">
                    <button onClick={() => setIsChangelogModalOpen(true)} className="w-full flex items-center justify-center gap-3 px-4 py-3 text-xs font-black text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 transition-colors shadow-sm"><span className="text-sm">📋</span> Changelog (更新履歴)</button>
                    <button onClick={() => setIsDataModalOpen(true)} className="w-full flex items-center justify-center gap-3 px-4 py-3 text-xs font-black text-slate-600 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"><DatabaseIcon className="w-4 h-4" /> Data Manage</button>
                    <button onClick={() => setIsDevLogModalOpen(true)} className="w-full flex items-center justify-center gap-3 px-4 py-3 text-xs font-black text-slate-600 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors"><LogIcon className="w-4 h-4" /> System Logs</button>
                    {FEATURES.ENABLE_USAGE_TRACKING && (
                        <button onClick={() => { setUsageData(getUsageData()); setIsUsageModalOpen(true); }} className="w-full flex items-center justify-center gap-3 px-4 py-3 text-xs font-black text-indigo-600 bg-indigo-50 rounded-xl hover:bg-indigo-100 transition-colors"><DatabaseIcon className="w-4 h-4" /> Usage & Scale Predict</button>
                    )}
                    <button onClick={() => setIsSecurityModalOpen(true)} className="w-full flex items-center justify-center gap-3 px-4 py-3 text-xs font-black text-rose-600 bg-rose-50 rounded-xl hover:bg-rose-100 transition-colors"><LockIcon className="w-4 h-4" /> Security Settings</button>
                </div>
            </aside>
            <main className={`${selectedUserId ? 'flex' : 'hidden md:flex'} flex-1 flex-col h-full bg-white overflow-hidden`}>
                {selectedUserId ? (
                    <div className="flex-1 flex flex-col h-full">
                        <header className="sticky top-0 z-20 bg-white/95 border-b border-slate-100 shadow-sm backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3.5 sm:py-5">
                            <div className="max-w-[1600px] mx-auto w-full flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                                {/* Title and metadata area */}
                                <div className="flex items-center gap-3 w-full xl:w-auto">
                                    <button onClick={() => setSelectedUserId(null)} className="md:hidden p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                                        </svg>
                                    </button>
                                    <div className="overflow-hidden flex-1" key={selectedUserId}>
                                        <h1 className="text-base sm:text-lg md:text-xl xl:text-2xl font-black text-slate-800 truncate tracking-tight">
                                            {activeUser?.nickname} <span className="font-bold text-slate-500 text-sm sm:text-base">さんの分析</span>
                                        </h1>
                                        <div className="flex items-center gap-2 mt-0.5 sm:mt-1">
                                            <p className="text-[10px] text-slate-400 font-mono hidden sm:block">{selectedUserId}</p>
                                            <span className="text-[9px] font-black bg-sky-50 text-sky-600 px-2 py-0.5 rounded border border-sky-100 whitespace-nowrap">
                                                History: Trj {historyCounts.trajectory} / Skl {historyCounts.skillMatching}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Controls panel (D-Control + Main Action Buttons) */}
                                <div className="flex flex-col md:flex-row xl:items-center gap-3 w-full xl:w-auto">
                                    {/* D-Control (デモ専用コントローラー) - Compact segment shape */}
                                    <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 p-1 rounded-xl shadow-md shrink-0 w-full md:w-auto justify-between md:justify-start">
                                        <span className="text-[8px] sm:text-[9px] font-black tracking-widest text-[#f43f5e] px-2 sm:px-3 uppercase select-none animate-pulse shrink-0">D-Control</span>
                                        {/* Mobile selector */}
                                        <select 
                                            value={demoMode} 
                                            onChange={(e) => handleDemoSelect(e.target.value as any)}
                                            className="md:hidden bg-slate-800 text-white text-[10px] font-bold py-1 px-1.5 rounded-lg border-0 focus:ring-1 focus:ring-rose-500 cursor-pointer max-w-[120px]"
                                        >
                                            <option value="none">通常モード</option>
                                            <option value="patternA">パターンA</option>
                                            <option value="patternB">パターンB</option>
                                        </select>
                                        {/* Desktop button list */}
                                        <div className="hidden md:flex items-center gap-1">
                                            <button 
                                                onClick={() => handleDemoSelect('none')} 
                                                className={`px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-bold transition-all ${demoMode === 'none' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}
                                            >
                                                通常
                                            </button>
                                            <button 
                                                onClick={() => handleDemoSelect('patternA')} 
                                                className={`px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-bold transition-all ${demoMode === 'patternA' ? 'bg-amber-500 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
                                            >
                                                パターンA
                                            </button>
                                            <button 
                                                onClick={() => handleDemoSelect('patternB')} 
                                                className={`px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-bold transition-all ${demoMode === 'patternB' ? 'bg-rose-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
                                            >
                                                パターンB
                                            </button>
                                        </div>
                                    </div>

                                    {/* Action buttons list */}
                                    <div className="grid grid-cols-3 sm:flex items-center gap-2 w-full md:w-auto shrink-0">
                                        <button 
                                            onClick={() => onActionButtonClick('trajectory')} 
                                            className={`px-3 md:px-4 py-2 sm:py-2.5 font-bold rounded-xl text-[11px] sm:text-xs md:text-sm shadow-sm active:scale-[0.98] transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
                                                activeAnalysisTab === 'trajectory' && analyses.trajectory.status === 'success'
                                                ? 'bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100'
                                                : 'bg-sky-600 text-white hover:bg-sky-700'
                                            }`}
                                        >
                                            <TrajectoryIcon className="w-3.5 h-3.5 shrink-0" />
                                            <span>{activeAnalysisTab === 'trajectory' && analyses.trajectory.status === 'success' ? '軌跡再分析' : '軌跡分析'}</span>
                                        </button>
                                        <button 
                                            onClick={() => onActionButtonClick('skillMatching')} 
                                            className={`px-3 md:px-4 py-2 sm:py-2.5 font-bold rounded-xl text-[11px] sm:text-xs md:text-sm shadow-sm active:scale-[0.98] transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
                                                activeAnalysisTab === 'skillMatching' && analyses.skillMatching.status === 'success'
                                                ? 'bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100'
                                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                            }`}
                                        >
                                            <TargetIcon className="w-3.5 h-3.5 shrink-0" />
                                            <span>{activeAnalysisTab === 'skillMatching' && analyses.skillMatching.status === 'success' ? '再適職診断' : '適職診断'}</span>
                                        </button>
                                        <button 
                                            onClick={() => setIsShareModalOpen(true)} 
                                            className="px-3 md:px-4 py-2 sm:py-2.5 bg-slate-800 text-white font-bold rounded-xl text-[11px] sm:text-xs md:text-sm shadow-sm hover:bg-black active:scale-[0.98] transition-all whitespace-nowrap flex items-center justify-center gap-1.5"
                                        >
                                            <FileTextIcon className="w-3.5 h-3.5 shrink-0" />
                                            <span>レポート</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </header>
                        
                        <div key={selectedUserId} className="flex-1 overflow-y-auto px-4 sm:px-8 py-8 md:py-12">
                            <div className="max-w-[1600px] mx-auto w-full">
                                {/* Viewing History Notification */}
                                {viewingHistoryId && (
                                    <div className="mb-8 bg-amber-50 border-l-4 border-amber-400 p-4 rounded-r-xl shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 animate-in slide-in-from-top-2">
                                        <div className="flex items-center gap-3">
                                            <CalendarIcon className="w-5 h-5 text-amber-600 flex-shrink-0" />
                                            <div>
                                                <p className="font-bold text-amber-900 text-sm">過去の分析結果を表示しています</p>
                                                <p className="text-xs text-amber-700">実施日時: {new Date(analysisHistoryList.find(h => h.id === viewingHistoryId)?.timestamp || 0).toLocaleString()}</p>
                                            </div>
                                        </div>
                                        <button 
                                            onClick={() => { 
                                                setViewingHistoryId(null); 
                                                // 最新データ（各タイプの最新の履歴）を履歴から復元する
                                                if (selectedUserId) {
                                                    const history = analysisService.getAnalysisHistory(selectedUserId);
                                                    const latestTrajectory = history.find(h => h.type === 'trajectory');
                                                    const latestSkill = history.find(h => h.type === 'skillMatching');
                                                    const latestFact = history.find(h => h.type === 'factSummary');
                                                    setAnalyses({
                                                        trajectory: latestTrajectory ? { status: 'success', data: latestTrajectory.data as any, error: null } : { status: 'idle', data: null, error: null },
                                                        skillMatching: latestSkill ? { status: 'success', data: latestSkill.data as any, error: null } : { status: 'idle', data: null, error: null },
                                                        factSummary: latestFact ? { status: 'success', data: latestFact.data as any, error: null } : { status: 'idle', data: null, error: null },
                                                        hiddenPotential: { status: 'idle', data: null, error: null }
                                                    });
                                                }
                                            }} 
                                            className="w-full sm:w-auto px-4 py-2 bg-amber-100 text-amber-800 rounded-lg text-xs font-bold hover:bg-amber-200 transition-colors"
                                        >
                                            最新に戻る
                                        </button>
                                    </div>
                                )}

                                <div className="flex flex-col lg:flex-row gap-8 items-start">
                                    {/* Main Content Column */}
                                    <div className="flex-1 w-full min-w-0 space-y-6">
                                        {/* 診断結果表示エリアの最上部：シームレス切り替え用のSegmented Tabs */}
                                        <div className="flex items-center justify-between bg-slate-100 p-1.5 rounded-2xl w-full mb-6 gap-2 animate-in fade-in duration-300">
                                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                                <button
                                                    onClick={() => handleToggleOrRun('trajectory', false)}
                                                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 truncate border border-transparent ${
                                                        activeAnalysisTab === 'trajectory'
                                                        ? 'bg-white text-slate-800 shadow-md border-slate-200/50'
                                                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <TrajectoryIcon className={`w-3.5 h-3.5 shrink-0 ${activeAnalysisTab === 'trajectory' ? 'text-sky-500' : 'text-slate-400'}`} />
                                                    <span className="truncate">内的キャリア軌跡分析</span>
                                                    {historyCounts.trajectory > 0 && (
                                                        <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-black shrink-0 ${activeAnalysisTab === 'trajectory' ? 'bg-sky-50 text-sky-600 border border-sky-100' : 'bg-slate-200 text-slate-500'}`}>
                                                            {historyCounts.trajectory}
                                                        </span>
                                                    )}
                                                </button>
                                                <button
                                                    onClick={() => handleToggleOrRun('skillMatching', false)}
                                                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 truncate border border-transparent ${
                                                        activeAnalysisTab === 'skillMatching'
                                                        ? 'bg-white text-slate-800 shadow-md border-slate-200/50'
                                                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <TargetIcon className={`w-3.5 h-3.5 shrink-0 ${activeAnalysisTab === 'skillMatching' ? 'text-emerald-500' : 'text-slate-400'}`} />
                                                    <span className="truncate">適職市場価値診断</span>
                                                    {historyCounts.skillMatching > 0 && (
                                                        <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-black shrink-0 ${activeAnalysisTab === 'skillMatching' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-slate-200 text-slate-500'}`}>
                                                            {historyCounts.skillMatching}
                                                        </span>
                                                    )}
                                                </button>
                                                <button
                                                    onClick={() => handleToggleOrRun('factSummary', false)}
                                                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 truncate border border-transparent ${
                                                        activeAnalysisTab === 'factSummary'
                                                        ? 'bg-white text-slate-800 shadow-md border-slate-200/50'
                                                        : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <span className={`text-sm shrink-0 ${activeAnalysisTab === 'factSummary' ? 'text-amber-500' : 'text-slate-400'}`}>📋</span>
                                                    <span className="truncate">客観的事実サマリー</span>
                                                    {historyCounts.factSummary > 0 && (
                                                        <span className={`text-[8px] px-1.5 py-0.5 rounded-full font-black shrink-0 ${activeAnalysisTab === 'factSummary' ? 'bg-amber-50 text-amber-600 border border-amber-100' : 'bg-slate-200 text-slate-500'}`}>
                                                            {historyCounts.factSummary}
                                                        </span>
                                                    )}
                                                </button>
                                            </div>
                                            
                                            {/* 再計算ボタン（最新会話での再リフレッシュ） */}
                                            {analyses[activeAnalysisTab].status === 'success' && (
                                                <button
                                                    onClick={() => handleToggleOrRun(activeAnalysisTab, true)}
                                                    className="p-2 text-slate-400 hover:text-slate-700 hover:bg-white rounded-xl transition-all shadow-sm shrink-0 border border-transparent hover:border-slate-200/60 flex items-center gap-1 text-[10px] font-black bg-white/60"
                                                    title="最新の対話をもとに再分析"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 16H20" />
                                                    </svg>
                                                    <span className="hidden sm:inline">再分析</span>
                                                </button>
                                            )}
                                        </div>

                                        <AnalysisDisplay trajectoryState={analyses.trajectory} skillMatchingState={analyses.skillMatching} factSummaryState={analyses.factSummary} activeTab={activeAnalysisTab} />
                                        
                                        {/* Mobile Analysis History Accordion */}
                                        {analysisHistoryList.length > 0 && (
                                            <div className="lg:hidden border border-slate-200 rounded-2xl overflow-hidden shadow-sm bg-white mt-8">
                                                <button 
                                                    onClick={() => setIsMobileHistoryOpen(!isMobileHistoryOpen)}
                                                    className="w-full flex items-center justify-between p-5 bg-slate-50 hover:bg-slate-100 transition-colors active:bg-slate-200"
                                                >
                                                    <span className="font-bold text-slate-700 flex items-center gap-2">
                                                        <DatabaseIcon className="w-5 h-5 text-slate-500" />
                                                        分析アーカイブ ({analysisHistoryList.length}件)
                                                    </span>
                                                    <ChevronDownIcon className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${isMobileHistoryOpen ? 'rotate-180' : ''}`} />
                                                </button>
                                                {isMobileHistoryOpen && (
                                                    <div className="p-4 bg-white space-y-3 border-t border-slate-100 max-h-[400px] overflow-y-auto">
                                                        {analysisHistoryList.map((entry, idx) => renderHistoryItem(entry, false, idx === 0))}
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <section className="space-y-6 pt-4">
                                            <h3 className="text-lg font-black text-slate-800 flex items-center gap-3 px-1"><div className="w-2 h-6 bg-slate-200 rounded-full"></div>個別セッション履歴 ({selectedUserConversations.length}件)</h3>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {selectedUserConversations.map(conv => (
                                                    <button key={conv.id} onClick={() => setSelectedConvForDetail(conv)} className="p-6 bg-slate-50/50 border border-slate-100 rounded-[2rem] hover:bg-white hover:shadow-xl transition-all text-left group active:scale-[0.98]">
                                                        <div className="flex justify-between items-center mb-4"><div className="text-[10px] font-black text-slate-400 font-mono">{new Date(conv.date).toLocaleString()}</div><span className={`text-[8px] font-black px-2 py-0.5 rounded-full border ${conv.status === 'completed' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>{conv.status}</span></div>
                                                        <div className="prose prose-slate prose-sm line-clamp-5 text-slate-600 group-hover:text-slate-800 transition-colors" dangerouslySetInnerHTML={{ __html: marked.parse(extractSafeSummaryPreview(conv.summary)) }} />
                                                    </button>
                                                ))}
                                            </div>
                                        </section>
                                    </div>

                                    {/* Desktop Sidebar Column */}
                                    {analysisHistoryList.length > 0 && (
                                        <aside className="hidden lg:block w-72 sticky top-4 shrink-0 space-y-4">
                                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 max-h-[calc(100vh-160px)] overflow-y-auto">
                                                <h3 className="text-sm font-black text-slate-700 flex items-center gap-2 mb-4 px-1 sticky top-0 bg-white z-10 pb-2 border-b border-slate-100">
                                                    <DatabaseIcon className="w-4 h-4"/>
                                                    Analysis Timeline
                                                </h3>
                                                <div className="space-y-1 relative pl-2">
                                                    <div className="absolute left-[21px] top-4 bottom-4 w-[2px] bg-slate-100"></div>
                                                    {analysisHistoryList.map((entry, idx) => renderHistoryItem(entry, true, idx === 0))}
                                                </div>
                                            </div>
                                        </aside>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-center p-8 bg-slate-50/30"><div className="p-12 bg-white rounded-full shadow-2xl border border-slate-50"><UserIcon className="w-20 h-20 text-slate-200" /></div><h2 className="text-2xl font-black text-slate-800 mt-8">相談者を選択して分析を開始</h2><p className="mt-4 font-bold text-slate-400 max-w-sm mx-auto leading-relaxed">左側のリストから相談者を選ぶと、AIが対話履歴に基づいた専門的な分析、レポート出力が可能です。</p></div>
                )}
            </main>
            <AddTextModal isOpen={isAddTextModalOpen} onClose={() => setIsAddTextModalOpen(false)} onSubmit={async (newConv, nick) => {
                if (nick) {
                    const currentUsers = await userService.getUsers();
                    if (!currentUsers.find(u => u.id === newConv.userId)) await userService.saveUsers([...currentUsers, { id: newConv.userId, nickname: nick, pin: '0000' }]);
                }
                await conversationService.saveConversation(newConv);
                loadData();
            }} existingUserIds={users.map(u => u.id)} />
            <DevLogModal isOpen={isDevLogModalOpen} onClose={() => setIsDevLogModalOpen(false)} />
            <DataManagementModal isOpen={isDataModalOpen} onClose={() => setIsDataModalOpen(false)} onOpenAddText={() => setIsAddTextModalOpen(true)} onDataRefresh={loadData} onImportSuccess={handleImportSuccess} />
            <SecuritySettingsModal isOpen={isSecurityModalOpen} onClose={() => setIsSecurityModalOpen(false)} />
            
            {/* Usage Dashboard Modal */}
            {isUsageModalOpen && FEATURES.ENABLE_USAGE_TRACKING && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                            <div>
                                <h2 className="text-xl font-black text-slate-800 flex items-center gap-2"><DatabaseIcon className="w-6 h-6 text-indigo-500" /> Usage & Scale Predictor</h2>
                                <p className="text-sm font-bold text-slate-500 mt-1">API消費状況と将来コストのシミュレーション</p>
                            </div>
                            <button onClick={() => setIsUsageModalOpen(false)} className="p-2 bg-slate-200 hover:bg-slate-300 rounded-full transition-colors text-slate-600">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                            </button>
                        </div>
                        <div className="p-6 overflow-y-auto bg-slate-50/50 space-y-6">
                            
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-sm">
                                    <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-1">現在の総コール数</p>
                                    <p className="text-3xl font-black text-indigo-700">{usageData.totalApiCalls.toLocaleString()}<span className="text-sm text-slate-400 font-bold ml-1">回</span></p>
                                </div>
                                <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-sm">
                                    <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-1">概算累計トークン量</p>
                                    <p className="text-3xl font-black text-sky-700">{usageData.totalEstimatedTokens.toLocaleString()}<span className="text-sm text-slate-400 font-bold ml-1">Tokens</span></p>
                                </div>
                            </div>

                            <div className="bg-white p-6 border border-indigo-100 rounded-2xl shadow-sm">
                                <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2"><TargetIcon className="w-5 h-5 text-indigo-500"/> 事業スケール・シミュレーター (What-If)</h3>
                                <p className="text-sm text-slate-600 mb-6 font-bold">1日の想定アクティブユーザー数を動かして、API到達限界とコストを予測します。</p>
                                
                                <div className="mb-6">
                                    <div className="flex justify-between items-end mb-2">
                                        <label className="text-sm font-black text-slate-700">想定DAU（日間アクティブユーザー）</label>
                                        <span className="text-2xl font-black text-indigo-600">{simUserCount.toLocaleString()} <span className="text-sm font-bold text-slate-400">人 / 日</span></span>
                                    </div>
                                    <input 
                                        type="range" min="10" max="5000" step="10" 
                                        value={simUserCount} 
                                        onChange={(e) => setSimUserCount(Number(e.target.value))}
                                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                                    />
                                    <div className="flex justify-between text-[10px] font-bold text-slate-400 mt-2 px-1"><span>10人</span><span>1000人</span><span>5000人</span></div>
                                </div>

                                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-3">
                                    <div className="flex justify-between items-center pb-3 border-b border-slate-200">
                                        <span className="text-sm font-bold text-slate-600">1日当たりの予測APIコール数 <br/><span className="text-[10px] text-slate-400">(現平均 {usageData.totalApiCalls > 0 ? Math.ceil(usageData.totalApiCalls / Math.max(1, users.length)) : 15}回/人 で算出)</span></span>
                                        <span className="text-xl font-black text-slate-800">
                                            {(() => {
                                                const avgCallPerUser = usageData.totalApiCalls > 0 && users.length > 0 ? usageData.totalApiCalls / users.length : 15;
                                                const dailyCalls = Math.ceil(avgCallPerUser * simUserCount);
                                                return (
                                                    <span className={dailyCalls > 1500 ? 'text-rose-600' : 'text-emerald-600'}>
                                                        {dailyCalls.toLocaleString()} <span className="text-sm text-slate-400">回</span>
                                                        {dailyCalls > 1500 && <p className="text-[10px] text-rose-500 block text-right mt-1">※無料枠(1500回)を突破します</p>}
                                                    </span>
                                                );
                                            })()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm font-bold text-slate-600">有料版(Gemini 1.5 Flash)移行時の月額目安 <br/><span className="text-[10px] text-slate-400">($0.075 / 1M token 換算)</span></span>
                                        <span className="text-xl font-black text-indigo-700">
                                            {(() => {
                                                const avgTokensPerUser = usageData.totalEstimatedTokens > 0 && users.length > 0 ? usageData.totalEstimatedTokens / users.length : 5000;
                                                const monthlyTokens = avgTokensPerUser * simUserCount * 30; // 30 days
                                                const estimatedCostUSD = (monthlyTokens / 1_000_000) * 0.075;
                                                return `$${estimatedCostUSD.toFixed(2)}`;
                                            })()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="p-4 border-t border-slate-100 bg-white flex justify-between">
                            <button onClick={() => {
                                if(window.confirm('計測データをリセットしますか？')) {
                                    clearUsageData();
                                    setUsageData(getUsageData());
                                }
                            }} className="px-4 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">リセット</button>
                            <button onClick={() => setIsUsageModalOpen(false)} className="px-6 py-2 bg-slate-800 text-white rounded-xl text-sm font-bold hover:bg-black transition-colors shadow-sm">閉じる</button>
                        </div>
                    </div>
                </div>
            )}

            {selectedUserId && <ShareReportModal isOpen={isShareModalOpen} onClose={() => setIsShareModalOpen(false)} userId={selectedUserId} conversations={selectedUserConversations} analysisCache={null} />}
            {selectedConvForDetail && <ConversationDetailModal conversation={selectedConvForDetail} onClose={() => setSelectedConvForDetail(null)} showHandoverNote={true} />}
            <ChangelogModal isOpen={isChangelogModalOpen} onClose={() => setIsChangelogModalOpen(false)} />

            {/* Toast Notification for Import Success */}
            {importSuccessMessage && (
                <div className="fixed bottom-6 right-6 z-[999] max-w-md bg-emerald-600 text-white p-5 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-5 duration-300 border border-emerald-500/30">
                    <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-lg animate-bounce">✨</div>
                    <div className="flex-1">
                        <p className="text-sm font-black leading-snug">{importSuccessMessage}</p>
                    </div>
                    <button onClick={() => setImportSuccessMessage(null)} className="text-white/70 hover:text-white hover:bg-white/10 p-1.5 rounded-lg transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
};

export default AdminView;
