// services/mockGeminiService.ts - v6.75 - 2026-07-06 - キャリア自律成熟度フェーズ＆内省バランス指標への刷新と構文エラーの解消
import { ChatMessage, StoredConversation, AnalysisData, AIType, TrajectoryAnalysisData, HiddenPotentialData, SkillMatchingResult, MessageAuthor, UserProfile, FactSummaryData } from '../types';
import { StreamUpdate } from './geminiService';

export const VERSION = "6.75";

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

export const getStreamingChatResponse = async (messages: ChatMessage[], aiType: AIType, aiName: string, profile?: UserProfile): Promise<ReadableStream<StreamUpdate> | null> => {
    await delay(1200);

    const isDog = aiType === 'dog';
    const lastUserMessage = [...messages].reverse().find(m => m.author === MessageAuthor.USER);
    const userText = lastUserMessage?.text || "";
    
    // 特許準拠：打鍵リズムによる心理的コンテキストの抽出・動的反映
    let fluencyNote = "";
    if (profile?.typingFluency) {
        const { mean, stdDev } = profile.typingFluency;
        if (mean > 600) {
            fluencyNote = isDog 
                ? "キミがいろいろと考えながら、ゆっくり一生懸命、この言葉を紡いでくれたことがすごく伝わってくるわん🐾 だから、ボクもキミのそのスピードに寄り添って、ゆっくりお話を聞くワン。" 
                : "一言一言、とてもゆっくりと時間をかけて言葉を紡いでくださいましたね。それだけ心の中で、言葉になりきらない大切な想いや迷いと丁寧に向き合っていらっしゃるのだとお察しいたします。";
        } else if (stdDev > 200) {
            fluencyNote = isDog 
                ? "なんだかキミのキーボードのリズムに、いろんな感情や葛藤がギュッと詰まっている気がしたワン🐾 焦らなくて大丈夫だワン。キミの隣で同じ気持ちでいるワン！" 
                : "打鍵の間隔に大きな動きや不規則さが見受けられますね。内面で強いお気持ちや、相反する葛藤が激しく渦巻いていらっしゃるのではないでしょうか。どう思われても大丈夫ですので、そのまま吐き出してくださいね。";
        }
    }

    let reply = "";
    if (isDog) {
        if (userText.includes('仕事') || userText.includes('業務')) {
            reply = `キミが話してくれた「仕事」や日々の業務について、一生懸命がんばっているのが伝わってきたワン🐾\n具体的にどんなお仕事をしていて、どんな状況なのか、虎徹にやさしく教えてほしいワン！`;
        } else if (userText.includes('人間関係') || userText.includes('上司') || userText.includes('同僚')) {
            reply = `職場の上司や同僚の人たちとの人間関係で、ちょっと心がひっかかっちゃっているんだねワン🐾\nキミは周りのためにいっぱいいっぱい気を遣ってがんばる優しい子だからこそ、疲れちゃうんだよねワン。どんなことがあったのか、虎徹がぜんぶ聞くワン🐾`;
        } else if (userText.includes('将来') || userText.includes('不安')) {
            reply = `これからの将来や進路への不安で、心がちょっと細くなっちゃっているんだねワン…。\n悩むということは、キミが「もっと自分らしく歩きたい」って願っている、とっても素敵なことなんだワン🐾\n焦らなくていいから、いま感じていること、ボクにそっと話してみてほしいワン。`;
        } else if (userText.includes('転職') || userText.includes('辞め')) {
            reply = `「転職」や「今の職場を辞めること」について悩んでいるんだねワン。今の仕事を離れて新しい道に行くのは、すごく勇気がいるし、不安になるのも当然だワン！\nキミがそうやってこれからの働き方を真剣に考え始めたのは、キミがもっと素敵に輝ける場所を見つけたいっていうワクワクのサインかもしれないワン 🐾\n今の職場で「ここがちょっとしんどいな…」と感じることや、新しく挑戦してみたいこと、もっとお話しできる範囲で聞かせてほしいワン！`;
        } else {
            reply = `キミが届けてくれた「${userText}」という言葉、ボクの大きなお耳でしっかりキャッチしたワン🐾\nそこにはキミのどんな想いや、日々の出来事があったのかなワン？虎徹にゆっくり、キミのペースで教えてほしいワン🐾`;
        }
    } else {
        if (userText.includes('仕事') || userText.includes('業務')) {
            reply = `現在のお仕事の内容や、日々の業務についてですね。大変ななかで、ご自身の現状を客観的にお話しいただきありがとうございます。\nどのような具体的な状況のなかで、どのようなひっかかりが生じているのか、よろしければ詳しくお話しいただけますでしょうか。`;
        } else if (userText.includes('人間関係') || userText.includes('上司') || userText.includes('同僚')) {
            reply = `職場における周囲との関係性、特に上司や同僚の方々との間で生じる人間関係に、大きく心を痛めていらっしゃるのですね。\n日々の業務を実直に進めてこられた一方で、周囲への配慮を重ね、自らの本音や本当に望む姿を抑えて調整役に回ることが多かったのではないでしょうか。\nこれまでの関わりの中で、特にご自身にとって大きな摩擦やひっかかりとなった具体的な状況について、よろしければお話しいただけますか。`;
        } else if (userText.includes('将来') || userText.includes('不安')) {
            reply = `将来についての不安を、心の中で静かに、かつ深く抱えていらっしゃるのですね。\n今後の進路やご自身のあり方が明確に見通せないことによる、心細さや焦りのような感覚があるのかもしれません。\nしかし、そのような不安は、ご自身がこれからのキャリアや人生に対して、非常に真摯かつ主体的に向き合っていこうとする強い意欲の現れでもあります。\nまずはその不安をありのままに受け止めながら、今のご自身にとって「最も自然体で呼吸が軽くなる姿」とはどんな状態か、一緒に対話を重ねていきましょう。`;
        } else if (userText.includes('転職') || userText.includes('辞め')) {
            reply = `「転職」や「今の職場を辞めること」について、心境の変化や葛藤が生じていらっしゃるのですね。\nこれまで懸命に取り組んでこられたからこそ、歩みを止めて次の一歩を模索することに、真剣な迷いや不安を感じるのだと思います。\n今の仕事を離れようと思われたのには、具体的にどのような背景やこれまでの「違和感」があったのでしょうか。まずはそのきっかけとなる出来事など、話しやすいところから教えていただけますか。`;
        } else {
            reply = `あなたが本日伝えてくださった「${userText}」という言葉に、しっかりと耳を傾けております。\nご自身にとって、そのテーマや言葉は、これまでのキャリアや日々の生活の中で、どのような重みや意味を持っていらっしゃるのでしょうか。\n差し支えのない範囲で、そこに関わる具体的な出来事や、その時に感じられたお気持ちについて、あなたのペースでじっくりと語ってみてください。`;
        }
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

export const generateSuggestions = async (messages: ChatMessage[], currentDraft?: string): Promise<{ suggestions: string[], readinessScore: number }> => {
    await delay(600);

    if (currentDraft && currentDraft.trim().length > 0) {
        const text = currentDraft.toLowerCase();
        let dynamicSuggestions: string[] = [];

        if (text.includes('転職') || text.includes('辞め')) {
            dynamicSuggestions = ['転職のタイミングについて', '未経験の職種への挑戦', '今の職場に残るメリット', '退職を伝えるのが怖い'];
        } else if (text.includes('人間関係') || text.includes('上司') || text.includes('同僚')) {
            dynamicSuggestions = ['上司との距離感について', '伝え方を工夫したい', '環境を変えるべきか', 'ストレス発散の方法'];
        } else if (text.includes('将来') || text.includes('不安') || text.includes('未来')) {
            dynamicSuggestions = ['5年後のイメージがない', 'このままでいいのか不安', 'キャリアプランの作り方', 'まずは短期的な目標から'];
        } else if (text.includes('強み') || text.includes('スキル') || text.includes('得意')) {
            dynamicSuggestions = ['自分の強みが見つからない', 'ポータブルスキルの棚卸し', '客観的な評価が知りたい', '資格取得は必要？'];
        } else if (text.includes('疲れ') || text.includes('辛い') || text.includes('しんどい')) {
            dynamicSuggestions = ['少し休みたい気持ちがある', '誰かに聞いてほしかった', 'リフレッシュの方法', '仕事量の調整について'];
        } else if (text.includes('余計') || text.includes('無駄')) {
            dynamicSuggestions = ['余計な仕事が多すぎる', '無駄な会議を減らしたい', '効率的に働きたい', '断り方を知りたい'];
        } else if (text.includes('給料') || text.includes('年収') || text.includes('金')) {
            dynamicSuggestions = ['給料への不満がある', '評価制度に納得できない', '年収アップの方法', '副業について'];
        } else {
            dynamicSuggestions = [
                `${currentDraft}ということについて`,
                `${currentDraft}と感じる理由`,
                `具体的には...`,
                `話せてすっきりした`
            ];
        }
        return { suggestions: dynamicSuggestions, readinessScore: 0.5 };
    }

    const lastMessage = messages[messages.length - 1];
    
    if (lastMessage && lastMessage.author === MessageAuthor.AI) {
        const aiText = lastMessage.text;

        if (aiText.includes('？') || aiText.includes('?')) {
            if (aiText.includes('状況') || aiText.includes('教えて')) {
                return { suggestions: ['現状を詳しく話す', '特に変わりはない', '少し整理したい'], readinessScore: 0.5 };
            }
            if (aiText.includes('どう') || aiText.includes('いかが')) {
                return { suggestions: ['そう思う', '違う気がする', 'わからない', '考え中...'], readinessScore: 0.5 };
            }
            return { suggestions: ['はい', 'いいえ', 'どちらとも言えない', '詳しく話したい'], readinessScore: 0.5 };
        }

        if (aiText.includes('ですね') || aiText.includes('ますよ') || aiText.includes('ワン！')) {
            return { suggestions: ['聞いてくれてありがとう', '実はもっと話したいことが...', '次のステップに進みたい', '安心した'], readinessScore: 0.5 };
        }

        if (aiText.includes('整理') || aiText.includes('まとめ')) {
            return { suggestions: ['お願いします', 'もう少し話してから', '今日はここで終わりたい'], readinessScore: 0.5 };
        }
    }

    return { 
        suggestions: [
            '今の仕事の悩みを聞いて', 
            '将来のキャリアが不安', 
            '自分の強みを知りたい', 
            '雑談したい'
        ],
        readinessScore: 0.5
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
