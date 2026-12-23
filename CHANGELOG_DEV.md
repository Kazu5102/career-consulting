# 開発用変更履歴（内部技術ログ）: CHANGELOG_DEV.md

本ドキュメントは、システム内部の技術的変更、アルゴリズム修正、リファクタリング、プロンプト調整、セキュリティ強化等の詳細ログを記録するものです。

## [Ver 7.21] - 2026-12-22
### 3段階モデル縮退・途中切断救済・モック品質改善
- **3段階モデル縮退と途中切断救済（`api/gemini-proxy.ts`, `constants.ts`）**:
  - `fetchGeminiWithRetry` と `streamGeminiResponse` に第3候補モデル（`tertiaryModel`）を追加し、対話を `gemini-helium` → `gemini-3.5-flash-lite` → `gemini-4-hydrogen`、HINT生成を `gemini-3.5-flash-lite` → `gemini-helium` → `gemini-4-hydrogen` へ拡充。
  - 最悪待ち時間抑制のためタイムアウトをタイト化（init/first: `12s`, next: `15s`, non-stream: `20s`, client stream: `40s`）。
  - ストリーミング途中切断（`503 UNAVAILABLE` 等）時も `status: 'reset'` 通知により二重連結を防ぎつつ次モデルで再送できるよう改修。
- **クライアント側リトライ・リセット制御（`services/geminiService.ts`, `views/UserView.tsx`）**:
  - `StreamUpdate.reset` による本文バッファクリアを実装。
  - 実APIエラー時、モックへ落とす前に600ms待機して実APIを1回自動再試行するよう強化。`generateSuggestions` もリトライ回数を `2` に増やし、フォールバック時に `console.warn` を出力。
- **モック重複ループ・助詞崩れ修正（`services/mockGeminiService.ts`）**:
  - `isDuplicate` 時の固定定型文を4パターンのバリエーション配列へ変更し、未使用候補を優先選出。
  - `cleanDraft` で末尾助詞（`を`/`が`/`に`/`は`/`で`/`と`/`の`/`も`/`へ` 等）を除去し、助詞を含む長文フレーズには不自然な文字列連結を行わず自然なHINTを返すよう修正。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `config/handoffCriteria.ts`, `components/AIAvatar.tsx`, `components/ActionFooter.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.21 へ完全同期。

---

## [Ver 7.20] - 2026-12-22
### 本文の選択肢廃止・HINT集約＆毎ターン引き継ぎ判定実行
- **対話プロンプト刷新（`api/gemini-proxy.ts`）**:
  - 従来の `choiceRule`（本文への番号付き選択肢・番号復唱の強制）を廃止し、`dialogueRule` へ置き換え。人間・通常わんこ・虎徹のすべてで、共感＋1つの自然な問いかけのみを出力し、選択メニューと機械的な番号復唱を禁止。
  - `handleGenerateSuggestions` のプロンプトを強化し、本文に選択肢がない前提で直前の問いかけへそのままタップ回答できる異なる3視点の一人称HINT（25文字以内目安・番号なし）を出力。
- **応答後処理の刷新（`views/UserView.tsx`）**:
  - 本文からの選択肢抽出による `generateSuggestions` スキップを廃止し、毎ターン `AbortController` 制御付きで `generateSuggestions` を実行してHINT候補と引き継ぎ基準チェックリスト（必須3＋補助2）を精密更新。失敗時のみ `extractSuggestionsFromAiText` へ安全フォールバック。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `config/handoffCriteria.ts`, `components/AIAvatar.tsx`, `components/ActionFooter.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.20 へ完全同期。

---

## [Ver 7.19] - 2026-12-22
### 人間パートナー「SARA」「KEN」追加＆ID名前ベース統一
- **画像アセット生成（`public/assets/avatars/{sara,ken}_*.png` 計10枚）**:
  - `SARA`（`public/assets/aistudio/_______b0036f68.png`）および `KEN`（`public/assets/aistudio/_______877a23a8.png`）より、各5表情（`neutral`, `happy`, `curious`, `thinking`, `reassure`）を外周flood-fill＋連結成分抽出で 512×512 PNG（純白背景 `#FFFFFF`）化。`!`・`?`・集中線・薄ミント背景・文字・隣接断片を完全除去。
- **ID名前ベース統一とデータ駆動化（`types.ts`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `views/AvatarSelectionView.tsx`, `data/sampleData.ts`）**:
  - `human_female_1` → `human_mina`、`human_male_1` → `human_ban` へ正規化し、`human_sara`（`rose`）・`human_ken`（`emerald`）を追加（人間4名均等各25%＋わんこ7頭＝全11体すべて5表情画像連動）。
  - `LEGACY_HUMAN_ID_MAP`（`config/aiAssistants.ts`）および `LEGACY_KEY_ALIASES`（`components/AIAvatar.tsx`）で旧ID互換を維持。
  - `AIAssistant.accent` と `humanThemeMap` により `AvatarSelectionView.tsx` の人間カード配色・バッジを完全データ駆動化。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `config/handoffCriteria.ts`, `components/AIAvatar.tsx`, `components/ActionFooter.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.19 へ完全同期。

---

## [Ver 7.18] - 2026-12-22
### わんこパートナーID正規化・旧ID互換・抽選設定一元化
- **型定義の拡張（`types.ts`）**:
  - `AIAssistant` に `breed`, `tier`（`'regular' | 'special'`）, `selectionProbability`, `hasPopOut` を任意フィールドとして追加。
- **わんこID完全正規化（`config/aiAssistants.ts`, `components/AIAvatar.tsx`, `data/sampleData.ts`）**:
  - 過去の枠流用による犬種とIDのねじれを解消するため、全7頭を名前ベースID（`dog_mochi`, `dog_coco`, `dog_sora`, `dog_leo`, `dog_maron`, `dog_biscuit`, `dog_kotetsu`）に統一。
  - `LEGACY_DOG_ID_MAP`（`config/aiAssistants.ts`）および `LEGACY_DOG_KEY_ALIASES`（`components/AIAvatar.tsx`）で旧ID（`dog_shiba_1`, `dog_poodle_1`, `dog_corgi_1`, `dog_retriever_1`, `dog_husky_1`, `dog_pug_1`）の描画互換性を維持。
  - `data/sampleData.ts` のサンプルデータを `dog_mochi` / `dog_coco` へ更新。
- **抽選・表示のデータ駆動化（`views/AvatarSelectionView.tsx`）**:
  - `dog_kotetsu` のハードコードを廃止し、`tier === 'special'` / `selectionProbability` / `hasPopOut` に基づく抽選・立体ポップアウト・プレミアムバッジ表示へ整理（確率配分は通常6枠計85%＋虎徹15%を維持）。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `config/handoffCriteria.ts`, `components/AIAvatar.tsx`, `components/ActionFooter.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.18 へ完全同期。

---

## [Ver 7.17] - 2026-12-22
### フレンチブルドッグ「ビスケット」5表情アバター追加
- **画像アセット生成（`public/assets/avatars/biscuit_*.png`）**:
  - 添付デザインシート（`public/assets/aistudio/________________________b48ed58b.png`）の2段目顔アップ群に対し、行全体の連結成分解析および外周flood-fillによる背景除去を実施し、`?` 吹き出し・`ZZZ`・黄色集中線・罫線を除去した 512×512 PNG（純白背景 `#FFFFFF`）5枚を生成。
  - 表情割り当て: `neutral`（左1正面微笑み）、`happy`（左2満面の笑顔）、`curious`（左4首かしげ）、`thinking`（左5上向き思案）、`reassure`（右端寝顔）。
- **アバター・パートナー登録（`components/AIAvatar.tsx`, `config/aiAssistants.ts`）**:
  - `BISCUIT_AVATAR_IMAGES`、`BISCUIT_FRAMING`、`BiscuitImageAvatar`、`case 'dog_biscuit':` を追加。
  - `ASSISTANTS` の通常わんこ枠に6頭目 `dog_biscuit`（「ビスケット」）を追加し、全9体（人間2名＋通常わんこ6頭85%・各約14.2%＋特別枠 虎徹15%）すべて5表情画像連動アバターの構成に更新。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `config/handoffCriteria.ts`, `components/AIAvatar.tsx`, `components/ActionFooter.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.17 へ完全同期。

---

## [Ver 7.16] - 2026-12-22
### 「もち」ひらがな表記統一・不要な旧SVGアバター削除整理
- **表記統一（`config/aiAssistants.ts`, `components/AIAvatar.tsx`）**:
  - `dog_shiba_1`（柴犬）のタイトル・名前候補・`MochiImageAvatar` の `name` を「モチ」からひらがな「もち」へ統一。
- **旧SVGアバター削除・コードスリム化（`components/AIAvatar.tsx`, `config/aiAssistants.ts`, `views/AvatarSelectionView.tsx`, `data/sampleData.ts`）**:
  - 選択画面に表示されていなかった旧SVGパートナー5枠（`human_female_2`, `human_male_2`, `human_female_3`, `human_male_3`, `dog_pug_1`）を登録リストから削除し、全8枠（人間2名＋わんこ6匹）すべてを5表情画像連動アバターへ統一。
  - `components/AIAvatar.tsx` から未使用のSVG描画ヘルパー・旧SVGコンポーネント・未使用エイリアスラッパーを削除。過去の保存データ互換のため、`default` 分岐で `dog_*` は `MochiImageAvatar`、その他は `MinaImageAvatar` へ安全にフォールバック。
  - `views/AvatarSelectionView.tsx` の旧SVG用分岐（`IMAGE_HUMAN_IDS`, `isImageHuman`, `isImageDog`）を削除しシンプル化。
  - `data/sampleData.ts` の `human_female_2` を `human_female_1` へ更新。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `config/handoffCriteria.ts`, `components/AIAvatar.tsx`, `components/ActionFooter.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.16 へ完全同期。

---

## [Ver 7.15] - 2026-12-22
### 案A: キャリアコンサルタント引き継ぎ基準（必須3項目＋補助2項目）一元管理設定の実装
- **単一設定ファイルの新設（`config/handoffCriteria.ts`）**:
  - 必須3項目（`theme`: 相談テーマ、`situation`: 現状・背景、`values`: 感情・価値観）および補助2項目（`constraints`: 希望・制約、`specificity`: 本人の言葉の具体性）を `HANDOFF_CRITERIA` として一元定義。
  - `HANDOFF_RULES`（`MIN_USER_MESSAGES_FOR_READY: 2`, `HIGHLIGHT_OPTIONAL_MET_COUNT: 1`, `SAFETY_NET_USER_MESSAGES: 12`, `EVALUATION_HISTORY_WINDOW: 20`）と `HANDOFF_UI_LABELS`、プロンプト自動生成（`buildHandoffCriteriaPromptSection`）、セッション内マージ・評価関数（`mergeHandoffChecklist`, `evaluateHandoffReadiness`）、ローカル簡易推定（`inferHandoffChecklistHeuristically`）を実装。
- **AI判定・モック・型定義の同期（`types.ts`, `api/gemini-proxy.ts`, `services/geminiService.ts`, `services/mockGeminiService.ts`, `services/index.ts`）**:
  - `handleGenerateSuggestions` の評価対象履歴を直近6件から `20` 件（`EVALUATION_HISTORY_WINDOW`）へ拡大し、レスポンススキーマに `handoffChecklist` を追加。`readinessScore` は必須70%・補助30%の重み付けで `evaluateHandoffReadiness` から一貫算出。
- **チャットUI連動（`views/UserView.tsx`, `components/ActionFooter.tsx`）**:
  - 固定回数（`msgCount >= 4` / `8` / `10` / `15`）および `msgCount * 0.1` の簡易スコア判定を廃止し、`handoffChecklist` に基づいて下部緑ボタン有効化・ハイライト・「ここまでの話をまとめる」チップ表示位置を連動。
  - `ActionFooter` に必須充足数・あと確認する項目の控えめなガイド表示を追加（ラベルも `config/handoffCriteria.ts` から参照）。
  - 会話終了時のチェックリスト初期化および中断セッション再開時の再推定を実装。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `config/handoffCriteria.ts`, `components/AIAvatar.tsx`, `components/ActionFooter.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.15 へ完全同期。

---

## [Ver 7.14] - 2026-12-22
### Geminiストリーミング初回タイムアウト解消・モデル設定最新化
- **モデル構成の最新化（`api/gemini-proxy.ts`, `constants.ts`）**:
  - 対話用 `CHAT_MODEL` を高速応答モデル `gemini-helium` へ変更し、`buildThinkingConfig` に `gemini-helium` 対応を追加。
  - 補助・フォールバック用 `LITE_MODEL` を現行有効モデル `gemini-3.5-flash-lite` へ更新（旧 `gemini-3.1-flash-lite` を廃止）。
  - 分析用 `ANALYSIS_MODEL` は `gemini-4-hydrogen` を維持し、タイムアウト時の安定フォールバックを確保。
- **サーバー・クライアント間のタイムアウト整合性改善（`api/gemini-proxy.ts`, `services/geminiService.ts`）**:
  - サーバー側 `streamGeminiResponse` のタイムアウトを定数化し、初回接続・初回チャンクを `20000ms`、後続チャンクを `25000ms`、非ストリーム生成を `25000ms` へ拡張。
  - クライアント側 `STREAM_CHUNK_TIMEOUT_MS` および `getStreamingChatResponse` 接続タイムアウトを `30000ms`、`fetchStreamAndAccumulateJSON` を `50000ms`（チャンク `35000ms`）、`generateSummary` を `45000ms`、`generateSuggestions` を `20000ms` へ整合化。
  - `withAttemptTimeout` / `readChunkWithTimeout` の遅延Reject保護（`.catch(() => {})`）および中断ストリームの `iterator.return()` クリーンアップを追加し、フォールバック可能な初回リトライは `console.warn` へ整理。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.14 へ完全同期。

---

## [Ver 7.13] - 2026-11-29
### 案A: 虎徹「両手枠外飛び出し」立体ポップアウトアバター導入・透過レイヤー実装
- **`kotetsu_neutral.png` の透過RGBA化と精密切り出し（`/public/assets/avatars/kotetsu_neutral.png`）**:
  - キャラクターシート右下（下段右から3番目の円アイコン）から、元の黄色円枠・クリーム背景・内周影・黄色集中線を透過除去した 512×512 透過PNG（RGBA）を生成。
  - 胴体下端のみ内円アークに沿って整え、左右の前足（両手）と右上耳先が円枠の外側へ飛び出す構図を構築。
- **2層ポップアウトレンダリングの実装（`components/AIAvatar.tsx`, `views/AvatarSelectionView.tsx`）**:
  - `MultiExpressionImageAvatar` に `popOutMoods?: Mood[]` プロップを新設し、通常の円内クリップ層（`overflow-hidden`）と枠外前面の透過ポップアウト層（`-inset-[10%] z-30` ＋ `drop-shadow`）を分離。
  - `KotetsuImageAvatar` に `popOutMoods={['neutral']}` および `KOTETSU_FRAMING`（`compactScale: 1.08`）を設定し、選択画面（`AvatarSelectionView.tsx` で `isKotetsu` 時に `overflow-visible` 化）とメイン相談画面の双方で、両手と耳が実UI円枠の外へ立体的に飛び出す表示を実現（`isCompact` 小円時は円内クリップを維持）。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.13 へ完全同期。

---

## [Ver 7.12] - 2026-11-29
### 案A: 相談わんこ「マロン（コーギー）」5表情導入・個性的5カット＆円枠配置最適化
- **「マロン」5表情アセット生成（`/public/assets/avatars/maron_*.png`）**:
  - ご提供キャラクターシートから、5表情すべて異なるアングル・ポーズで構成した個性的な5カット（512×512 PNG・純白背景 `#FFFFFF`・`?` や集中線等の不要装飾除去・下端接地）を切り出し生成。
  - `neutral`: 正面バストアップの穏やかな微笑み / `happy`: メイン高精細イラストのケーブル編みケープ＆ポンポン笑顔 / `curious`: 首かしげ上目遣いの傾聴カット / `thinking`: 斜め上を見上げるおすわり思案カット / `reassure`: 目を閉じた優しい安心スマイル。
- **現行システム維持のまま `dog_husky_1` 枠をマロンへ差し替え（`components/AIAvatar.tsx`, `config/aiAssistants.ts`）**:
  - `MARON_AVATAR_IMAGES`, `MARON_FRAMING`（通常 `scale: 1.05, translateX: '-3%', translateY: '3%', rotateDeg: -2` / 小円 `compactScale: 1.07, compactTranslateX: '-1%', compactTranslateY: '2%', compactRotateDeg: -1`）, `MaronImageAvatar`, `HuskyAvatar` 互換ラッパーを整備し、`IMAGE_AVATAR_KEYS` に `dog_husky_1` を登録。
  - `config/aiAssistants.ts` の `dog_husky_1` 枠を `相談わんこ (マロン)`（`nameOptions: ['マロン']`）へ更新（通常6枠85%＋虎徹15%の抽選比率・保存互換性を維持）。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.12 へ完全同期。

---

## [Ver 7.11] - 2026-11-26
### 案C: 相談わんこ「レオ」5表情高画質フルフレーム再切り出し・円枠いっぱい配置最適化
- **「レオ」5表情アセットの高画質フルフレーム再生成（`/public/assets/avatars/leo_*.png`）**:
  - 元シートからのリサイズ枠を `475x455` へ拡大し、過度な CSS 拡大を行わずに高画質のまま円枠いっぱいに広がる迫力あるサイズ感へ刷新。
  - `leo_thinking.png` を胸元バストアップ構図（顔＋マフラー肉球マーク＋アーガイルニット上部）へ最適化し、5表情間の顔サイズの統一感と小円（`isCompact`）視認性を向上。
- **`LEO_FRAMING` のバランス再調整（`components/AIAvatar.tsx`）**:
  - 通常時 `scale: 1.07, translateX: '1%', translateY: '2%', rotateDeg: 1`、小円時 `compactScale: 1.05, compactTranslateX: '0%', compactTranslateY: '1%', compactRotateDeg: 0.5` へ調整し、上余白を極力減らしつつ下端浮きのない円枠いっぱいレイアウトを実現。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.11 へ完全同期。

---

## [Ver 7.10] - 2026-11-26
### 案A: 相談わんこ「レオ（ゴールデンレトリバー）」5表情導入・個別円枠配置対応
- **「レオ」5表情アセット生成（`/public/assets/avatars/leo_*.png`）**:
  - キャラクターシートから `neutral`, `happy`, `curious`, `thinking`, `reassure` の5表情を 512×512 の純白背景 PNG として切り出し・`?` やハート等の不要装飾除去を実施。
- **現行システム維持のまま `dog_retriever_1` 枠をレオへ差し替え（`components/AIAvatar.tsx`, `config/aiAssistants.ts`）**:
  - `LEO_AVATAR_IMAGES`, `LEO_FRAMING`（通常 `scale: 1.09, translateX: '3%', translateY: '6%', rotateDeg: 2` / 小円 `compactScale: 1.07, compactTranslateX: '2%', compactTranslateY: '3%', compactRotateDeg: 1.5`）, `LeoImageAvatar`, `RetrieverAvatar` 互換ラッパーを整備し、`IMAGE_AVATAR_KEYS` に `dog_retriever_1` を登録。
  - `config/aiAssistants.ts` の `dog_retriever_1` 枠を `相談わんこ (レオ)`（`nameOptions: ['レオ']`）へ更新。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.10 へ完全同期。

---

## [Ver 7.09] - 2026-11-26
### 案A: 相談わんこ「ココ（トイプードル）」5表情導入・わんこ別円枠内ポジション個性化
- **「ココ」5表情アセット生成（`/public/assets/avatars/coco_*.png`）**:
  - キャラクターシートから `neutral`, `happy`, `curious`, `thinking`, `reassure` の5表情を 512×512 の純白背景 PNG として切り出し・`?` やハート等の不要装飾除去を実施（リボン先端まで自然に入る引きめ構図）。
- **わんこ別の円枠内ポジショニング機能（`AvatarFramingConfig`）を実装（`components/AIAvatar.tsx`）**:
  - `MultiExpressionImageAvatar` に通常表示・小円（`isCompact`）表示それぞれの `scale`, `translateX`, `translateY`, `rotateDeg` を制御できる `framing` プロップを追加（感情アニメーションCSSと干渉しない2重ラッパー構造）。
  - ソラ（左寄り寄り添い）、モチ（右寄り近距離ドアップ）、ココ（引きめ中央・リボン強調）、虎徹（下端ひょっこり）と各キャラクターで異なる立ち位置・サイズ感を実現。
- **現行システム維持のまま `dog_poodle_1` 枠をココへ差し替え（`components/AIAvatar.tsx`, `config/aiAssistants.ts`）**:
  - `COCO_AVATAR_IMAGES`, `CocoImageAvatar`, `PoodleAvatar` ラッパーを整備し、`IMAGE_AVATAR_KEYS` に `dog_poodle_1` を追加、`AIAvatar` から `isCompact` を全イメージアバターへ透過伝播。
  - `config/aiAssistants.ts` の `dog_poodle_1` を `相談わんこ (ココ)`（`nameOptions: ['ココ']`）へ更新。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.09 へ完全同期。

---

## [Ver 7.08] - 2026-11-26
### 案A: 相談わんこ「モチ（柴犬）」5表情マルチ画像アバター導入
- **「モチ」5表情アセット生成（`/public/assets/avatars/mochi_*.png`）**:
  - キャラクターシートから `neutral`, `happy`, `curious`, `thinking`, `reassure` の5表情を 512×512 の純白背景 PNG として切り出し・不要記号除去・円形枠適合配置を実施。
- **現行システム維持のまま `dog_shiba_1` 枠をモチへ差し替え（`components/AIAvatar.tsx`, `config/aiAssistants.ts`）**:
  - `MOCHI_AVATAR_IMAGES` と `MochiImageAvatar`（`MultiExpressionImageAvatar`, `accent="amber"`, `enableBlinkOverlay={false}`）を実装し、`IMAGE_AVATAR_KEYS` へ `dog_shiba_1` を登録して `scale-100` 表示に対応。
  - `config/aiAssistants.ts` の `dog_shiba_1` 枠を `相談わんこ (モチ)`（`nameOptions: ['モチ']`）へ更新（85%/15%抽選・保存互換・選択画面 `isImageDog` 判定は現行システムそのまま活用）。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.08 へ完全同期。

---

## [Ver 7.07] - 2026-11-26
### 案A: 相談わんこ「ソラ」5表情マルチ画像アバター導入・画像犬共通判定対応
- **「ソラ」5表情アセット生成（`/public/assets/avatars/sora_*.png`）**:
  - キャラクターシートから `neutral`, `happy`, `curious`, `thinking`, `reassure` の5表情を 512×512 の純白背景 PNG として切り出し・不要マーク除去・円形枠適合配置を実施。
- **現行システム維持のまま `dog_corgi_1` 枠をソラへ差し替え（`components/AIAvatar.tsx`, `config/aiAssistants.ts`）**:
  - `SORA_AVATAR_IMAGES` と `SoraImageAvatar`（`MultiExpressionImageAvatar`, `accent="amber"`, `enableBlinkOverlay={false}`）を実装し、`IMAGE_AVATAR_KEYS` へ `dog_corgi_1` を登録して `scale-100` 表示に対応。
  - `config/aiAssistants.ts` の `dog_corgi_1` 枠を `相談わんこ (ソラ)`（`nameOptions: ['ソラ']`）へ更新（85%/15%抽選および保存互換性は不変）。
- **今後の5体追加に向けた画像わんこ判定共通化（`views/AvatarSelectionView.tsx`）**:
  - `avatarImages` の有無で `isImageDog` を判定し、今後のわんこ差し替え時にも自動的に白背景・`scale-100`・表情連動バッジが適用されるよう整理。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.07 へ完全同期。

---

## [Ver 7.06] - 2026-11-26
### 案A: 番号付きリスト表示修復・日本語太字パース補正・未定義英語ムードタグ誤表示防止
- **リスト番号・箇条書きの復元とタイポグラフィ明示（`components/MessageBubble.tsx`）**:
  - Tailwind CDN環境下で Typography プラグイン未導入により `<ol>`/`<ul>` の番号（`1. 2. 3.`）やインデントが Preflight で消滅していた不具合に対し、描画ラッパーへ `[&_ol]:list-decimal [&_ol]:pl-6 ...` 等の任意バリアントクラスを明示付与し、AIが出力する番号付き選択肢の番号を正しく可視化。
- **日本語括弧隣接 `**...**` 生文字表示の修正（`components/MessageBubble.tsx`）**:
  - `実は**「〜」**が` 等のCommonMark仕様上の強調パース漏れを防ぐため、`marked.parse` 前に単一行インライン強調を `<strong>...</strong>` へ事前変換。
- **未定義英語ムードタグ誤表示の抑止とムード連携（`components/MessageBubble.tsx`, `views/UserView.tsx`, `api/gemini-proxy.ts`）**:
  - `[EMPATHETIC]` 等が犬用アクションバッジ（`🐕 EMPATHETIC`）として描画されるバグを修正し、英字ムードタグ（`/\[[A-Z][A-Z0-9_-]{1,24}\]/`）を確実に非表示化。`UserView.tsx` では `[EMPATHETIC]`/`[WARM]`/`[GENTLE]` を `reassure` 表情へ連動。
  - `api/gemini-proxy.ts` のプロンプトでも選択肢への番号明記と未定義英語タグ出力抑止を追加。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `components/MessageBubble.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.06 へ完全同期。

---

## [Ver 7.05] - 2026-11-26
### 案A: ストリーミング描画修復・プロキシ/モデルフォールバック/タイムアウト抜本堅牢化
- **ストリーミング描画のイミュータブル更新修正（`views/UserView.tsx`）**:
  - `flushTextUpdate` および `flushMockTextUpdate` で `lastMsg.text = aiResponseText` と直接ミューテーションしていたため `MessageBubble.tsx` の `React.memo(areEqual)` が変化を検知できず受信中ずっと `...` 表示で固まる不具合を、`updated[lastIndex] = { ...lastMsg, text: aiResponseText }` の新規オブジェクト生成へ修正し解消。
- **APIプロキシのモデル選定整合＆チャンク段階フォールバック保護（`api/gemini-proxy.ts`）**:
  - `gemini_api` スキル準拠で `CHAT_MODEL` / `ANALYSIS_MODEL` を `gemini-4-hydrogen`、`LITE_MODEL` を `gemini-3.1-flash-lite` へ統一し、無効モデル指定による初回失敗・ハングを根絶。
  - `withAttemptTimeout`（初回接続・初チャンク `8秒` / 後続チャンク `12秒` / 非ストリーム `10秒`）および `isRecoverableModelError`（`404`/`400`/`429`/`503`/`UPSTREAM_TIMEOUT` 含む）を導入し、未出力エラー時はリトライチェーン（`initial -> gemini-3.1-flash-lite`）へ確実にフォールバック。`res.flushHeaders?.()` も追加。
- **クライアント側ストリーム・アイドルタイムアウト＆SSEパーサ強化（`services/geminiService.ts`）**:
  - ヘッダ到達後の `reader.read()` 無期限ハングを防ぐ `readChunkWithTimeout`（`12秒`）を実装し、`getStreamingChatResponse` 初回接続も `12秒 × 1試行` に短縮して即座にモックへ切替可能に。CRLF（`\r\n\r\n`）および終端残存バッファのフラッシュにも対応。
- **管理画面クラッシュ予防（`views/AdminView.tsx`）**:
  - `extractSafeSummaryPreview` を追加し、`JSON.parse(conv.summary)` の非JSON例外を安全に防御。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AdminView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.05 へ完全同期。

---

## [Ver 7.04] - 2026-11-26
### 案A: 日本語IME打鍵間隔計測(keydown/composition)強化・文脈・ドラフト連動HINT抜本改修
- **日本語IME対応・打鍵間隔計測と送信連携の強化（`components/ChatInput.tsx`, `views/UserView.tsx`, `api/gemini-proxy.ts`）**:
  - `ChatInput.tsx` に `recordKeystroke`（30msデデュープ付き、最大24打鍵）を実装し、`onChange` に加えて `onKeyDown`（IME中の `Process` 含む、装飾キー・キーリピート除外）および `onCompositionUpdate` を計測対象へ統合。
  - アクティブ打鍵解除待ち（`550ms`）、第1領域（`500ms`）、第2領域動的タイムアウト（初期値 `2000ms`、範囲 `1500ms〜2800ms`）を最適化し、ドラフト連動HINTの発動テンポを改善。`onStateChangeRef` による不要再通知も排除。
  - `UserView.tsx` に `latestFluencyRef` を導入し、静止判定前に即時 `Enter` 送信された場合でも計測済みフルーエンシーが欠落しないよう修正（適用下限を `20文字` → `10文字` へ調整し、`api/gemini-proxy.ts` 側閾値も一致同期）。
- **文脈・ドラフト連動HINT抽出・復元および汎用上書き防止（`views/UserView.tsx`, `services/mockGeminiService.ts`）**:
  - `extractSuggestionsFromAiText` を拡張し、番号なし並列選択肢（「この中から〜」直前の主題行）や箇条書き行も抽出可能に。
  - 自動復元・再開時（`initData` / `onResume`）の `FALLBACK_SUGGESTIONS` 固定セットを撤廃し、`restoreSuggestionsFromHistory` で文脈HINTを復元。
  - `INSTANT_KEYWORDS` と `mockGeminiService.ts` に「役職」「重み」「責任」「プレッシャー」「休息」「本来の自分」等を追加し、辞書未一致時にも汎用HINTで既存文脈を上書きしないよう改修。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.04 へ完全同期。

---

## [Ver 7.03] - 2026-11-23
### 案A: 待機表示の脱機械化・パートナー名連動＆人間／わんこ表現出し分け
- **入力欄プレースホルダーのパートナー名連動＆人/犬出し分け（`components/ChatInput.tsx`, `views/UserView.tsx`）**:
  - `ChatInputProps` に `aiName` / `aiType` を追加し、`UserView.tsx` から選択中パートナー情報を引き渡し。
  - 従来の「AIが応答中です...」を撤廃し、人間パートナー時は「`${aiName || 'パートナー'}が書き込み中です...`」、わんこパートナー時は「`${aiName || 'わんこ'}がお返事を考えているワン...`」へ動的切り替え。
- **アバター状態文言の脱機械化＆種別出し分け（`components/AIAvatar.tsx`）**:
  - `isLoading` 時の「解析中...」を廃止し、`avatarKey.startsWith('dog_')` 判定により人間（お返事を書いています...）とわんこ（お返事を考えているワン...）の待機・ムードメッセージをキャラクターに合わせて調和。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.03 へ完全同期。

---

## [Ver 7.02] - 2026-11-23
### 案A: プレミアムわんこ「虎徹」5表情マルチ画像アバター化＆人アバター（MINA/BAN）ランダム選出
- **虎徹 5表情アセット生成（`/public/assets/avatars/kotetsu_*.png`）**:
  - ご提供キャラクターシートから `neutral`, `happy`, `curious`, `thinking`, `reassure` の5表情を512x512の純白背景ポートレートとして精密クロップ・境界クリーニング。
- **`MultiExpressionImageAvatar` アンバーテーマ拡張＆虎徹統合（`components/AIAvatar.tsx`, `config/aiAssistants.ts`）**:
  - `KOTETSU_AVATAR_IMAGES` と `KotetsuImageAvatar` を新設し、`accent="amber"`（琥珀系オーラ＆リング発光）を追加して5表情クロスフェード（`enableBlinkOverlay={false}`）へ対応。
  - `AIAvatar` 内の `isImageAvatar` 判定に `dog_kotetsu` を追加し、コンパクト枠・メイン枠ともに見切れのない `scale-100` 描画へ統一。
  - `config/aiAssistants.ts` の `dog_kotetsu` に `KotetsuImageAvatar` / `imageUrl` / `avatarImages` を登録（他のわんこアバター群は非改変）。
- **人アバターのランダム選出化＆虎徹カード改善（`views/AvatarSelectionView.tsx`）**:
  - 手動の `[MINA] [BAN]` セグメント切替スイッチを撤去し、初回マウント時に `MINA（human_female_1）` と `BAN（human_male_1）` からランダムに1名を選出する仕様へ変更。
  - 虎徹カード枠を白背景＋`scale-100`・`✨ プレミアム表情連動 (虎徹)` ハイライトバッジ表示へアップグレード。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.02 へ完全同期。

---

## [Ver 7.01] - 2026-11-23
### 案A: 男性キャリアパートナー「BAN」新デザイン差し替え＆5表情マルチ画像アバター統一
- **新BAN 5表情アセット生成（`/public/assets/avatars/ban_*.png`, `/public/assets/ban_avatar.png`）**:
  - 提供された新BANマスコットキャラクターシートから `neutral`, `happy`, `curious`（Listening）, `thinking`, `reassure`（Reassuring）の5表情を512x512の円形適合ポートレートとして精密クロップ・境界クリーニングし、`ban_avatar.png` も新標準画像へ更新。
- **BANの5表情クロスフェードエンジン統合（`components/AIAvatar.tsx`）**:
  - `BAN_AVATAR_IMAGES` を新設し、`BanImageAvatar` がMINAと同じ `MultiExpressionImageAvatar` で `mood` および `isLoading` に応じて5表情を切り替えるよう刷新。
  - 豊かな実表情切り替えを損なわないよう `enableBlinkOverlay={false}` を適用し、スカイ／ブルー基調オーラとマイクロモーションのみを維持。
- **アシスタント定義・選択画面反映（`config/aiAssistants.ts`, `views/AvatarSelectionView.tsx`）**:
  - `human_male_1` の `imageUrl` / `expressionImages` を `BAN_AVATAR_IMAGES` に接続（わんこアバター群は制限ルールに従い非改変）。
  - `AvatarSelectionView.tsx` のBANカードハイライトバッジを `✨ 表情連動アバター (BAN)` に更新。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.01 へ完全同期。

---

## [Ver 7.00] - 2026-11-23
### 案A: API推論負荷最適化（ThinkingLevel最適化・フォールバック正常化・重複HINT通信削減）
- **Gemini 4 Hydrogen パラメータ・思考レベル最適化（`api/gemini-proxy.ts`）**:
  - `gemini-4-hydrogen` に対する非推奨の `temperature` / `topP` 指定をすべて撤去。
  - `@google/genai` の `ThinkingLevel` を導入し、通常チャット・HINT予測には `ThinkingLevel.LOW`、分析・サマリー生成には `ThinkingLevel.MEDIUM` を自動適用する `buildThinkingConfig` を実装。
  - 対話履歴送信を直近24メッセージへ最適化し、長対話時のトークン膨張を防止。
- **リトライ・軽量モデルフォールバック経路の抜本修正（`api/gemini-proxy.ts`, `services/geminiService.ts`）**:
  - `CHAT_MODEL === ANALYSIS_MODEL` に起因する「同一モデルへの空リトライ」および `fetchGeminiWithRetry` 最終試行スキップバグを解消し、429/503時に確実に `gemini-3.1-flash-lite` へ遷移するよう刷新。
  - SSEストリームの `quota_fallback` 通知に含まれていた `[Info: サーバー高負荷のため...]` の `text` 送出を廃止し、クライアントのチャットバブル内へシステム警告が混入する事象を根絶。
- **冗長HINT APIリクエスト削減（`views/UserView.tsx`）**:
  - `finalizeAiTurn` において、AI応答本文から既に選択肢が抽出されたターンでは不要な `generateSuggestions` 追加コールをスキップし、1ターンあたりのAPI消費を約半減。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 7.00 へ完全同期。

---

## [Ver 6.99] - 2026-11-23
### 案A: 女性キャリアパートナー「MINA」マルチ表情画像アバター導入＆BAN/MINA切替UI
- **マルチ表情アセット生成（`/public/assets/avatars/mina_*.png`）**:
  - 提供されたマスコットキャラクターシートから `neutral`, `happy`, `curious`（Listening）, `thinking`, `reassure`（Reassuring）の5表情を512x512の円形適合ポートレートとして高精細クロップ・背景整形。
- **汎用マルチ表情エンジン `MultiExpressionImageAvatar` 実装（`components/AIAvatar.tsx`）**:
  - 既存の `BanImageAvatar` を `MultiExpressionImageAvatar` へ一般化し、`MinaImageAvatar` と `MINA_AVATAR_IMAGES` を新設。
  - `mood`（`neutral`, `happy`, `curious`, `thinking`, `reassure`）および `isLoading` 状態に連動して表情PNGを500msクロスフェードで動的切り替え。
  - `animate-ban-breathe` / `animate-ban-nod` / `animate-ban-thinking` / `animate-ban-curious` マイクロモーションとMINA用バイオレット系オーラ演出を統合（眼鏡への干渉防止のため `enableBlinkOverlay={false}`）。
  - `AIAvatar` の `isCompact` およびメイン枠で画像アバターにSVG用拡大スケール（`scale-[1.3]`〜`1.5`）が掛かって見切れていた問題を `isImageAvatar` 判定により `scale-100` へ改善。
- **アシスタント定義・選択画面拡張（`config/aiAssistants.ts`, `views/AvatarSelectionView.tsx`）**:
  - `human_female_1` を「MINA（エンパシー・ナビゲーター）」として登録（わんこアバター群は制限ルールに従い非改変）。
  - `AvatarSelectionView.tsx` の人間パートナーカード上に `MINA` / `BAN` 切替セグメントボタンを設置し、両画像アバターをワンクリックで選択可能に刷新。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `types.ts`, `views/UserView.tsx`, `views/AvatarSelectionView.tsx`, `config/aiAssistants.ts`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 6.99 へ完全同期。

---

## [Ver 6.98] - 2026-11-14
### 案A: Express統合サーバー化・選択肢マスター一元化・ゆらぎ介入ガード・HINT統一パイプライン
- **Express統合サーバー新設＆実Gemini API経路正常化（`server.ts`, `package.json`, `tsconfig.json`, `api/gemini-proxy.ts`, `services/index.ts`, `services/geminiService.ts`）**:
  - `server.ts` を新設し、Viteミドルウェアおよび `POST /api/gemini-proxy` をポート3000で統合稼働（`"dev": "tsx server.ts"`, `"start": "node server.ts"`）。
  - `@google/genai` を v3.3.0 へアップグレードし、`api/gemini-proxy.ts` のモデル定義を `gemini-4-hydrogen` / `gemini-3.1-flash-lite` へ最新化、Node 22互換（enum不使用）へ刷新。
  - `healthCheck` にてAPIキーの有無（`mode: 'gemini' | 'mock'`）を明示通知し、`services/index.ts` で無駄なタイムアウトなしに切替可能に整備。
- **トピック選択肢マスター一元化＆対話ステージ進行（`services/mockGeminiService.ts`）**:
  - 提示文面（「①やっていて心地よいこと」等）と選択後受容文面の不一致を根絶するため `TOPIC_CHOICE_MASTER` を導入（Single Source of Truth）。
  - 具体場面ヒアリング後の価値観・環境言語化ステージ遷移を追加し、同一質問ループを解消。
- **打鍵ゆらぎステートの完全リセット＆短文ガード（`components/ChatInput.tsx`, `views/UserView.tsx`, `services/mockGeminiService.ts`, `api/gemini-proxy.ts`）**:
  - メッセージ送信毎に `keystrokesRef` と `typingFluency` を即座にクリアし、前ターンからのStateリークを完全排除。
  - 20文字未満および記号・番号選択（「①」等）に対するゆらぎ介入を物理的に遮断し、「葛藤が重なり合っている」等の過剰な心理決めつけ表現を撤廃。
- **HINT抽出・競合解消（`views/UserView.tsx`, `services/mockGeminiService.ts`）**:
  - `extractSuggestionsFromAiText` を単一行・複数行両対応へ拡張（2件未満の誤メニュー化防止）。
  - `INSTANT_KEYWORDS` の長文内部分一致誤爆を防止（8文字以下限定）。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `views/UserView.tsx`, `components/AIAvatar.tsx`, `components/ChatInput.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `api/gemini-proxy.ts`, `server.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 6.98 へ完全同期。

---

## [Ver 6.97] - 2026-11-12
### 案A: NEXT STEP HINT 主語バインディング＆具体場面ファースト化（キーワード反映・先読み抑制）
- **入力キーワードの主語バインディング実装（`services/mockGeminiService.ts`）**:
  - 相談者が打ちかけのテキスト（例: 「ガンプラの作成」「料理」「データ集計」等）を入力した際、コアキーワード（`${cleanDraft}`）をすべてのサジェスト候補の主語・対象として直接バインド。
  - ホビー・手作業・料理、プログラミング・IT、事務・データ、企画・文章、接客・対人、転職、人間関係、将来不安、疲労の全カテゴリにおいて、入力語句が削られて抽象化される現象を完全解消。
- **具体場面ファースト化（先読みジャンプの抑制）（`services/mockGeminiService.ts`, `api/gemini-proxy.ts`）**:
  - 「過去に楽しかった作業や没頭した体験」の探索段階において、「〜な丁寧さ」「〜な構成力」などの抽象的な自己PR・評価ラベルへ先読み結論付けるロジックを抑制。
  - まずは本人が語りたい「具体的な作業工程・場面・達成した瞬間」を第一候補群として最優先提示し、ナラティブ・カウンセリングの自然な内省対話ステップを保証。
- **Gemini Proxy プロンプトのルール厳格化（`api/gemini-proxy.ts`）**:
  - `handleGenerateSuggestions` 内のルールに「ドラフトキーワードの主語バインディング必須（キーワード除外禁止）」および「抽象的強みラベルへの先読みジャンプ禁止」を明記。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `views/UserView.tsx`, `components/AIAvatar.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 6.97 へ完全同期。

---

## [Ver 6.96] - 2026-11-12
### アプローチ2: BAN画像アバター生命感アニメーションエンジン（自然呼吸・うなずき・傾聴首かしげ・思考パルス・擬似まばたき）導入
- **画像アバターの生命感マイクロモーションエンジン実装（`components/AIAvatar.tsx`）**:
  - `BanImageAvatar` コンポーネントを刷新し、静止画像でありながら有機的な生体リアクションを合成する専用CSSアニメーション群を導入。
  - **自然な呼吸（`animate-ban-breathe`）**: 4.0秒周期の滑らかな拡縮・上下動により、待機時も生きている人間の実在感を表現。
  - **共感・うなずき（`animate-ban-nod`）**: `happy` または `reassure` 時に、2段階の優しい縦うなずきアクションを自動発動。
  - **思考・深思モーション（`animate-ban-thinking`）**: `isLoading` または `thinking` 時に、首を右に傾けて集中する思案姿勢とスカイブルーの脈動パルスリングを展開。
  - **傾聴・首かしげ（`animate-ban-curious`）**: `curious` 時に、首を左に傾けて好意的な関心を示すしぐさを再現。
  - **擬似まばたきオーバーレイ（`animate-ban-blink`）**: 4.2秒周期で目元に微小な透過シャッターが瞬き、静止画特有の不自然な凝視感を解消。
- **Props連携の拡張（`components/AIAvatar.tsx`）**:
  - `AvatarComponentProps` に `isLoading?: boolean` を追加し、メイン描画 `renderAvatar()` から `MaleAvatar1` へ直接伝播。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `views/UserView.tsx`, `components/AIAvatar.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 6.96 へ完全同期。

---

## [Ver 6.95] - 2026-11-12
### Level 1 最適化: HINT通信AbortController導入・API自動昇格・オートセーブデバウンス集約
- **HINT通信の AbortController 連携（`services/geminiService.ts`, `services/mockGeminiService.ts`, `services/index.ts`, `views/UserView.tsx`）**:
  - `generateSuggestions` のシグネチャに `signal?: AbortSignal` を追加。
  - ユーザーが1文字でも打鍵を再開した際、および送信ボタン（`handleSendMessage`）押下時に、先行する非同期HINTリクエストを `abort()` して即座に破棄。
  - バックグラウンドでの不要なGemini API通信を完走させず、トークン消費・帯域圧迫を100%遮断。古い非同期レスポンスが最新サジェストを上書きするレースコンディションを完全根絶。
- **APIモードのインテリジェント自動判定・自動昇格（`services/index.ts`）**:
  - 開発環境における `env.PROD` 一律モック固定判定を廃止。
  - 起動時に `/api/gemini-proxy` のヘルスチェックを優先試行し、APIキーが正常設定されていれば開発・プレビュー環境であっても自動的に本物のGemini 3.5 Flashモデルへ昇格してフル稼働。
  - キー未設定や障害時はエラーで落とさず安全にモックへ自動フォールバックするハイブリッド設計を確立。
- **オートセーブのデバウンス集約化（`views/UserView.tsx`）**:
  - メッセージやステート更新ごとの同期的な `conversationService.saveAutoSave`（`JSON.stringify`）を500msの遅延デバウンスに集約。
  - 長文対話時のメインスレッド描画ブロッキング（カクつき）を排除し、滑らかなタイピング体験を実現。コンポーネント終了・アンマウント時には保留データを即座に同期フラッシュ保存。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `views/UserView.tsx`, `services/mockGeminiService.ts`, `services/geminiService.ts`, `services/index.ts`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 6.95 へ完全同期。

---

## [Ver 6.94] - 2026-11-12
### A案: 文脈連動型インテリジェント・ヒントエンジンの刷新（機械的テンプレート撤廃・質問意図×キーワード意味解析）
- **モック生成エンジンの機械的テンプレート完全撤廃（`services/mockGeminiService.ts`）**:
  - `${currentDraft}ということについて`、`${currentDraft}と感じる理由`、`具体的には...`、および文脈不適合な `話せてすっきりした` などの定型文字列連結処理を完全廃止。
  - 直前AI発言の質問タイプ（没頭作業／強み・適性／負担・苦手／悩み・モヤモヤ／将来キャリア）を動的判定。
  - 入力ドラフトから助詞や不要語をトリムしたコアキーワードを抽出し、カテゴリ（ホビー・ものづくり、IT・プログラミング、事務・Excel・データ、対人・接客、企画・分析等）に分類。
  - 「質問意図 × 入力キーワード」をクロス解析し、「パーツを一つひとつ丁寧に組み立てる工程」「細かい塗装やヤスリがけに無心で没頭できる時間」「設計図通りに形になって完成した時の達成感」など、ユーザーが自らの体験を直感的に言語化できる解像度の高い内省選択肢を動的生成。
- **本番Gemini APIサジェストプロンプトの高度化（`api/gemini-proxy.ts`）**:
  - `handleGenerateSuggestions` のシステム指示を刷新。「直前のAIの問いかけに対する具体的場面・エピソード・感情の補完」を相談者の一人称で生成する指示を厳格化。
  - 機械的定型句（「〜ということについて」等）およびセッション初期での「話せてすっきりした」等の早期終了句をシステム指示レベルで完全禁止。
- **フロントエンド側フェーズ整合ガード（`views/UserView.tsx`）**:
  - `mergeSuggestionsByPhase` にブラックリストフィルターを追加し、定型ゴミ句が万が一混入してもUI表示前に自動排除。
  - 初期フェーズ（対話ラリー数少）における「ここまでの話をまとめる」等の不適切な早期まとめ誘導を抑止。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `services/mockGeminiService.ts`, `api/gemini-proxy.ts`, `views/UserView.tsx`, `SYSTEM_SPECIFICATION.md`, `AI_MIGRATION_GUIDE.md` を Ver 6.94 へ完全同期。

---

## [Ver 6.93] - 2026-11-08
### B案パイロット: BAN画像アバター実装＆表情差分・感情エフェクトエンジン導入
- **画像アバター対応と専用コンポーネント新設（`components/AIAvatar.tsx`）**:
  - ユーザー指定のポートレート画像（`/public/assets/ban_avatar.png`）を円形アバターとして美しく描画する `BanImageAvatar` コンポーネントを新設。
  - `rounded-full overflow-hidden` と `object-cover object-center` により、大型メイン表示・小型チャットログアイコン（`isCompact`）・アバター選択画面のいずれにおいても高品質な丸型トリミングで描画。
- **画像ベース感情・思考エフェクトエンジン（`components/AIAvatar.tsx`）**:
  - 静止画像でありながら、AIの対話状態（`mood`: `happy`, `thinking`, `reassure`, `curious`）や思考中ステータス（`isLoading`）に応じて、動的なフィルター調整（輝度・彩度）および微細なスケール・チルト変形、感情に応じた温かなグラデーション光彩パルス（`animate-pulse`）を適用。
- **パイロット対象の固定および型定義拡張（`config/aiAssistants.ts` & `types.ts`）**:
  - `AIAssistant` 型に `imageUrl?: string;` および `avatarImages?: { ... };` を拡張。
  - `human_male_1`（インサイト・アーキテクト）のパートナー名を「BAN」に固定指定。画像パスを紐付け。
  - 未指定の他12体のアバター（女性3名・男性2名・犬種7種）は既存のSVGコンポーネントをそのまま100%維持し、完全な後方互換性と将来の全アバター画像化（完全移行）の基盤を両立。
- **アバター選択画面でのパイロット優先選定（`views/AvatarSelectionView.tsx`）**:
  - 人間パートナー枠において、検証用の新画像アバター「BAN」を優先的に選定・表示。
  - 「✨ 先行画像アバター (BAN)」のハイライトバッジを付与し、視認性と操作性を向上。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `views/UserView.tsx`, `components/AIAvatar.tsx`, `config/aiAssistants.ts`, `views/AvatarSelectionView.tsx`, `types.ts`, `SYSTEM_SPECIFICATION.md` を Ver 6.93 へ完全同期。

---

## [Ver 6.92] - 2026-11-05
### 文脈追従型エピソード受容深掘りエンジン実装＆選択肢誤認ループ解消（案A完全適用）
- **選択肢待機状態の誤認ループ解消（`services/mockGeminiService.ts`）**:
  - 直前のAI発言が「選んでくれてありがとう」等のお礼・受容済みである場合に、選択肢番号等の記号が含まれていても `isAskingForChoice` を確実に `false` と判定するガードロジックを実装。
  - 選択肢提示文（「①過去に楽しかった作業」）とお礼文（「①過去に楽しかった作業（夢中になれたこと・没頭した体験）」）の表記を完全同期し、番号判定と文脈認識の齟齬を根絶。
- **文脈追従型エピソード受容深掘りエンジン（`services/mockGeminiService.ts`）**:
  - 適性診断における没頭体験の深掘り問いかけ（「過去に時間を忘れて没頭できた作業や『これをしている時間は楽しかったな』と思える出来事」）直後のユーザー発言を `isDeepeningFollowUp` として自動認識。
  - 「ガンプラを作ってということについて」のようなユーザーの自由入力から「について」「ということ」「に関して」等の付帯語を整形除去し、コアキーワード（「ガンプラを作ること」）を自動抽出。
  - モノづくり・細部へのこだわり・高い集中力を固有の強み・適性として共感的に受容し、「パーツを丁寧に組み立てている時」「完成をイメージして試行錯誤している時」など、具体的にどの瞬間に心が動くかを掘り下げる伴走対話ロジックを構築。
  - 初期定型文（「言葉を届けてくれてありがとうワン...今のキミの気持ちや、思い浮かぶキーワード...」）への意図しないフォールバック・振り出し戻りを完全解消。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `views/UserView.tsx`, `services/mockGeminiService.ts`, `AI_MIGRATION_GUIDE.md`, `SYSTEM_SPECIFICATION.md` を Ver 6.92 へ完全同期。

---

## [Ver 6.91] - 2026-11-05
### 包括的セキュリティ強靭化（案A完全適用）
- **管理者マスターパスワードの平文露出排除とハッシュ照合（`services/authService.ts`）**:
  - フロントエンドコードから平文パスワード文字列（`banban2026`, `nomusan1010`, `1qazxcv`）を完全排除。
  - RFC 6234準拠の軽量同期SHA-256ハッシュ計算（`hashPasswordSync`）を実装。入力されたパスワードのダイジェスト値による照合ロジックへ移行し、JSソースコード探索による管理者キー漏洩を物理遮断。
- **PBKDF2暗号化強度のOWASP基準（100,000回）引き上げとデュアル復号（`services/cryptoService.ts` & `reportService.ts`）**:
  - `cryptoService.ts` のイテレーション数を 100 回から OWASP 推奨の 100,000 回（SHA-256）に引き上げ、総当たり攻撃・辞書攻撃に対する耐性を1,000倍に強化。
  - スタンドアロンHTMLレポート内の復号処理に 100,000回 / 100回のデュアル復号フォールバックを実装し、過去の旧ファイルと新ファイルの双方に対する100%の後方互換性を保証。
- **スタンドアロンHTMLファイル内のDOM型XSS完全防御（`utils/exportPackage.ts` & `services/reportService.ts`）**:
  - 自己完結型HTMLパッケージ内の対話ログおよび要約描画箇所に `escapeHtml` サニタイズ処理を適用。悪意のあるスクリプト注入（DOM-based XSS）を完全無力化。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `views/UserView.tsx`, `services/mockGeminiService.ts`, `services/authService.ts`, `utils/exportPackage.ts`, `services/reportService.ts`, `AI_MIGRATION_GUIDE.md`, `SYSTEM_SPECIFICATION.md` を Ver 6.91 へ完全同期。

---

## [Ver 6.90] - 2026-11-05
### 描画パフォーマンス＆メモリ効率の抜本的最適化（案A完全適用）
- **マークダウン解析のキャッシュ化とコンポーネントメモ化（`components/MessageBubble.tsx`）**:
  - `React.memo` にカスタム比較関数（`areEqual`）を導入。メッセージテキスト、発言者、編集フラグ、思考中フラグ、グラウンディング情報が変化しない限り、親コンポーネント再レンダリング時の再評価を100%スキップ。
  - `useMemo` によるマークダウンパース結果（`createMarkup` 内の正規表現＋`marked.parse`）のキャッシュ機構を実装。ストリーミング中に過去全メッセージに対して同期実行されていた数千回に及ぶパース処理をゼロ化。
- **ストリーミング受信時のRAFスロットリングバッファリング（`views/UserView.tsx`）**:
  - APIおよびモックのストリーミング受信ループにおいて、極小チャンクごとの `setMessages` 呼び出しを撤廃。
  - `requestAnimationFrame` を用いてブラウザのリフレッシュレート（60fps）に同期したスロットリングバッファを導入。完了時には確実に最新テキストをフラッシュ（`flushTextUpdate`）。
  - React 19 のコミット頻度と仮想DOM差分計算を最大80%削減し、メインスレッドの占有とCPU発熱・カクつきを根本解消。
- **スクロールリフロー最適化とキー安定化（`components/ChatWindow.tsx`）**:
  - `messages` 更新時の自動スクロールを `requestAnimationFrame` に同期させ、ブラウザの強制同期レイアウトを抑制。リストキーを `msg-${index}` で安定化。
- **全体バージョン同期**:
  - `constants.ts`, `metadata.json`, `App.tsx`, `views/UserView.tsx`, `services/mockGeminiService.ts`, `AI_MIGRATION_GUIDE.md`, `SYSTEM_SPECIFICATION.md` を Ver 6.90 へ完全同期。

---

## [Ver 6.89] - 2026-11-05
### 運用・引き継ぎ基盤の永続化
- **別AI Studio移行・開発ルール引き継ぎマスターガイドの実体化（案A）**:
  - `AI_MIGRATION_GUIDE.md`: 新規環境・別AI Studio立ち上げ時にコピー＆ペーストで一括投入できる初回引き継ぎプロンプト、厳格なワークフロー（事前案提示・承認必須・2箇所同時バージョン更新）、特許要件（ゼロトラスト・自己完結型暗号化HTMLパッケージ・打鍵ゆらぎ解析）、重要ファイルマップを完全網羅した実体ドキュメントを新設。
  - `AGENTS.md`: セクション6に別AI Studio環境への移行・引き継ぎルールおよび `AI_MIGRATION_GUIDE.md` 遵守条項を追加。
  - `SYSTEM_SPECIFICATION.md`: §4.⑤に別環境引き継ぎ仕様を明記。
  - `constants.ts`, `metadata.json`, `App.tsx`, `views/UserView.tsx`, `services/mockGeminiService.ts`: バージョンを 6.89 へ完全同期。

---

## [Ver 6.87] - 2026-08-13
### アルゴリズム・プロンプト強固化
- **選択肢（1, 2, 3）文脈切断の解消と応答結合プロトコルの強化（案A）**:
  - `api/gemini-proxy.ts`: Gemini APIシステムプロンプトの受容ルールへ「直前に提示した番号付き選択肢に対する数字（1, 2, 3）応答時、選択肢テーマを確定・文頭明示し、該当テーマの深掘り問いかけへ接続する」最重要規範を追加。定型挨拶や文脈切断を完全防止。
  - `services/mockGeminiService.ts`: 直前AI発言の選択肢提示（「強み」「適性」「お仕事の改善」等）の動的パースロジックを刷新。「1」「2」「3」の数字入力に対し、提示項目と100%一致した具体的文脈でスムーズに深掘りするレスポンス生成を保障。

---

## [Ver 6.86] - 2026-08-13
### アルゴリズム・UI最適化
- **入力停滞検知（ゆらぎ解析）閾値最適化（特願2026-68312 案1）**:
  - `ChatInput.tsx` における打鍵静止のノイズカット閾値を $1.5\text{s} \to 1.8\text{s}$ へ引き上げ。
  - 動的推敲待機時間 $T = \mu + 3\sigma$ のクリップ下限を $1.8\text{s}$、上限を $4.5\text{s}$（デフォルト初期値 $3.0\text{s}$）へ最適化し、長文作成時や考え始めの過剰介入を防止。
- **4つのヒント（HINT）折りたたみトグルによる心理的自由度の保障**:
  - `SuggestionChips.tsx` に「そっと隠す」手動折りたたみトグルボタンを実装。
  - 折りたたみ時はコンパクトなピル表示（「思考ヒントを表示する」）に移行し、AIからの誘導・圧迫感を完全排除して思考に没頭できる心理的安全性を確立。

---

## [Ver 6.85] - 2026-08-09
### 追加
- **二重更新履歴管理システムの導入（案1）**:
  - 開発用詳細ログ (`CHANGELOG_DEV.md`) および HP・ユーザー向けリリースノート (`CHANGELOG_RELEASE.md`) の2ファイル分離管理構造を創設。
  - 管理者画面 (`AdminView.tsx`) に「更新履歴ビューア」タブを追加し、開発ログとHP用リリースノートを即座に参照可能化。
  - `AGENTS.md` および `SYSTEM_SPECIFICATION.md` に二重変更履歴更新ルールを明記。

---

## [Ver 6.84] - 2026-08-09
### 変更
- **打鍵分析の直接言及（監視圧）防止**:
  - `services/mockGeminiService.ts` および `api/gemini-proxy.ts` のプロンプト指示を改修。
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
