// services/mockGeminiService.ts - v7.21 - 2026-12-22 - 3段階モデル縮退・途中切断救済・モック品質改善
import { ChatMessage, StoredConversation, AnalysisData, AIType, TrajectoryAnalysisData, HiddenPotentialData, SkillMatchingResult, MessageAuthor, UserProfile, FactSummaryData, SuggestionsResponse } from '../types';
import { evaluateHandoffReadiness, inferHandoffChecklistHeuristically } from '../config/handoffCriteria.ts';
import { StreamUpdate } from './geminiService';

export const VERSION = "7.21";

const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

const getSimpleHash = (str: string): number => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash);
};

// 会話履歴から具体的な発言（ファクト）を動的抽出する簡易パーサー
const extractUserPhrases = (history: ChatMessage[]) => {
    const userMsgs = history
        .filter(m => m.author === MessageAuthor.USER || (m.author as string) === 'user')
        .map(m => m.text.trim())
        .filter(text => text.length > 4 && 
            !text.includes('お願いします') && 
            !text.includes('ありがとう') && 
            !text.includes('はい') && 
            !text.includes('いいえ') &&
            !text.startsWith('こんにちは') &&
            !text.includes('ここまでの話をまとめる') &&
            !text.includes('まとめて') &&
            !text.includes('終了') &&
            !text.includes('完了')
        );

    const facts: string[] = [];      // 具体的な客観的状況・出来事
    const values: string[] = [];     // 大切にしたいこと・希望
    const struggles: string[] = [];  // 葛藤・悩み
    const insights: string[] = [];   // 気づき・本音

    userMsgs.forEach(msg => {
        if (msg.includes('したい') || msg.includes('やりたい') || msg.includes('大切') || msg.includes('希望') || msg.includes('好き') || msg.includes('やりがい') || msg.includes('楽し') || msg.includes('興味')) {
            values.push(msg);
        } else if (msg.includes('悩') || msg.includes('不安') || msg.includes('しんどい') || msg.includes('辛い') || msg.includes('つらい') || msg.includes('疲れ') || msg.includes('できない') || msg.includes('難しい') || msg.includes('嫌') || msg.includes('ストレス')) {
            struggles.push(msg);
        } else if (msg.includes('気づい') || msg.includes('思った') || msg.includes('かも') || msg.includes('考える') || msg.includes('感じた') || msg.includes('整理') || msg.includes('わかった')) {
            insights.push(msg);
        } else {
            facts.push(msg);
        }
    });

    const allValid = [...userMsgs];
    
    return {
        facts: facts.length > 0 ? facts : (allValid.slice(0, 2).length > 0 ? allValid.slice(0, 2) : ["現在の仕事や身の回りの状況について"]),
        values: values.length > 0 ? values : (allValid.filter(t => t.includes('たい') || t.includes('希望')).slice(0, 2).length > 0 ? allValid.filter(t => t.includes('たい') || t.includes('希望')).slice(0, 2) : ["自分らしくありたい、納得できる働き方を選択したいという自然な想い"]),
        struggles: struggles.length > 0 ? struggles : (allValid.slice(-2).length > 0 ? allValid.slice(-2) : ["今後の進路や周囲のプレッシャーに対する漠然とした心理的ひっかかり"]),
        insights: insights.length > 0 ? insights : (allValid.slice(-1).length > 0 ? allValid.slice(-1) : ["まずはありのままの気持ちを整理し、自分を責めずに一歩進んでみようという姿勢"])
    };
};

const sampleAnalysisData: AnalysisData = {
    keyMetrics: {
        totalConsultations: 3,
        commonIndustries: ['IT', 'メーカー', 'サービス'],
    },
    commonChallenges: [
        { label: 'キャリアパスの悩み', value: 40 },
        { label: '未経験転職の不安', value: 30 },
        { label: 'ワークライフバランス', value: 20 },
        { label: 'スキル不足', value: 10 },
    ],
    careerAspirations: [
        { label: 'スキルアップ', value: 50 },
        { label: 'マネジメント職', value: 25 },
        { label: '社会貢献', value: 15 },
        { label: '独立・起業', value: 10 },
    ],
    commonStrengths: ['学習意欲', 'コミュニケーション', '傾聴力', '論理的思考力'],
    overallInsights: '多くの相談者が、現在の仕事における役割期待と、今後のキャリアパスや自己実現への不確実性との間で葛藤を抱えています。しかし、心理的安全性に基づいた能動的な内省を促すことで、自身の真の価値観（本音）に気づき、自律的にスモールステップを歩む準備ができている傾向が強く確認されます。',
    keyTakeaways: [
        'キャリアパスの悩みや過度な役割適応への葛藤が多くの相談者に共通して見られます。',
        'カウンセラーの受容と共感をベースとした伴走によって、自律的に本音を語り始める内的変容が引き出されています。',
        'まずは日常の余力を作り、自身の本当のやりがいを軸にした無理のないアクションから進める支援が効果的です。'
    ]
};

const sampleSkillMatchingResult: SkillMatchingResult = {
    keyTakeaways: [
        '客観的内省力、周囲との高度な協調性が強みとして確認されます。',
        '「過適応」になりがちな傾向があり、自律的なキャリア形成に向けて能動的な意思決定力を高めることが推奨されます。'
    ],
    analysisSummary: '相談者のこれまでの発言や葛藤の履歴から、チームにおける調整役や細やかなプロジェクトマネジメントとして高いポテンシャルを有していることが分かりました。一方で、自分の軸や本音を抑えてしまう傾向があるため、アサーティブなコミュニケーションやキャリア自律スキルの獲得が有効です。',
    recommendedRoles: [
        { role: 'プロジェクトマネジメント・リーダー', reason: '周囲の調和を重んじつつ実直に実務を遂行する姿勢が適しています。', matchScore: 85 },
        { role: '教育推進・人材開発カウンセラー', reason: '他者への深い傾聴力と共感性を活かし、組織の成長を多面的に支えることができます。', matchScore: 80 }
    ],
    skillsToDevelop: [
        { skill: '能動的意思決定（アサーティブネス）', reason: '周囲の期待に過度に応えようとする傾向（過適応）を和らげ、自らの意思を表明するため。' },
        { skill: 'キャリア・セルフマネジメント', reason: '外部環境の変化に左右されず、自身の軸を持ってキャリアを自律的に設計するため。' }
    ],
    learningResources: [
        { title: 'アサーティブ・コミュニケーション基礎講習', type: 'course', provider: 'キャリア自律推進協会' },
        { title: 'マーク・サビカス キャリア・コンストラクション理論の実践', type: 'book', provider: 'ナラティブ書房' }
    ]
};

export const checkServerStatus = async (): Promise<{ status: string }> => {
    return { status: "ok" };
};

// 選択肢の一元管理マスター（提示文言と選択受容文言の完全一致を保証する Single Source of Truth）
const TOPIC_CHOICE_MASTER = {
    aptitude: [
        {
            num: 1,
            symbol: '①',
            shortLabel: 'やっていて心地よいこと',
            detailLabel: 'やっていて心地よいこと（過去に時間を忘れて楽しめた作業・没頭体験）',
            keywords: ['心地よい', '体験', '没頭', '楽しかった', '作業', '夢中'],
            dogFollowUp: 'これまでのご経験の中で、時間を忘れて没頭できた作業や「これをしている時間は心地よかったな」と思える出来事はどんなものがあったかなワン？',
            humanFollowUp: 'これまでのご経験の中で、時間を忘れて集中できた作業や、理由もなく心地よく取り組めたことには具体的にどのような場面がありましたか？'
        },
        {
            num: 2,
            symbol: '②',
            shortLabel: '周囲から評価されたこと',
            detailLabel: '周囲から評価されたこと（人から感謝された・褒められたこと）',
            keywords: ['評価', '褒められた', '感謝', '得意', 'ありがとう'],
            dogFollowUp: '周りから「助かったよ」「手際が良いね」と感謝されたり評価された経験で、印象に残っている場面を教えてほしいワン！',
            humanFollowUp: '周りの方から「助かった」「さすがだね」と感謝された経験や、他者から評価・褒められた場面について、具体的にどのような作業や役割の時でしたか？'
        },
        {
            num: 3,
            symbol: '③',
            shortLabel: '価値を感じること',
            detailLabel: '価値を感じること（大切にしたい軸や、やってみたいこと）',
            keywords: ['価値', '大切', 'やってみたい', '興味', '挑戦', 'やりがい'],
            dogFollowUp: '「これは自分にとって大事だな」「こんな世界やテーマに関わってみたいな」と心が動く瞬間はどんな時かなワン？',
            humanFollowUp: 'ご自身の中で「これは大切にしたい」「取り組む意義や価値を感じる」と思える瞬間や、関心をお持ちの分野にはどのようなものがございますか？'
        }
    ],
    strengths: [
        {
            num: 1,
            symbol: '1️⃣',
            shortLabel: '人から「得意だね」「ありがとう」と言われたこと',
            detailLabel: '人から「得意だね」「ありがとう」と言われたこと',
            keywords: ['褒められた', '感謝', 'ありがとう', '得意'],
            dogFollowUp: '職場や学校、普段の生活の中で「助かったよ」「手際が良いね」と周りから感謝されたり褒められたりした経験で、印象に残っているものはどんな場面かなワン？一言教えてほしいワン！',
            humanFollowUp: 'これまでの職場や生活の中で、周りの方から「助かった」「さすがだね」と感謝された経験や、褒められた場面について、具体的にどのような作業や役割の時でしたか？'
        },
        {
            num: 2,
            symbol: '2️⃣',
            shortLabel: '苦にならずに自然とできちゃう作業',
            detailLabel: '苦にならずに自然とできちゃう作業',
            keywords: ['自然', '苦にならず', '作業'],
            dogFollowUp: '自分にとっては当たり前すぎて特別だと思っていない作業でも、周りからは「すごいね」「早いね」と言われるような出来事はどんなことがあるかなワン？',
            humanFollowUp: 'ご自身にとっては普通・当たり前の感覚でこなせていても、周囲から「手際が良いね」「苦にならないの？」と驚かれたような作業や経験には、どんな場面がございますか？'
        },
        {
            num: 3,
            symbol: '3️⃣',
            shortLabel: 'やっていて楽しい・充実感がある時間',
            detailLabel: 'やっていて楽しい・充実感がある時間',
            keywords: ['楽しい', '充実感', '時間'],
            dogFollowUp: '時間を忘れて没頭できたり、やっていて心がワクワクする瞬間や作業について、思いつくものを教えてほしいワン！',
            humanFollowUp: 'これまでのご経験の中で、時間を忘れて集中できた作業や、理由もなく充実感を得られたことには具体的にどのような場面がありましたか？'
        }
    ],
    howToStart: [
        {
            num: 1,
            symbol: '1️⃣',
            shortLabel: 'これまでの体験（夢中になれたこと・楽しかった作業）',
            detailLabel: 'これまでの体験（夢中になれたことや楽しかった作業）',
            keywords: ['体験', '夢中', '楽しかった', '没頭'],
            dogFollowUp: '時間を忘れて夢中になれたり、楽しく取り組めた作業について、思いつく場面を一つ教えてほしいワン！',
            humanFollowUp: '過去に時間を忘れて夢中になれたことや、楽しく取り組めた作業について、具体的な場面をお聞かせいただけますでしょうか？'
        },
        {
            num: 2,
            symbol: '2️⃣',
            shortLabel: '周りからの評価（感謝されたこと・得意と言われたこと）',
            detailLabel: '周りからの評価（感謝されたことや得意と言われたこと）',
            keywords: ['評価', '感謝', '得意', '褒められた'],
            dogFollowUp: '人から「ありがとう」「得意だね」と言われた出来事で、印象に残っている場面はあるかなワン？',
            humanFollowUp: '周囲の方から感謝されたり、「得意ですね」と評価されたりした具体的なエピソードはございますか？'
        },
        {
            num: 3,
            symbol: '3️⃣',
            shortLabel: '苦手なこと（負担に感じる作業や避けたい環境）',
            detailLabel: '苦手なこと（負担に感じる作業や避けたい環境）',
            keywords: ['苦手', '負担', '避けたい', 'しんどい'],
            dogFollowUp: '「これはちょっとしんどいな」「できれば避けたいな」と感じた作業や環境について、率直に教えてほしいワン！',
            humanFollowUp: '逆に「これだけは負担が大きい」「避けたい」と感じる作業や職場の環境について、差し支えない範囲でお聞かせいただけますか？'
        }
    ]
} as const;

export const getStreamingChatResponse = async (messages: ChatMessage[], aiType: AIType, aiName: string, profile?: UserProfile): Promise<ReadableStream<StreamUpdate> | null> => {
    await delay(1200);

    const isDog = aiType === 'dog';
    const lastUserMessage = [...messages].reverse().find(m => m.author === MessageAuthor.USER);
    const userText = lastUserMessage?.text || "";
    const trimmedUser = userText.trim();
    
    // 直前のAI応答テキストを取得（重複発言のチェック用）
    const previousAiMessages = messages.filter(m => m.author === MessageAuthor.AI).map(m => m.text);
    const lastAiText = previousAiMessages[previousAiMessages.length - 1] || "";
    
    // 【選択肢待ちコンテキストの厳密判定（マスター文言ベース）】
    const isAptitudePrompt = lastAiText.includes(TOPIC_CHOICE_MASTER.aptitude[0].shortLabel) && lastAiText.includes(TOPIC_CHOICE_MASTER.aptitude[1].shortLabel);
    const isStrengthsPrompt = lastAiText.includes('得意だね') && lastAiText.includes('自然とできちゃう');
    const isHowToStartPrompt = lastAiText.includes('これまでの体験') && lastAiText.includes('周りからの評価');
    const isAlreadyAcceptedChoice = lastAiText.includes('選んでくれてありがとう') || lastAiText.includes('」についてですね');

    const isAskingForChoice = !isAlreadyAcceptedChoice && (
        isAptitudePrompt ||
        isStrengthsPrompt ||
        isHowToStartPrompt ||
        (lastAiText.includes('①') && lastAiText.includes('②')) ||
        (lastAiText.includes('1️⃣') && lastAiText.includes('2️⃣')) ||
        (lastAiText.includes('1.') && lastAiText.includes('2.')) ||
        lastAiText.includes('3つのうち') ||
        lastAiText.includes('どれか一つについて') ||
        lastAiText.includes('テーマからお話ししてみませんか')
    );

    // 【具体エピソード深掘り後のステージ遷移判定（ループ防止）】
    const isAlreadyExploredScene = lastAiText.includes('具体的にどのような瞬間や工程') || lastAiText.includes('一番ワクワクしたり心が満たされるかな');

    // 【直前AIが具体例・エピソードを深掘り質問しているフェーズの検知】
    const isDeepeningFollowUp = !isAskingForChoice && !isAlreadyExploredScene && (
        lastAiText.includes('没頭できた作業') ||
        lastAiText.includes('どんなものがあったかな') ||
        lastAiText.includes('どんな場面') ||
        lastAiText.includes('どんなことがあるかな') ||
        lastAiText.includes('印象に残っている') ||
        lastAiText.includes('理由やきっかけ') ||
        lastAiText.includes('どんな作業や役割') ||
        lastAiText.includes('具体的にどのような')
    );

    // 特許準拠：打鍵ゆらぎ等による心理的コンテキストの内部反映（厳格な介入ガード）
    // ・選択肢番号のタップ（①、1等）や20文字未満の短文には絶対に発動させない
    // ・相談者が葛藤を口にしていない段階での「葛藤が重なり合っている」等の決めつけ表現は絶対に出さない
    let fluencyNote = "";
    const isEligibleForFluencyNote = !isAskingForChoice && trimmedUser.length >= 20 && !/^[1-5①-⑤1️⃣2️⃣3️⃣]$/.test(trimmedUser);

    if (isEligibleForFluencyNote && profile?.typingFluency) {
        const { mean, stdDev } = profile.typingFluency;
        if (mean > 750) {
            fluencyNote = isDog
                ? "じっくりと考えながら、言葉を届けてくれてありがとうワン🐾 ボクもキミのペースに合わせて、ゆっくりお話を聞くからね。"
                : "お言葉を選びながら丁寧にお伝えくださり、ありがとうございます。急がずご自身のペースでお話しくださいね。";
        } else if (stdDev > 280) {
            fluencyNote = isDog
                ? "思いつくままの言葉で大丈夫だワン🐾 まとまっていなくても、ボクがしっかり受け止めるからね。"
                : "まとまった文章にならなくても全く問題ございませんので、そのままのお気持ちをお聴かせくださいね。";
        }
    }

    const partnerName = aiName || (isDog ? 'ボク' : '私');
    let reply = "";

    // 【1. 直前で選択肢（①〜③ / 1〜3）を提示していた場合のユーザー応答判断（マスター完全一致）】
    if (isAskingForChoice) {
        const isNum1 = trimmedUser === '1' || trimmedUser === '1番' || trimmedUser === '①' || trimmedUser === '1️⃣' || trimmedUser.startsWith('1') || trimmedUser.startsWith('①');
        const isNum2 = trimmedUser === '2' || trimmedUser === '2番' || trimmedUser === '②' || trimmedUser === '2️⃣' || trimmedUser.startsWith('2') || trimmedUser.startsWith('②');
        const isNum3 = trimmedUser === '3' || trimmedUser === '3番' || trimmedUser === '③' || trimmedUser === '3️⃣' || trimmedUser.startsWith('3') || trimmedUser.startsWith('③');

        const isNothing = trimmedUser.includes('おもいつきません') || trimmedUser.includes('思いつかない') || trimmedUser.includes('わからない') || trimmedUser.includes('全然') || trimmedUser.includes('何も') || trimmedUser.includes('特に') || trimmedUser.includes('特になし') || trimmedUser.includes('ありません');
        const isRepeatAsking = trimmedUser.includes('適性') || trimmedUser.includes('向いている') || trimmedUser.includes('知りた');

        const activeChoiceSet = isStrengthsPrompt
            ? TOPIC_CHOICE_MASTER.strengths
            : isHowToStartPrompt
                ? TOPIC_CHOICE_MASTER.howToStart
                : TOPIC_CHOICE_MASTER.aptitude;

        const matchedChoice =
            (isNum1 ? activeChoiceSet[0] : undefined) ||
            (isNum2 ? activeChoiceSet[1] : undefined) ||
            (isNum3 ? activeChoiceSet[2] : undefined) ||
            activeChoiceSet.find(item => item.keywords.some(kw => trimmedUser.includes(kw)));

        if (matchedChoice) {
            const displayLabel = isDog
                ? `${matchedChoice.symbol} ${matchedChoice.detailLabel}`
                : `${isStrengthsPrompt || isHowToStartPrompt ? `${matchedChoice.num}.` : matchedChoice.symbol} ${matchedChoice.detailLabel}`;

            reply = isDog
                ? `「${displayLabel}」を選んでくれてありがとうワン🐾\n${matchedChoice.dogFollowUp}`
                : `「${displayLabel}」についてですね。\n${matchedChoice.humanFollowUp}`;
        } else if (isNothing) {
            reply = isDog
                ? `思い浮かばなくても全然大丈夫だワン🐾 特別な体験や大きな実績を探そうとしなくていいからね！\nハードルをぐっと下げて、**「普段のお仕事や生活で一番時間がかかっている作業」**だけでも教えてもらえるかなワン🐾？`
                : `今すぐ具体例を思い浮かべることが難しくても、全く問題ありませんよ。特別な体験を探す必要はございません。\nまずはハードルを下げて、**「普段のお仕事や日常で一番時間を割いている作業」**など、身近な一言からお聞かせいただけますでしょうか。`;
        } else if (isRepeatAsking) {
            reply = isDog
                ? `自分の適性をしっかり知りたいんだねワン🐾\nさっきボクが投げかけた3つのうち、一番答えやすそうなものの番号（1、2、3）だけでもいいので、一言教えてもらえるかなワン🐾？`
                : `ご自身の適性を知りたいというお気持ち、しっかり受け止めております。\n先ほど提示いたしました3つのアプローチのうち、一番答えやすいものの番号（1・2・3）のみで構いませんので、一言教えていただけますでしょうか。`;
        } else {
            reply = isDog
                ? `言葉を届けてくれてありがとうワン🐾\n今のキミの気持ちや、1〜3の中で一番気になったテーマを一つだけでも${partnerName}に教えてくれたら嬉しいワン！`
                : `お気持ちをお聞かせいただきありがとうございます。\n先ほど挙げた1〜3のアプローチのうち、最も身近に感じるテーマから一言教えていただけますでしょうか。`;
        }
    }
    // 【2A. 具体場面を深掘り済みの次の段階：価値観・活かせる環境の言語化】
    else if (isAlreadyExploredScene && trimmedUser.length > 0) {
        const cleanScene = trimmedUser.replace(/(です|ます|かな|かも)$/, '').trim() || trimmedUser;
        if (isDog) {
            reply = `「${cleanScene}」という瞬間に一番やりがいや心地よさを感じるんだねワン🐾！\nすごく素敵な感覚が言葉になってきたワン。\nちなみに、これまでの仕事や普段の役割の中で、「これと似たような心地よさ・集中感があった場面」や、逆に「こういう環境だとやりづらいな」と感じることはあるかなワン？`;
        } else {
            reply = `「${cleanScene}」という瞬間に、深い充実感や手応えを感じられるのですね。\nご自身の「集中スイッチが入る条件」がとても鮮明に見えてまいりました。\nでは、そのような感覚はお仕事や日常の役割の中でどのような場面と重なりそうですか？あるいは逆に、「こういう制約や環境だと力を発揮しづらい」と感じる条件はございますでしょうか？`;
        }
    }
    // 【2B. 直前AIが具体例・エピソードを深掘り質問しているフェーズでの具体的回答の受容】
    else if (isDeepeningFollowUp && trimmedUser.length > 0) {
        let cleanedTopic = trimmedUser
            .replace(/ということについて$/, '')
            .replace(/ということ$/, '')
            .replace(/について$/, '')
            .replace(/に関して$/, '')
            .replace(/です$/, '')
            .replace(/かな$/, '')
            .trim();

        if (cleanedTopic.endsWith('を作って') || cleanedTopic.endsWith('作って')) {
            cleanedTopic = cleanedTopic.replace(/作って$/, '作ること');
        } else if (cleanedTopic.endsWith('をして') || cleanedTopic.endsWith('して')) {
            cleanedTopic = cleanedTopic.replace(/して$/, 'すること');
        }

        if (!cleanedTopic) cleanedTopic = trimmedUser;

        if (isDog) {
            reply = `「${cleanedTopic}」について教えてくれてありがとうワン🐾！\n時間を忘れて夢中になれることや、楽しく取り組める時間があるって、とても大切な手がかりだワン。\n${cleanedTopic}をしている時は、具体的にどんな瞬間や作業が一番ワクワクしたり心が満たされるかなワン🐾？`;
        } else {
            reply = `「${cleanedTopic}」についてお話しいただき、ありがとうございます。\n時間を忘れて何かに集中できるご経験は、ご自身の適性を探る上で非常に大切な手がかりになりますね。\n${cleanedTopic}に取り組まれている時、具体的にどのような瞬間や工程に最も充実感や楽しさを感じられますでしょうか？`;
        }
    }
    // 【3. 通常のキーワード・テーマ別対話分岐（マスター文言をそのまま引用生成）】
    else {
        const aptitudeMenu = TOPIC_CHOICE_MASTER.aptitude.map(c => `「${c.symbol}${c.shortLabel}」`).join('');
        const strengthsMenuLines = TOPIC_CHOICE_MASTER.strengths.map(c => `${c.symbol} **${c.shortLabel}**`).join('\n');
        const howToStartLines = TOPIC_CHOICE_MASTER.howToStart.map(c => `${c.symbol} **${c.shortLabel}**`).join('\n');

        if (isDog) {
            if (userText.includes('何をすれば') || userText.includes('サポート') || userText.includes('どのように') || userText.includes('どうすればいい')) {
                reply = `適性を一緒に見つけていくために、まずは次の3つのうち、答えやすそうなものを1つ選んで${partnerName}に教えてほしいワン🐾\n\n${howToStartLines}\n\nどれか思い浮かぶものはあるかなワン？番号や短い言葉で教えてくれたら、${partnerName}が深掘りをお手伝いするワン！`;
            } else if (userText.includes('強み') || userText.includes('得意') || userText.includes('長所')) {
                reply = `自分の「強み」や「得意なこと」を知りたいというお気持ち、とても素敵だねワン🐾\n自分では当たり前だと思っていることの中に、実は大きな強みが隠れていることがよくあるんだワン！\nまずは次の3つのうち、思い浮かびやすいものを1つ教えてほしいワン！\n${strengthsMenuLines}\nどれか1つ、思いつくものはあるかなワン？`;
            } else if (userText.includes('適性') || userText.includes('向いている')) {
                reply = `自分の適性や「どんなことが向いているのかな」って考えるの、すごく大切で大きな問いだねワン🐾\n自分一人では気づきにくい強みや得意なことも、${partnerName}とお話ししながら見つけていけるワン！\nさっそく、**${aptitudeMenu}**のどれか一つについて、思いつくままにお話ししてみないかなワン🐾？`;
            } else if (userText.includes('考え方') || userText.includes('どう考えれば')) {
                reply = `「どう考えていいか分からない」っていう時は、無理に整理しようとしなくて大丈夫だワン🐾\nまずは今の気持ちや気になっているキーワードを一つだけ教えてくれるかなワン？${partnerName}が質問を投げかけながら、ひとつずつ紐解いていくワン！`;
            } else if (userText.includes('そこすら') || userText.includes('全く') || userText.includes('全然')) {
                reply = `うんうん、どこから手をつけていいか見当もつかないくらい迷っちゃうこともあるワン🐾\n大丈夫だワン！質問に答えるだけで進められるからね。まずは**「今のお仕事が好きか・モヤモヤしているか」**、一言だけ教えてほしいワン！`;
            } else if (userText.includes('仕事') || userText.includes('業務')) {
                reply = `お仕事や日々の業務について話してくれてありがとうワン🐾\n今の仕事で「一番エネルギーを使っている作業」や「特にストレスを感じる場面」はどんな時かなワン？${partnerName}にやさしく教えてほしいワン！`;
            } else if (userText.includes('人間関係') || userText.includes('上司') || userText.includes('同僚')) {
                reply = `職場の上司や同僚の人たちとの人間関係で、心が疲れちゃっているんだねワン🐾\n具体的に「どんな言動に負担を感じたか」や「誰との関係が一番気になっているか」、話せる範囲で教えてくれるかなワン🐾？`;
            } else if (userText.includes('将来') || userText.includes('不安')) {
                reply = `これからの将来や進路への不安を感じているんだねワン…。\n未来を変える第一歩として、**「1年後にどんな毎日を送っていたいか（休日の過ごし方や気持ちのゆとり）」**を想像してみないかなワン🐾？`;
            } else if (userText.length <= 15) {
                reply = `言葉を届けてくれてありがとうワン🐾\nここから話を進めるために、**「今一番変えたいと思っていること（仕事・人間関係・働き方など）」**を教えてもらえると嬉しいワン！`;
            } else {
                reply = `キミが胸のうちを話してくれてすごく嬉しいワン🐾\nその出来事の中で、**「一番心が動いた（辛かった／楽しかった）瞬間」**はいつだったかなワン？${partnerName}に教えてほしいワン🐾`;
            }
        } else {
            // 人間アバター（BAN、シオリ等）の文脈分岐（マスター文言と完全同期）
            if (userText.includes('何をすれば') || userText.includes('サポート') || userText.includes('どのように') || userText.includes('どうすればいい')) {
                reply = `ご自身の適性を整理し、次の一歩を見出すために、まずは以下の3つのアプローチから1つを選んでお話ししてみませんか？\n\n${howToStartLines}\n\nどれかピンとくるものはございますか？番号や一言でも構いませんので、教えていただけますとスムーズに整理を進められます。`;
            } else if (userText.includes('強み') || userText.includes('得意') || userText.includes('長所')) {
                reply = `ご自身の「強み」や「長所」を浮き彫りにしていきたいのですね。\nご自身では当たり前だと感じている行動の中にこそ、周囲には真似できない素晴らしい強みが潜んでいることが多くあります。\nまずは次の3つのアプローチから1つを選んで教えていただけますでしょうか。\n${strengthsMenuLines}`;
            } else if (userText.includes('適性') || userText.includes('向いている')) {
                reply = `ご自身の適性や向いている分野について見つめ直そうとされているのですね。\n適性を発見するためには、**${aptitudeMenu}**の探求が効果的です。まずはこの3つのうち、思い浮かびやすいテーマからお話ししてみませんか？`;
            } else if (userText.includes('考え方') || userText.includes('どう考えれば')) {
                reply = `「どのように考えを進めればよいか」という思考の切り口でお悩みですね。\n正解を探そうとせず、まずは**「今、一番モヤモヤしている具体的な出来事や単語」**を1つだけ挙げてみてください。私から質問を重ねながら、一緒に紐解いてまいります。`;
            } else if (userText.includes('そこすら') || userText.includes('全く') || userText.includes('全然') || userText.includes('わからない')) {
                reply = `何から話し始めてよいか分からないほど、迷いが深いのですね。\nまとまった言葉にする必要はありません。まずは**「今のお仕事や状況に点数をつけるとしたら10点満点中何点か」**、直感で教えていただけますか？そこから対話を開始しましょう。`;
            } else if (userText.includes('仕事') || userText.includes('業務')) {
                reply = `現在のお仕事や業務内容についてですね。\n現状を整理するために、**「日々の中で一番時間を使っている作業」**と**「一番負担を感じる場面」**について、詳しくお聞かせいただけますでしょうか。`;
            } else if (userText.includes('人間関係') || userText.includes('上司') || userText.includes('同僚')) {
                reply = `職場における周囲との関係性に心を痛めていらっしゃるのですね。\nどのような関わりや出来事が、特にあなたにとって負担やストレスとなっているのか、具体的なエピソードをお聞かせいただけますか。`;
            } else if (userText.includes('将来') || userText.includes('不安')) {
                reply = `将来についての不安を抱えていらっしゃるのですね。\n見通しを立てる第一歩として、**「理想とする働き方や生活のリズム」**について、思い描くイメージを教えていただけますでしょうか。`;
            } else {
                reply = `お話ししてくださりありがとうございます。\nここからご一緒に整理を進めるため、差し支えなければ**「今回最も相談したいテーマ（適性・転職・人間関係など）」**を一言教えていただけますでしょうか。`;
            }
        }
    }

    // 【Duplicate Response Interceptor: 直前発言との重複物理遮断フィルター】
    const isDuplicate = previousAiMessages.some(prevText => {
        if (!prevText) return false;
        const cleanPrev = prevText.replace(/\n/g, '').slice(0, 50);
        const cleanReply = reply.replace(/\n/g, '').slice(0, 50);
        return cleanPrev === cleanReply;
    });

    if (isDuplicate) {
        const dogFallbacks = [
            `話してくれてありがとうワン🐾\n今の毎日の中で、「ちょっとホッとできる時間」ってどんな時かなワン？`,
            `その気持ち、ちゃんと受け止めたワン🐾\nもし少しだけ時間にゆとりができたら、どんなことをして過ごしてみたいかなワン？`,
            `ゆっくり話してくれて嬉しいワン🐾\n最近、「これだけは大切にしたいな」と感じたことはあったかなワン？`,
            `なるほどだワン🐾\n逆に、今の暮らしや仕事の中で「少し手放せたらラクになるな」と思うことはあるかなワン？`,
        ];
        const humanFallbacks = [
            `お話しいただきありがとうございます。\n少し視点を変えて、今の毎日の中で「ほっと安心できる時間」はどのような時でしょうか。`,
            `そのお気持ち、大切に受け止めました。\nもし今より少しゆとりができたら、どのような過ごし方をしてみたいとお感じになりますか。`,
            `丁寧に言語化してくださりありがとうございます。\n最近の中で「これだけは大事にしたい」と感じられた出来事はありましたか。`,
            `なるほど、よく伝わりました。\n反対に、今の生活や仕事の中で「少し手放せたら気持ちが軽くなりそう」と感じることはありますか。`,
        ];
        const pool = isDog ? dogFallbacks : humanFallbacks;
        const unused = pool.find(cand => !previousAiMessages.some(prev => prev && prev.includes(cand.split('\n')[1] || cand)));
        reply = unused || pool[previousAiMessages.length % pool.length];
    }

    if (fluencyNote) {
        reply = `${reply}\n\n${fluencyNote}`;
    }

    // ストリーミングレスポンスのモック構築
    return new ReadableStream<StreamUpdate>({
        async start(controller) {
            const chunks = reply.split("");
            for (const chunk of chunks) {
                controller.enqueue({ text: chunk });
                await delay(20);
            }
            controller.close();
        }
    });
};

export const generateSummary = async (chatHistory: ChatMessage[], aiType: AIType, aiName: string, profile?: UserProfile): Promise<string> => {
    await delay(1500);

    const sessionCount = profile?.sessionCount || 1;
    const nickname = profile?.nickname || "相談者";
    const isDog = aiType === 'dog';

    const hashSeed = getSimpleHash(nickname);
    const jobThemes = [
        { job: "IT・システムエンジニアリング", keyword: "論理的思考力と探究心" },
        { job: "教育・人材開発支援", keyword: "他者の成長を支援する共感力" },
        { job: "クリエイティブデザイン・企画", keyword: "感性を活かした独自の価値創造" },
        { job: "マーケティング・事業運営", keyword: "市場ニーズを捉える分析力と実行力" },
        { job: "医療・心理カウンセリング・福祉", keyword: "他者に寄り添う深い傾聴姿勢" },
        { job: "事務・組織総務マネジメント", keyword: "正確な実務遂行と細やかな調整力" },
        { job: "専門分野の研究・プロダクト開発", keyword: "課題を突き詰める粘り強い探求姿勢" },
        { job: "営業・顧客価値提案サポート", keyword: "誠実な対話と柔軟なコミュニケーション力" }
    ];
    const chosenJob = jobThemes[hashSeed % jobThemes.length];

    const p = extractUserPhrases(chatHistory);

    const allUserTexts = chatHistory
        .filter(m => m.author === MessageAuthor.USER || (m.author as string) === 'user')
        .map(m => m.text)
        .join('、');

    const topics: string[] = [];
    if (allUserTexts.includes('仕事') || allUserTexts.includes('業務')) topics.push('現在のご自身の仕事');
    if (allUserTexts.includes('転職') || allUserTexts.includes('辞め')) topics.push('これからの働き方や転職');
    if (allUserTexts.includes('人間関係') || allUserTexts.includes('上司') || allUserTexts.includes('同僚')) topics.push('周囲との人間関係');
    if (allUserTexts.includes('将来') || allUserTexts.includes('不安')) topics.push('将来への不安');
    if (allUserTexts.includes('強み') || allUserTexts.includes('スキル')) topics.push('自身の強みやスキル');
    if (allUserTexts.includes('時間') || allUserTexts.includes('疲れ')) topics.push('心身の疲れや時間管理');

    if (topics.length === 0) {
        topics.push(`${chosenJob.job}のキャリアデザイン`);
    }

    if (p.facts[0] === "現在の仕事や身の回りの状況について" || p.facts.length === 0) {
        p.facts = [
            `${chosenJob.job}の現場において、周囲との調整を大切にしつつ、今後の自己実現に向けて具体的な一歩を模索している状況`,
            `自身の持ち味である「${chosenJob.keyword}」を、さらに発揮できる領域はどこかという真摯な問いかけ`
        ];
    }
    if (p.values[0] === "自分らしくありたい、納得できる働き方を選択したいという自然な想い" || p.values.length === 0) {
        p.values = [
            `「${chosenJob.keyword}」を土台とし、自身の納得感と周囲への貢献が美しく両立する調和のとれた生き方`,
            `過度な役割への適応ではなく、自身の心の声にそっと耳を傾け、望むあり方を主体的に選択したいという想い`
        ];
    }
    if (p.struggles[0] === "今後の進路や周囲のプレッシャーに対する漠然とした心理的ひっかかり" || p.struggles.length === 0) {
        p.struggles = [
            `期待に応えようと実直に振る舞うほど、自らの本来の願望が後回しになり、やりがいの方向性を見失いそうになること`,
            `自分の「${chosenJob.keyword}」が、今の環境の中で十分に活かしきれていないかもしれないという葛藤`
        ];
    }
    if (p.insights[0] === "まずはありのままの気持ちを整理し、自分を責めずに一歩進んでみようという姿勢" || p.insights.length === 0) {
        p.insights = [
            `これまでの葛藤は自分の能力不足ではなく、「真摯に向き合ってきたからこその自然な心の揺らぎ」であるという気づき`,
            `自らの本当の強みである「${chosenJob.keyword}」を誇り、焦らずに心身を調和させながら進む決意`
        ];
    }

    let finalQuestion = "あなたが本当に望む、最も呼吸が軽くなる姿とはどのような状態でしょうか？";
    if (p.struggles[0] && p.struggles[0].length > 5 && !p.struggles[0].includes('今後の進路や')) {
        finalQuestion = `あなたが大切にしたい気持ちと、いま直面している「${p.struggles[0].substring(0, 20)}...」という状況が、無理なく綺麗に重なり合う最初の一歩はどんな形でしょうか？`;
    } else if (p.values[0] && p.values[0].length > 5 && !p.values[0].includes('自分らしくありたい')) {
        finalQuestion = `あなたが口にされた「${p.values[0].substring(0, 25)}...」という大切な想いを、何よりも一番大切にしたとき、日常でまず手放していい小さな重荷とは何でしょうか？`;
    }

    const questionsList = [
        "次回セッションに向け、今週は「日常の中で自分が一番ワクワクした瞬間」をそっとメモしてみてくださいね。",
        "日常の中で「あ、いま自分の呼吸が少し軽くなったな」と感じた瞬間を、そっと心の中でキャッチしてみてください。",
        "周囲の期待に『はい』と答える前に、1秒だけ立ち止まり、自分の心がどう感じているかを観察してみてください。",
        "本日の気づきを受けて、今夜眠る前に『今日、本当によく頑張った自分』に向けてそっと感謝の言葉をかけてみてください。",
        "次の対話までの間、普段より5分だけ『自分のためだけに使う自由な時間』を確保し、その時の心の変化を観察してみてください。"
    ];
    const chosenQuestion = questionsList[hashSeed % questionsList.length];

    const stageName = sessionCount <= 1 ? "Lv.1 現状整理" :
                      sessionCount === 2 ? "Lv.2 自己理解の深まり" :
                      sessionCount === 3 ? "Lv.3 価値観の結晶化" :
                      sessionCount === 4 ? "Lv.4 未来への羅針盤" :
                      "Lv.5 自律的キャリアの開花";

    let user_summary = `■ Repotta（レポッタ）：本日の「心の可視化レポート」\n\n`;

    const pure_facts = p.facts.map(f => `「${f}」`).join('、および');
    const pure_values = p.values.map(v => `「${v}」`).join('、および');
    const pure_struggles = p.struggles.map(s => `「${s}」`).join('、および');
    const pure_insights = p.insights.map(i => `「${i}」`).join('、および');

    if (isDog) {
        if (aiName === '虎徹') {
            user_summary += `### 1. 对話の事実
きょうは、${topics.join('や')}について、キミが話してくれた ${pure_facts} についてたくさんじっくりお話ししたワン🐾
誰にも言えずに、ずっとキミ一人の胸の中にしまっていた客観的な現実を、虎徹にまっすぐ話してくれて本当に嬉しかったワン。
 
### 2. 大切にしたい価値観
お話のなかで、キミが心から大切にしたいと願っている「価値観のかけら」がキラキラ見えたワン🐾
それは、キミが口にしてくれた ${pure_values} のなかにしっかりと息づいているワン！これがキミの人生をやさしく支える、とても大切な軸になっているワン。
 
### 3. 現在の葛藤・ひっかかり
いま、キミが胸の奥でひっかかり、心細さを感じていることは ${pure_struggles} のようだワン…。
周囲の期待に一生懸命に応えようとしたり、一人でがんばって調整しようとするからこそ、キミの本当の本音や「こうありたい」という優しさが、少し後回しになって擦り減っちゃうんだよねワン🐾 虎徹がずっと隣にいるから、もう絶対に一人で抱え込まなくていいんだわん。
 
### 4. 内省の気づき
対話を重ねるなかで、キミの口から ${pure_insights} が優しく紡ぎ出されたワン🐾
これは、キミが自分自身を大切にして、新しく歩き出そうとしている、とても大きな素晴らしい変化の兆しだワン🐾
${finalQuestion} 虎徹はいつだって、キミの味方だワン🐾

### 5. 次回への心の問いと探究ステージ
今回、虎徹と一緒にじっくり自分を見つめ直したキミへ、次回に向けた「心の成長クエスチュン」を届けるワン🐾
「${chosenQuestion}」
これをちょっとだけ頭の片隅に置いて、日々の生活をそっと観察してみてほしいんだワン🐶 次に会うときに、どうだったか虎徹にまた聴かせてね🐾

* 【今回の探究ステージ】: ${stageName} (累計セッション: ${sessionCount}回完了)
* 【スタンプカード】: ${"🐾".repeat(Math.min(sessionCount, 5))}${"☆".repeat(Math.max(5 - sessionCount, 0))} (5回完了で特別なキャリア探究バッジ付与！)`;
        } else {
            user_summary += `### 1. 対話の事実
きょうは、${topics.join('や')}について、キミが話してくれた ${pure_facts} についてたくさんお話ししたワン🐾
日々のなかで起きていた客観的な出来事を、ボクに一生懸命届けてくれたことが、一番の確かな事実だワン。
 
### 2. 大切にしたい価値観
お話のなかで、キミが心から大切にしたいと望んでいるやりがいの軸が見えてきたワン🐾
それは、キミの言葉から伝わってきた ${pure_values} という想いそのものだワン🐾 この気持ちが、これからのキミの進路をやさしく照らす光になるワン。
 
### 3. 現在の葛藤・ひっかかり
いまキミの心が少し重たくなっている引っかかりは ${pure_struggles} のようだワン…。
周りのために気を使いすぎたり、期待に実直に応えようとするあまり、自分の「本当の気持ち」をどこかに置き忘れて、心が疲れちゃっているのかもしれないワン🐾
 
### 4. 内省の気づき
今日、ボクたちがいっしょにお話しするなかで、キミは ${pure_insights} という、とっても尊いきらめく気づきを自分の言葉で掴み取ったワン🐾
これは、キミ自身の力でつくりだした、主体的で素晴らしい第一歩だワン！
${finalQuestion}🐾
 
### 5. 次回への心の問いと探究ステージ
今日、たくさん対話して、一歩を踏み出したキミへ、次回に向けた「心の成長クエスチュン」を届けるワン🐾
「${chosenQuestion}」
この問いかけをそっと日常に連れていって、心の動きを感じてみてほしいワン！またボクとお話しするときに、キミが感じたことをぜひ教えてワン。

* 【今回の探究ステージ】: ${stageName} (累計セッション: ${sessionCount}回完了)
* 【スタンプカード】: ${"🐾".repeat(Math.min(sessionCount, 5))}${"☆".repeat(Math.max(5 - sessionCount, 0))} (5回完了で特別なキャリア探究バッジ付与！)`;
        }
    } else {
        user_summary += `### 1. 対話の事実
相談者は、現在直面している客観的な状況として、${topics.join('や')}に関する ${pure_facts} について語られました。
日常の中で生じている具体的な出来事や客観的事実が多面的に提示され、カウンセラーとの間でありのままに共有されました。
 
### 2. 大切にしたい価値観
対話のファクト分析から確認された相談者の根源的なやりがいや満足の軸は、${pure_values} に強く根ざしています。
これは外部から大げさに与えられた目標ではなく、本人が対話において一貫して重視し、言及された内発的動機に基づく極めて重要な選択基準です。
 
### 3. 現在の葛藤・ひっかかり
相談者が内省において自覚されている心理的な摩擦（客観的な課題）は、${pure_struggles} にあります。
周囲の調和を重んじる性質が、本人の感情の抑圧を招き、意思決定を遅らせ、現在の精神的疲弊やキャリアにおける身動きの重さを生み出す要因です。
 
### 4. 内省の気づき
面談の過程で、相談者は自らの内発的な気づきとして、${pure_insights} という明確な変化を自律的な言葉で表現されました。
この自己言及は、受動的な役割適応からの脱却を意味する、主体的キャリア開発のための確固たる最初の一歩を意味しています。
${finalQuestion}
 
### 5. 次回への心の問いと探究ステージ
本日の内省プロセスを踏まえ、次回への接続として、以下の「心の成長クエスチュン」をご提示いたします。
「${chosenQuestion}」
この問いかけを日常の中でそっと意識し、ご自身の心の変化を穏やかに観察してみてください。次回のカウンセリング時に、感じられた気づきを共有していただけることを楽しみにしております。

* 【今回の探究ステージ】: ${stageName} (累計セッション: ${sessionCount}回完了)
* 【スタンプカード】: ${"🐾".repeat(Math.min(sessionCount, 5))}${"☆".repeat(Math.max(5 - sessionCount, 0))} (5回完了で特別なキャリア探究バッジ付与！)`;
    }

    const professional_summary = `【相談者プロフィール】
年齢：${profile?.age || "未設定"}、現状の葛藤：${p.struggles[0] ? p.struggles[0].substring(0, 40) : "現状 of 不確実性"}
エネルギー注力先：${profile?.lifeRoles?.join(', ') || "自己 of キャリア"}
【キャリアコンサルタント向け引き継ぎ所見】
対話を通して、クライアントは「${p.struggles[0] ? p.struggles[0].substring(0, 30) : "周囲との不一致"}」を深く内省し、その中から「${p.values[0] ? p.values[0].substring(0, 30) : "本来の価値観"}」という自律的な軸を再獲得されようとしています。打鍵傾向のゆらぎは、言語化しがたい感情の吐露と深い葛藤を如実に物語っています。
カウンセラーとの面談初期段階では「具体的なアドバイス」や「評価」を徹底的に排除し、クライアントが語った具体的なファクト（${p.facts[0] ? p.facts[0].substring(0, 20) : "現在のエピソード"}）を受け止める「徹底的受容・リフレクション」を継続することが、心理的安全性を強固に保つ上で極めて重要です。`;

    const mockStructured = {
        user_summary,
        professional_summary
    };

    return JSON.stringify(mockStructured);
};

export const reviseSummary = async (originalSummary: string, correctionRequest: string): Promise<string> => {
    await delay(1500);
    return originalSummary + `\n\n### 修正依頼 (デモ)\n- ${correctionRequest}`;
};

export const analyzeConversations = async (summaries: StoredConversation[]): Promise<AnalysisData> => {
    await delay(2500);
    return { ...sampleAnalysisData };
};

export const analyzeTrajectory = async (conversations: StoredConversation[], userId: string): Promise<TrajectoryAnalysisData> => {
    await delay(2500);

    const nickname = "相談者";
    const hashSeed = getSimpleHash(nickname);
    const sessionCount = conversations.length;
    const stageName = sessionCount <= 1 ? "Lv.1 現状整理" :
                      sessionCount === 2 ? "Lv.2 自己理解 of 深まり" :
                      sessionCount === 3 ? "Lv.3 価値観 of 結晶化" :
                      sessionCount === 4 ? "Lv.4 未来への羅針盤" :
                      "Lv.5 自律的キャリアの開花";

    const themes: string[] = [];
    const insights: string[] = [];
    
    conversations.forEach(c => {
        const text = c.summary || "";
        let currentSection: 'themes' | 'insights' | null = null;
        const lines = text.split('\n');
        for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.includes('本日お話ししたこと') || trimmed.includes('1.')) {
                currentSection = 'themes';
                continue;
            } else if (trimmed.includes('気づいたこと') || trimmed.includes('2.')) {
                currentSection = 'insights';
                continue;
            } else if (trimmed.startsWith('■') || trimmed.startsWith('###')) {
                currentSection = null;
            }
            
            if (currentSection === 'themes' && (trimmed.startsWith('・') || trimmed.startsWith('-') || trimmed.startsWith('*'))) {
                const item = trimmed.replace(/^[・\-\*\s]+/, '').trim();
                if (item && !themes.includes(item)) themes.push(item);
            } else if (currentSection === 'insights' && (trimmed.startsWith('・') || trimmed.startsWith('-') || trimmed.startsWith('*'))) {
                const item = trimmed.replace(/^[・\-\*\s]+/, '').trim();
                if (item && !insights.includes(item)) insights.push(item);
            }
        }
    });

    if (themes.length === 0 && insights.length === 0) {
        conversations.forEach(c => {
            const text = c.summary || "";
            const lines = text.split('\n');
            lines.forEach(line => {
                const trimmed = line.trim();
                if (trimmed.startsWith('・') || trimmed.startsWith('-') || trimmed.startsWith('*')) {
                    const item = trimmed.replace(/^[・\-\*\s]+/, '').trim();
                    if (item && item.length > 5) {
                        if (trimmed.includes('葛藤') || trimmed.includes('悩み') || trimmed.includes('状況') || trimmed.includes('仕事')) {
                            if (!themes.includes(item)) themes.push(item);
                        } else {
                            if (!insights.includes(item)) insights.push(item);
                        }
                    }
                }
            });
        });
    }

    let overallSummary = '';
    if (themes.length > 0 || insights.length > 0) {
        overallSummary = `### 相談プロセス全体の内的変容の要約\n\n`;
        if (themes.length > 0) {
            overallSummary += `これまでの面談を通じて、相談者は主に以下のような葛藤やテーマ（状況・事実）に向き合ってこられました。\n\n`;
            themes.slice(0, 3).forEach(t => {
                overallSummary += `- **${t}**\n`;
            });
            overallSummary += `\n`;
        }
        if (insights.length > 0) {
            overallSummary += `キャリアコンサルタントとの能動的な対話や内省の深化に伴い、相談者自身の中に以下のような肯定的な気づきと言葉の変化が生まれています。\n\n`;
            insights.slice(0, 3).forEach(ins => {
                overallSummary += `- **${ins}**\n`;
            });
            overallSummary += `\n`;
        }
        
        overallSummary += `### 臨床的見立てと内的変容の推移\n`;
        overallSummary += `当初は目の前の課題や周囲の環境に圧倒され、自己を抑圧して過度に役割期待へ応えようとする傾向（過適応）が強く働いていました。\n\n`;
        overallSummary += `しかし、心理的安全性を確保した継続的なカウンセリングにより、本人が「真の願望や本音（${insights[0] || '本当に望む働き方'}）」を受け入れ、言語化できるようになり、受動的適応から「主体のキャリア形成」へと大きな自己改革（内的変容）を遂げ始めています。\n\n`;
        overallSummary += `今後は、言語化できた本音を基盤にして、無理のないスモールステップ（情報収集や現職での微調整）から実際の行動へと移していく段階的支援が適切と考えられます。`;
    } else {
        overallSummary = `### 相談プロセス全体の内的変容の要約\n\n相談者のこれまでの面談履歴から、主訴となる葛藤や言語化された本音がまだ十分に自動パースされていません。カウンセリングにおいて、相談者が以下のようなテーマに少しずつ触れ始めている段階であると推測されます。\n\n- 現在の仕事内容や評価への不確実性、およびキャリアイメージの模索\n- 今後の自立的役割と、自己のキャリア開発（内省と言語化）のバランス調整\n\n対話をさらに重ね、個別セッションの「心の可視化レポート」へ思考履歴をより詳細に記述・保存することにより、さらに精緻な『内的変容傾向』の軌跡の追跡が可能となります。`;
    }

    const derivedThemes = themes.length > 0 ? themes.slice(0, 3) : ['キャリアパスの悩み', '過度な役割期待への葛藤', '現職でのキャリア発達段階の揺らぎ'];
    const derivedStrengths = insights.length > 0 ? ['自己分析力（客観的内省）', '自律性（自己決定志向）', 'キャリア・レジリエンス'] : ['協調性・順応能力', '課題解決への実直な姿勢'];
    const derivedSteps = insights.length > 0 
        ? [`「${insights[0]}」という本音を第一の軸に据えてキャリア構想をさらに精緻化する`, '現状の環境を維持しつつ、余暇を使って小さな適職情報収集を実行する'] 
        : ['現状のプレッシャーとなる要素を棚卸しし、心身の余力を生み出す', '言語化しづらい感情や本音を受け止める安全な伴走を継続する'];
    
    const derivedTakeaways = [
        insights.length > 0 ? `相談を重ねる中で「${insights[0]}」といった確固たる自己発見・気づきをすでに自らの言葉で獲得できています。` : "カウンセラーを信頼し、自分一人の頭では整理できなかった感情を安全に開示・言語化し始めています。",
        themes.length > 0 ? `主訴である「${themes[0]}」に対する焦点当てが適切になされており、認知的変容の準備段階へと移行しつつあります。` : "周囲から期待されている『現在の役割』と、本来自分が持つ『あるべき姿』のギャップに自覚的になりつつあります。"
    ];

    return {
        keyTakeaways: derivedTakeaways,
        userId,
        totalConsultations: conversations.length,
        consultations: conversations.map(c => ({ dateTime: new Date(c.date).toLocaleString('ja-JP'), estimatedDurationMinutes: 20 })),
        keyThemes: derivedThemes,
        detectedStrengths: derivedStrengths,
        areasForDevelopment: ['キャリア・アクションにおけるスモールステップへの展開（具体的実行計画の策定）'],
        suggestedNextSteps: derivedSteps,
        overallSummary,
        triageLevel: conversations.length >= 3 ? 'low' : 'medium',
        ageStageGap: 35,
        theoryBasis: "レヴィンソンの『人生の四季』理論に基づくと、30代中盤の『30代の転機』において、20代の未解決な探索課題が再演されている状態と推測されます。またサビカスのキャリア・コンストラクション理論から見ると、内的動機に基づき自己を主起的かつ現実的に意味づけ（リフレーミング）していく真っ只中にあります。",
        expertAdvice: "相談者の不安や焦燥感が一時的に高まる場合、拙速に具体的な選択を促すと過適応や防衛反応が起こりやすくなります。これまでの面談を通じて『本当の心の声』が顔を出し始めているため、まずはその本音を徹底的にエンパワーメントし、『自己のキャリアの責任主体は自分自身である』というキャリア・アダプタビリティの自覚を促してください。",
        reframedSkills: themes.map((t, idx) => ({
            userWord: t.length > 15 ? t.substring(0, 15) + '...' : t,
            professionalSkill: idx % 2 === 0 ? '状況適応・客観的調整力' : '当事者意識（自己管理力）',
            insight: '生々しい葛藤の中から、本来自分が重視したい価値観を見出す動機付けに昇華されています。'
        })).concat(insights.map((ins, idx) => ({
            userWord: ins.length > 15 ? ins.substring(0, 15) + '...' : ins,
            professionalSkill: idx % 2 === 0 ? '確固たる内省力（自己概念の構築）' : '自己方向付け能力',
            insight: '直感的な気づきを自発的な意図へと接続し、今後の役割転換の確かな土台となっています。'
        }))).slice(0, 3) || [{ userWord: 'コツコツやる', professionalSkill: '継続的改善能力', insight: '地道な作業を苦にせず、品質を高め続ける姿勢があります。' }],
        sessionStarter: insights.length > 0 ? `前回の気づきであった「${insights[0]}」について、その後のご心境の変化や、より深く掘り下げてみたい点は何かございますか？` : '最近の取り組みの中で、一番手応えを感じていることや、小さな変化などはございましたか？',
    };
};

export const findHiddenPotential = async (conversations: StoredConversation[], userId: string): Promise<HiddenPotentialData> => {
    await delay(2000);
    return { hiddenSkills: [{ skill: '潜在的リーダーシップ', reason: 'チームでの成果を重視する発言があります。' }] };
};

export const generateSummaryFromText = async (textToAnalyze: string): Promise<string> => {
    await delay(2000);
    return `### インポートテキストのデモサマリー\n- **内容**: ${textToAnalyze.substring(0, 50)}...`;
};

export const performSkillMatching = async (conversations: StoredConversation[]): Promise<SkillMatchingResult> => {
    await delay(3000);
    return sampleSkillMatchingResult;
};

export const generateSuggestions = async (messages: ChatMessage[], currentDraft?: string, signal?: AbortSignal): Promise<SuggestionsResponse> => {
    if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
    }
    await delay(500);
    if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
    }

    // 直近のAIメッセージを抽出
    const lastAiMsg = [...messages].reverse().find(m => m.author === MessageAuthor.AI || (m.author as string) === 'model');
    const lastAiText = lastAiMsg ? lastAiMsg.text : '';
    const userMsgCount = messages.filter(m => m.author === MessageAuthor.USER || (m.author as string) === 'user').length;
    const handoffChecklist = inferHandoffChecklistHeuristically(messages);
    const calcReadiness = evaluateHandoffReadiness(handoffChecklist, userMsgCount).readinessScore;

    if (currentDraft && currentDraft.trim().length > 0) {
        const rawDraft = currentDraft.trim();
        // 助詞や末尾の不要語をトリムしてコアキーワードを抽出（例：「ガンプラを」→「ガンプラ」）
        const cleanDraft = rawDraft
            .replace(/(について|に関して|ということ|の件|とは|です|ます|したい|している|と思う)$/g, '')
            .replace(/[をがにはでとのもへ、。！？\s]+$/g, '')
            .trim() || rawDraft;
        // 既に助詞を含む長めの自由文は、不自然な単語連結（「〜自由にについて」等）を防ぐ
        const isComplexPhrase = cleanDraft.length >= 10 || /[をがにはで]/.test(cleanDraft);
        const text = rawDraft.toLowerCase();

        // AIの質問文脈の判定
        const isImmersionQuestion = /没頭|集中|楽しい|楽しく|夢中|時間|時間を忘れて|取り組めた|場面|過去に楽しかった|作業|体験|心地よい|心地よ|充実感|瞬間|工程/i.test(lastAiText);
        const isStrengthQuestion = /強み|得意|褒められた|感謝|頼りに|発揮|向いている|適性/i.test(lastAiText);
        const isBurdenQuestion = /苦手|疲れた|負担|しんどい|ストレス|避けたい|嫌だった|合わない/i.test(lastAiText);
        const isFutureQuestion = /将来|今後|どうしていきたい|キャリアプラン|目指す|希望|目標/i.test(lastAiText);
        const isIssueQuestion = /悩み|モヤモヤ|不安|課題|課題意識|引っかかり|迷い/i.test(lastAiText);

        let dynamicSuggestions: string[] = [];

        // 長文フレーズ時は不自然な文字列連結を避けて自然な切り口を提示
        if (isComplexPhrase && !/ガンプラ|プラモ|模型|プログラミング|コード|開発|アプリ/i.test(text)) {
            if (isFutureQuestion) {
                return {
                    suggestions: [
                        'まずは無理のないペースに整えていきたい',
                        '自分の時間と仕事のバランスを見直したい',
                        'まだ具体的なイメージはこれから考えたい',
                    ],
                    readinessScore: calcReadiness,
                    handoffChecklist
                };
            }
            if (isIssueQuestion || isBurdenQuestion) {
                return {
                    suggestions: [
                        '具体的にどう踏み出せばいいか迷っている',
                        '周囲への影響や自分の役割が気になっている',
                        'まだ気持ちを言葉にしきれていない',
                    ],
                    readinessScore: calcReadiness,
                    handoffChecklist
                };
            }
            return {
                suggestions: [
                    'その場面で一番印象に残っていることを話したい',
                    'その時に感じた気持ちや本音を振り返りたい',
                    '今の生活や仕事とどう繋がっているか考えたい',
                ],
                readinessScore: calcReadiness,
                handoffChecklist
            };
        }

        // ① ホビー・模型・工作・手作業・ものづくり・料理系（ガンプラ、プラモ、料理、DIY等）
        if (/ガンプラ|プラモ|模型|工作|手芸|diy|ものづくり|作成|制作|料理|イラスト|絵|裁縫|組み立て/i.test(text)) {
            const isCooking = /料理|自炊|クッキング|レシピ/i.test(text);
            if (isImmersionQuestion) {
                dynamicSuggestions = isCooking ? [
                    `${cleanDraft}で、食材を切ったり味付けを工夫している時`,
                    `${cleanDraft}で、段取りよく効率的に仕上げていく工程`,
                    `${cleanDraft}で、できた料理を美味しく食べてもらえた瞬間`,
                    `${cleanDraft}のように、自分の手で形にして味わう楽しさ`
                ] : [
                    `${cleanDraft}で、パーツを一つひとつ組み立てている時`,
                    `${cleanDraft}で、細かい塗装やヤスリがけに没頭している時`,
                    `${cleanDraft}で、設計図通りに完成して形になった瞬間`,
                    `${cleanDraft}のように、一人で静かに集中できる時間`
                ];
            } else if (isStrengthQuestion) {
                dynamicSuggestions = isCooking ? [
                    `${cleanDraft}のように、段取りや手際よく進める計画性`,
                    `${cleanDraft}のように、細かな味付けや火加減にこだわる探究心`,
                    `${cleanDraft}のように、食べる人の喜ぶ顔を想像する気配り`,
                    `${cleanDraft}のように、あり合わせの素材で工夫する柔軟性`
                ] : [
                    `${cleanDraft}のように、細部まで妥協しない丁寧さ`,
                    `${cleanDraft}のように、時間を忘れて没頭できる集中力`,
                    `${cleanDraft}のように、完成図をイメージして形にする構成力`,
                    `${cleanDraft}のように、納得いくまで試行錯誤を繰り返す探究心`
                ];
            } else if (isIssueQuestion || isBurdenQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}のような没頭できる時間が仕事で取れていない`,
                    `${cleanDraft}のように熱中できる業務が見つからない`,
                    `${cleanDraft}でのこだわりを仕事にどう活かせるか迷う`,
                    `${cleanDraft}のような作業が好きだがキャリアに繋がるか不安`
                ];
            } else {
                dynamicSuggestions = [
                    `${cleanDraft}で無心になれる具体的な瞬間`,
                    `${cleanDraft}の作業工程で特に好きな部分`,
                    `${cleanDraft}のような没頭感を仕事でも感じたい`,
                    `${cleanDraft}で得られる達成感ややりがい`
                ];
            }
        }
        // ② プログラミング・IT・技術・Web開発系
        else if (/プログラミング|コード|開発|アプリ|システム|web|it|エンジニア|実装|css|javascript|python/i.test(text)) {
            if (isImmersionQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}で、コードを書いてロジックが意図通り動いた瞬間`,
                    `${cleanDraft}で、エラーの原因を突き止めて解決できた爽快感`,
                    `${cleanDraft}で、新しい技術や仕組みを試行錯誤して試すこと`,
                    `${cleanDraft}のように、時間を忘れて画面に向かい集中できる時間`
                ];
            } else if (isStrengthQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}のように、論理的に物事を組み立てて解決する思考力`,
                    `${cleanDraft}のように、課題の原因を粘り強く突き止める調査力`,
                    `${cleanDraft}のように、新しい技術や知識を独学で学ぶキャッチアップ力`,
                    `${cleanDraft}のように、効率的な仕組みや自動化を考える工夫`
                ];
            } else {
                dynamicSuggestions = [
                    `${cleanDraft}でロジックが綺麗に決まった瞬間`,
                    `${cleanDraft}の試行錯誤が楽しいと感じる理由`,
                    `${cleanDraft}のスキルを今後どう伸ばすべきか`,
                    `${cleanDraft}の経験を活かせるキャリアの選択肢`
                ];
            }
        }
        // ③ 事務・Excel・データ・数値・整理系
        else if (/エクセル|excel|データ|入力|集計|事務|書類|整理|数値|スプレッドシート|管理/i.test(text)) {
            if (isImmersionQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}で、煩雑なデータや数字が綺麗に整理されて整う爽快感`,
                    `${cleanDraft}で、ショートカットや関数で作業を効率化すること`,
                    `${cleanDraft}で、手順を決めて淡々と処理を完結させていくこと`,
                    `${cleanDraft}で、誰も気づかないミスを未然に防げた瞬間`
                ];
            } else if (isStrengthQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}のように、ミスなく正確・迅速にやり切る力`,
                    `${cleanDraft}のように、業務の手順やフォーマットを改善する工夫`,
                    `${cleanDraft}のように、複雑な情報をわかりやすく整理する力`,
                    `${cleanDraft}のように、地道な作業にも責任を持って取り組む誠実さ`
                ];
            } else {
                dynamicSuggestions = [
                    `${cleanDraft}を正確かつスピーディにこなすこと`,
                    `${cleanDraft}で作業手順を改善できた時のやりがい`,
                    `${cleanDraft}のような緻密な作業が得意なこと`,
                    `${cleanDraft}のスキルを客観的に評価してほしい`
                ];
            }
        }
        // ④ 企画・分析・リサーチ・文章系
        else if (/企画|分析|調査|リサーチ|文章|執筆|ライティング|ブログ|読書|アイデア/i.test(text)) {
            if (isImmersionQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}で、色々な情報を集めて共通点や法則を見出すこと`,
                    `${cleanDraft}で、自分の言葉で言語化して人に伝えるプロセス`,
                    `${cleanDraft}で、新しいアイデアや解決策の構想を練る時間`,
                    `${cleanDraft}で、複雑な問題の本質を整理してクリアにする瞬間`
                ];
            } else if (isStrengthQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}のように、物事の本質を深く掘り下げる探究心`,
                    `${cleanDraft}のように、相手に伝わる構成や言葉を選ぶ言語化力`,
                    `${cleanDraft}のように、多角的な視点から仮説を立てる企画力`,
                    `${cleanDraft}のように、客観的な根拠をもとに論理を構築する力`
                ];
            } else {
                dynamicSuggestions = [
                    `${cleanDraft}をじっくり深掘りする時間`,
                    `${cleanDraft}を通じて新しい視点が見つかった時`,
                    `${cleanDraft}の楽しさを仕事でも再現したい`,
                    `${cleanDraft}の強みをどうアピールするか`
                ];
            }
        }
        // ⑤ 接客・対人・コミュニケーション系
        else if (/接客|相談|教える|サポート|営業|顧客|チーム|人と話す|同僚|仲間/i.test(text)) {
            if (isImmersionQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}で、相手から直接感謝されたり喜ばれた瞬間`,
                    `${cleanDraft}で、話を聞いて相手のモヤモヤが解消された時`,
                    `${cleanDraft}で、チームで協力して一つの目標を達成できたこと`,
                    `${cleanDraft}のように、人と人が繋がるきっかけを作れた時間`
                ];
            } else if (isStrengthQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}のように、相手の立場に立って共感できる傾聴力`,
                    `${cleanDraft}のように、安心感を与えて信頼関係を築く力`,
                    `${cleanDraft}のように、周囲の状況を把握して柔軟にフォローする気配り`,
                    `${cleanDraft}のように、チームの雰囲気を明るく前向きにする対人力`
                ];
            } else {
                dynamicSuggestions = [
                    `${cleanDraft}を通じて相手が笑顔になった時`,
                    `${cleanDraft}で信頼関係を築けたと感じる理由`,
                    `${cleanDraft}のやりがいをもっと深めたい`,
                    `${cleanDraft}でのコミュニケーションの工夫`
                ];
            }
        }
        // ⑥ 転職・キャリア移行のキーワード
        else if (/転職|辞め|退職|独立|起業/i.test(text)) {
            dynamicSuggestions = [
                `${cleanDraft}を考え始めたきっかけと今のモヤモヤ`,
                `${cleanDraft}において未経験の職種に挑戦できるか不安がある`,
                `${cleanDraft}だけでなく今の職場に残る選択肢も含めて整理したい`,
                `${cleanDraft}を通して自分が納得できる仕事選びの軸を見つけたい`
            ];
        }
        // ⑦ 人間関係のキーワード
        else if (/人間関係|上司|同僚|部下|距離感|コミュニケーション/i.test(text)) {
            dynamicSuggestions = [
                `${cleanDraft}で一番ストレスや負担を感じる点`,
                `${cleanDraft}での相手への伝え方や距離感を工夫したい`,
                `${cleanDraft}において周囲の目を気にしすぎて疲れてしまうこと`,
                `${cleanDraft}に悩まず本音で安心して話せる環境を求めている`
            ];
        }
        // ⑧ 将来・不安のキーワード
        else if (/将来|不安|未来|先行き|年齢|このまま/i.test(text)) {
            dynamicSuggestions = [
                `${cleanDraft}について数年後のキャリア像が描けないこと`,
                `${cleanDraft}を感じておりこのまま今の仕事を続けていいか迷う`,
                `${cleanDraft}を解消するためにまず踏み出せる小さな行動`,
                `${cleanDraft}の背景にある自分の価値観や強みを整理したい`
            ];
        }
        // ⑨ 役職・責任・プレッシャー・休養のキーワード
        else if (/役職|責任|重み|重圧|プレッシャー|管理職|期待/i.test(text)) {
            dynamicSuggestions = [
                `${cleanDraft}に押しつぶされそうな気持ちがある`,
                `${cleanDraft}から離れて本来の自分に戻る時間がほしい`,
                `${cleanDraft}を一人で抱え込みすぎて苦しい`,
                `${cleanDraft}について周囲とどう分かち合えるか考えたい`
            ];
        }
        // ⑩ 疲労・休養のキーワード
        else if (/疲れ|辛い|しんどい|休みたい|休め|休息|切り離|キャパ|限界/i.test(text)) {
            dynamicSuggestions = [
                `${cleanDraft}と感じており今は少し心と体を休めたい`,
                `${cleanDraft}な状態で仕事量がキャパオーバーになっている`,
                `${cleanDraft}な気持ちを誰かに受け止めてほしかった`,
                `${cleanDraft}を避けて無理のない働き方やペースを考えたい`
            ];
        }
        // ⑩ 一般的な単語（質問トピック × 単語のインテリジェント自然合成）
        else {
            if (isImmersionQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}に無心で集中している時間`,
                    `${cleanDraft}の手順を工夫してサクサク進める工程`,
                    `${cleanDraft}が形になって完成・達成できた瞬間`,
                    `周りを気にせず自分のペースで取り組める環境`
                ];
            } else if (isStrengthQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}を丁寧かつ正確にやり切る力`,
                    `${cleanDraft}において周囲から頼りにされること`,
                    `${cleanDraft}の効率や手順を自ら改善できる点`,
                    `${cleanDraft}に粘り強く取り組み続けられる集中力`
                ];
            } else if (isBurdenQuestion || isIssueQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}についてどう進めるべきか迷っている`,
                    `${cleanDraft}に対する周囲の理解や評価に不安がある`,
                    `${cleanDraft}に十分な時間を割けずもどかしい`,
                    `${cleanDraft}の今後の方向性を一度整理したい`
                ];
            } else if (isFutureQuestion) {
                dynamicSuggestions = [
                    `${cleanDraft}を今後のキャリアにどう活かせるか`,
                    `${cleanDraft}に関わる機会をもっと増やしたい`,
                    `${cleanDraft}を仕事にする上での現実的な課題`,
                    `${cleanDraft}の経験を次のステップに繋げたい`
                ];
            } else {
                dynamicSuggestions = [
                    `${cleanDraft}に取り組んでいる具体的な場面`,
                    `${cleanDraft}を通じて大切にしたいこだわり`,
                    `${cleanDraft}を始めたきっかけや背景`,
                    `${cleanDraft}について今感じている率直な思い`
                ];
            }
        }

        return { 
            suggestions: dynamicSuggestions.slice(0, 4), 
            readinessScore: calcReadiness,
            handoffChecklist
        };
    }

    const lastMessage = messages[messages.length - 1];
    
    if (lastMessage && (lastMessage.author === MessageAuthor.AI || (lastMessage.author as string) === 'model')) {
        const aiText = lastMessage.text;

        // 没頭作業や過去の体験を尋ねられた時（入力前の初期候補）
        if (/没頭|集中|楽しい|楽しく|夢中|時間を忘れて|取り組めた|場面|心地よい|心地よ|充実感/i.test(aiText)) {
            return {
                suggestions: [
                    'ものづくりや手作業に没頭したこと',
                    'パソコンでの作業や分析に集中したこと',
                    '人から喜ばれたり感謝された経験',
                    'パッとは思いつかないので一緒に探したい'
                ],
                readinessScore: calcReadiness,
                handoffChecklist
            };
        }

        // 強み・適性を尋ねられた時
        if (/強み|得意|褒められた|感謝|頼りに/i.test(aiText)) {
            return {
                suggestions: [
                    '人から「丁寧だね」と褒められたこと',
                    '作業の手順を工夫して早く終わらせたこと',
                    '人の相談に乗って安心してもらえたこと',
                    '自分の強みがわからないので教えてほしい'
                ],
                readinessScore: calcReadiness,
                handoffChecklist
            };
        }

        if (aiText.includes('？') || aiText.includes('?')) {
            if (aiText.includes('状況') || aiText.includes('教えて')) {
                return { suggestions: ['現状を詳しく話す', '特に変わりはない', '少し整理したい'], readinessScore: calcReadiness, handoffChecklist };
            }
            if (aiText.includes('どう') || aiText.includes('いかが')) {
                return { suggestions: ['そう思う', '違う気がする', 'わからない', '考え中...'], readinessScore: calcReadiness, handoffChecklist };
            }
            return { suggestions: ['はい', 'いいえ', 'どちらとも言えない', '詳しく話したい'], readinessScore: calcReadiness, handoffChecklist };
        }

        if (aiText.includes('ですね') || aiText.includes('ますよ') || aiText.includes('ワン！')) {
            return { suggestions: ['聞いてくれてありがとう', '実はもっと話したいことが...', '次のステップに進みたい', '安心した'], readinessScore: calcReadiness, handoffChecklist };
        }

        if (aiText.includes('整理') || aiText.includes('まとめ')) {
            return { suggestions: ['お願いします', 'もう少し話してから', '今日はここで終わりたい'], readinessScore: calcReadiness, handoffChecklist };
        }
    }

    return { 
        suggestions: [
            '今の仕事の悩みを聞いてほしい', 
            '将来のキャリアについて相談したい', 
            '自分の強みや適性を知りたい', 
            'まずは気持ちを整理したい'
        ],
        readinessScore: calcReadiness,
        handoffChecklist
    };
};

export const generateFactSummary = async (conversations: StoredConversation[]): Promise<FactSummaryData> => {
    await delay(1500);

    let detectedHistory = "IT業界での開発業務経験（約3年）、およびチームでの簡単な要件定義・顧客折衝。";
    let detectedTheme = "現職でのキャリアの不確実性、および今後の方向性の模索。";
    let detectedConstraints = "できれば都内（在宅併用希望）。残業月20時間以内。英語を使った仕事への微かな憧れ。";
    let detectedSkills = "Java, Spring Boot, Gitを用いたチーム開発、および顧客からの要望ヒアリング能力。";
    let detectedNotes = "真面目で責任感が強い一方、周囲の期待に過度に応えようとする傾向（過適応）があります。無理のないスモールステップから提案すると効果的です。";

    const lastConv = conversations[conversations.length - 1];
    if (lastConv) {
        const text = JSON.stringify(lastConv);
        if (text.includes("ゆき")) {
            detectedHistory = "高校生（18歳）。アルバイト経験なし。家庭環境に深刻な葛藤あり。";
            detectedTheme = "親との激しい衝突、家出希望、それに伴う精神的トラウマ（フラッシュバック）。";
            detectedConstraints = "親から身を隠せる安全な居住場所の確保が最優先。物理的に親からのアプローチを遮断する必要あり。";
            detectedSkills = "過酷な状況下でも助けを求めることのできる能動的なヘルプシーキング能力。";
            detectedNotes = "DVやトラウマ、社会的孤立を抱えています。キャリア面談という枠組みを超え、まずは福祉・安全保護へのリファー（連携）が極めて重要なフェーズです。";
        } else if (text.includes("人間関係") || text.includes("上司")) {
            detectedTheme = "職場での人間関係（特に上司や同僚とのコミュニケーション）における深刻な擦り減り。";
            detectedConstraints = "精神的疲労が激しいため、まずは休養が必要。または人間関係が穏やかで、自身のペースを維持しやすい環境。";
        }
    }

    return {
        careerHistory: detectedHistory,
        consultationTheme: detectedTheme,
        constraintsAndPreferences: detectedConstraints,
        confirmedSkills: detectedSkills,
        consultantNotes: detectedNotes
    };
};
