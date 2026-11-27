// components/ChangelogModal.tsx - v6.85 - 2026-08-09 - 二重更新履歴管理システムの導入（案1）
import React, { useState } from 'react';
import ClipboardIcon from './icons/ClipboardIcon';

const XIcon: React.FC<{ className?: string }> = ({ className = "w-5 h-5" }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
);

interface ChangelogModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const DEV_CHANGELOG = `# 開発用変更履歴（内部技術ログ）: CHANGELOG_DEV.md

本ドキュメントは、システム内部の技術的変更、アルゴリズム修正、リファクタリング、プロンプト調整、セキュリティ強化等の詳細ログを記録するものです。

---

## [Ver 6.85] - 2026-08-09
### 追加
- **二重更新履歴管理システムの導入（案1）**:
  - 開発用詳細ログ (CHANGELOG_DEV.md) および HP・ユーザー向けリリースノート (CHANGELOG_RELEASE.md) の2ファイル分離管理構造を創設。
  - 管理者画面 (AdminView.tsx) に「更新履歴ビューア」ボタンを追加し、開発ログとHP用リリースノートを即座に参照・コピー可能化。
  - AGENTS.md および SYSTEM_SPECIFICATION.md に二重変更履歴更新ルールを明記。

---

## [Ver 6.84] - 2026-08-09
### 変更
- **打鍵分析の直接言及（監視圧）防止**:
  - services/mockGeminiService.ts および api/gemini-proxy.ts のプロンプト指示を改修。
  - 打鍵速度や不規則さの数値をユーザーに直接語りかける「監視感（威圧感）」を完全排除し、内部的なトーン調整（受容・焦らせない対応）のみに利用するようシフト。

---

## [Ver 6.83] - 2026-08-09
### セキュリティ・UI
- **一般ユーザー画面からの管理者遷移ボタン削除**:
  - 一般ユーザー画面ヘッダーから「管理者画面へ」ボタンを撤去し、バージョンバッジのトリプルクリック秘密トリガーのみに一本化。

---

## [Ver 6.82 以前]
- 自己完結型HTMLパッケージ出力機能（暗号化バックアップ）の搭載
- 打鍵ゆらぎ（タイピング・フルーエンシー）分析エンジンの実装
- 3つのAIアバター（標準・犬・フレンドリー）切り替え機能
`;

const RELEASE_CHANGELOG = `# お知らせ・更新情報（HP・公開用リリースノート）: CHANGELOG_RELEASE.md

本ドキュメントは、ご利用者の皆様およびホームページ掲載用の「新機能・改善点のお知らせ」をわかりやすくまとめた更新履歴です。

---

## 2026年8月9日（Ver 6.85）
### 📢 アップデートのお知らせ
- **システム更新管理の強化**:
  - より迅速で確実な改善をお届けできるよう、システム内部の更新記録およびお客様向けのお知らせ管理体制を整理・強化いたしました。
  - 管理者専用画面から最新の変更履歴を直接確認できるようになりました。

---

## 2026年8月9日（Ver 6.84）
### 🌸 対話の安心感・心地よさの向上
- **より安心してお話しいただける環境づくり**:
  - AIとのご対話中、ご入力のペースや迷いに寄り添う応答トーンの調整を行い、より焦らずご自身のペースで安心してお話しいただけるようになりました。

---

## 2026年8月9日（Ver 6.83）
### 🔒 セキュリティおよび画面デザインの最適化
- **画面表示のシンプル化**:
  - 相談者様の対話画面をよりシンプルに整え、対話に集中していただけるデザインに更新いたしました。

---

## 過去の主な更新
- **安心のデータ暗号化保存機能**: ご対話の記録をご自身の端末に安全に暗号化保存（HTMLエクスポート）できる機能を搭載しました。
- **選べるAI相談員**: お好みに合わせてご相談相手（アバター）を選べるようになりました。
`;

const ChangelogModal: React.FC<ChangelogModalProps> = ({ isOpen, onClose }) => {
    const [activeTab, setActiveTab] = useState<'dev' | 'release'>('dev');
    const [copied, setCopied] = useState(false);

    if (!isOpen) return null;

    const currentText = activeTab === 'dev' ? DEV_CHANGELOG : RELEASE_CHANGELOG;

    const handleCopy = () => {
        navigator.clipboard.writeText(currentText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col border border-slate-100 overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="text-xl">📋</span>
                        <div>
                            <h3 className="font-bold text-lg text-white">システム変更履歴（Changelog）</h3>
                            <p className="text-xs text-slate-300">内部開発用ログ & HP・一般公開用リリースノート</p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                    >
                        <XIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Tab Switcher */}
                <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3 gap-2">
                    <button
                        onClick={() => setActiveTab('dev')}
                        className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors border-b-2 ${
                            activeTab === 'dev'
                                ? 'bg-white text-emerald-700 border-emerald-600 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100'
                        }`}
                    >
                        🛠️ 内部開発ログ (`CHANGELOG_DEV.md`)
                    </button>
                    <button
                        onClick={() => setActiveTab('release')}
                        className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors border-b-2 ${
                            activeTab === 'release'
                                ? 'bg-white text-indigo-700 border-indigo-600 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900 border-transparent hover:bg-slate-100'
                        }`}
                    >
                        📢 HP・公開用リリースノート (`CHANGELOG_RELEASE.md`)
                    </button>
                </div>

                {/* Content Area */}
                <div className="flex-1 p-6 overflow-y-auto bg-slate-950 font-mono text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {currentText}
                </div>

                {/* Footer */}
                <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                        ※ リポジトリ直下の `{activeTab === 'dev' ? 'CHANGELOG_DEV.md' : 'CHANGELOG_RELEASE.md'}` と同期されています
                    </span>
                    <div className="flex gap-2">
                        <button
                            onClick={handleCopy}
                            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5"
                        >
                            <ClipboardIcon className="w-4 h-4" />
                            {copied ? 'コピー完了！' : 'マークダウンをコピー'}
                        </button>
                        <button
                            onClick={onClose}
                            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-medium transition-colors"
                        >
                            閉じる
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ChangelogModal;
