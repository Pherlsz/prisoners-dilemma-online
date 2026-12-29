import type { Locale } from '../i18n';

export type ResourceKind = 'interactive' | 'video' | 'article' | 'exercises' | 'book';

export interface GuideResource {
  title: string;
  source: string;
  url: string;
  kind: ResourceKind;
  desc: string;
}

export interface GuideStrategyItem {
  name: string;
  tag: string;
  desc: string;
}

export interface GuidePageContent {
  breadcrumbHome: string;
  breadcrumbCurrent: string;
  badge: string;
  h1: string;
  lead: string;
  matrixHeading: string;
  matrixIntro: string;
  matrixHeaders: [string, string, string];
  matrixRows: [string, string, string][];
  matrixNote: string;
  nashHeading: string;
  nashBody: string;
  nashPoints: Array<{ label: string; value: string; tone: 'coop' | 'defect' }>;
  hiddenHeading: string;
  hiddenBody: string;
  axelrodHeading: string;
  axelrodBody: string;
  axelrodTraits: Array<{ title: string; desc: string }>;
  strategiesHeading: string;
  strategies: GuideStrategyItem[];
  resourcesHeading: string;
  localResourcesLabel: string;
  englishResourcesLabel: string;
  kindLabels: Record<ResourceKind, string>;
  localResources: GuideResource[];
  playCtaTitle: string;
  playCtaSub: string;
  playCtaBtn: string;
  backBtn: string;
}

export const ENGLISH_ESSENTIAL_RESOURCES: GuideResource[] = [
  {
    title: 'The Evolution of Trust',
    source: 'Nicky Case',
    url: 'https://ncase.me/trust/',
    kind: 'interactive',
    desc: 'Playable visual guide showing why cooperation thrives, collapses, and recovers across repeated matches.'
  },
  {
    title: 'What Game Theory Reveals About Life, The Universe, and Everything',
    source: 'Veritasium (YouTube)',
    url: 'https://www.youtube.com/watch?v=mScpHTIi-kM',
    kind: 'video',
    desc: 'Deep, accessible video walkthrough of Robert Axelrod’s tournament, Tit for Tat, and noisy real-world trust.'
  },
  {
    title: "Prisoner's Dilemma",
    source: 'Stanford Encyclopedia of Philosophy',
    url: 'https://plato.stanford.edu/entries/prisoner-dilemma/',
    kind: 'article',
    desc: 'Comprehensive academic reference covering formal payoffs, iterated play, and classic strategy tables.'
  },
  {
    title: 'The Evolution of Cooperation (1984)',
    source: 'Robert Axelrod — Wikipedia',
    url: 'https://en.wikipedia.org/wiki/The_Evolution_of_Cooperation',
    kind: 'book',
    desc: 'Overview of the landmark book summarizing the computer tournaments where Tit for Tat defeated every rival.'
  }
];

const PT_RESOURCES: GuideResource[] = [
  {
    title: 'Dilema do Prisioneiro (explicação direta)',
    source: 'Brasil Escola (YouTube)',
    url: 'https://www.youtube.com/watch?v=pX4Jz9hGn98',
    kind: 'video',
    desc: 'Vídeo curto e claro em português explicando a lógica das escolhas simultâneas e a estratégia dominante.'
  },
  {
    title: 'Teoria dos Jogos — exercícios práticos',
    source: 'Khan Academy Brasil',
    url: 'https://pt.khanacademy.org/economics-finance-domain/microeconomics/perfect-competition-topic/game-theory/e/game-theory',
    kind: 'exercises',
    desc: 'Problemas interativos gratuitos em português para praticar matrizes de pagamento e Equilíbrio de Nash.'
  },
  {
    title: 'Minicurso: A Teoria dos Jogos',
    source: 'IMPA',
    url: 'https://impa.br/ensino/programas-de-formacao/doutorado/minicursos/a-teoria-dos-jogos/',
    kind: 'article',
    desc: 'Página oficial do minicurso do Instituto de Matemática Pura e Aplicada sobre jogos de duas pessoas e estratégia.'
  },
  {
    title: 'Dilema do Prisioneiro',
    source: 'Wikipédia (PT)',
    url: 'https://pt.wikipedia.org/wiki/Dilema_do_prisioneiro',
    kind: 'article',
    desc: 'Verbete completo em português com formulação clássica, exemplos reais e Dilema do Prisioneiro Iterado.'
  }
];

const EN_CORE: GuidePageContent = {
  breadcrumbHome: 'Home',
  breadcrumbCurrent: 'Game Theory Guide',
  badge: 'GAME THEORY GUIDE',
  h1: "Prisoner's Dilemma & Game Theory: A Practical Guide",
  lead: 'Why do rational people betray each other even when working together pays more? Here is everything behind the game — no dense math required.',
  matrixHeading: '1. The Payoff Matrix',
  matrixIntro: 'Two players decide at the exact same moment without talking. Your reward depends on both choices:',
  matrixHeaders: ['Your move', 'They Cooperate', 'They Betray'],
  matrixRows: [
    ['Cooperate', '+3 / +3', '0 / +5'],
    ['Betray', '+5 / 0', '+1 / +1']
  ],
  matrixNote: 'Individually, betraying looks safer: you either earn +5 against someone who trusted you, or avoid getting 0. The paradox is that when both follow that logic, both walk away with +1 instead of +3.',
  nashHeading: '2. Nash Equilibrium vs. Pareto Optimum',
  nashBody: 'Game theory highlights the tension between what is smart alone and what is smart together:',
  nashPoints: [
    { label: 'Pareto Optimum (Best together)', value: '+3 / +3 — 6 coins created', tone: 'coop' },
    { label: 'Nash Equilibrium (One-shot trap)', value: '+1 / +1 — only 2 coins created', tone: 'defect' }
  ],
  hiddenHeading: '3. Why the Final Round Is Hidden',
  hiddenBody: 'If both players know the match ends on round 10, the rational move on round 10 is to betray (there is no retaliation after the game ends). Knowing that, both betray on round 9, then 8, all the way back to round 1. Game theorists call this backward induction. Keeping the ending unpredictable restores the shadow of the future — suddenly, trust pays off again.',
  axelrodHeading: '4. Robert Axelrod’s Tournament & Tit for Tat',
  axelrodBody: 'In 1980, political scientist Robert Axelrod invited programmers and economists to submit strategies for an iterated Prisoner’s Dilemma tournament. The simplest program won: Tit for Tat — cooperate on round 1, then copy whatever your opponent did last round. Winning strategies consistently shared four traits:',
  axelrodTraits: [
    { title: 'Nice', desc: 'Never be the first to betray.' },
    { title: 'Provocable', desc: 'Retaliate quickly when betrayed so exploiters cannot farm you.' },
    { title: 'Forgiving', desc: 'Return to cooperation as soon as the opponent stops betraying.' },
    { title: 'Clear', desc: 'Be predictable enough that smart rivals can recognize and trust you.' }
  ],
  strategiesHeading: '5. Classic Strategies You Meet in the Game',
  strategies: [
    { name: 'Tit for Tat', tag: 'Mirror', desc: 'Starts friendly and copies your previous move. Simple, fair, and tough to exploit.' },
    { name: 'Generous TFT', tag: 'Forgiving', desc: 'Mirrors like Tit for Tat, but occasionally forgives a betrayal to break grudge spirals.' },
    { name: 'Grim Trigger', tag: 'Strict', desc: 'Cooperates until betrayed once, then defects permanently for the rest of the match.' },
    { name: 'Pavlov (WSLS)', tag: 'Adaptive', desc: 'Win-Stay, Lose-Shift: repeats a move that scored +3 or +5, switches after 0 or +1.' },
    { name: 'Prober', tag: 'Tester', desc: 'Tests your patience early with a betrayal. Exploits passive rivals; backs off against retaliation.' },
    { name: 'Always Defect', tag: 'Trap', desc: 'Wins many head-to-head duels, yet earns low average coins because nobody cooperates back.' }
  ],
  resourcesHeading: '6. Best Resources to Go Deeper',
  localResourcesLabel: 'In your language',
  englishResourcesLabel: 'Essential classics in English',
  kindLabels: {
    interactive: 'Interactive',
    video: 'Video',
    article: 'Article',
    exercises: 'Exercises',
    book: 'Book'
  },
  localResources: [],
  playCtaTitle: 'Ready to test these strategies live?',
  playCtaSub: 'Jump back into a real-time duel or challenge all 20 bots inside the Strategy Lab.',
  playCtaBtn: 'Play now',
  backBtn: 'Back to game'
};

export const GUIDE_CONTENT: Record<Locale, GuidePageContent> = {
  en: EN_CORE,
  pt: {
    breadcrumbHome: 'Início',
    breadcrumbCurrent: 'Guia de Teoria dos Jogos',
    badge: 'GUIA DE TEORIA DOS JOGOS',
    h1: 'Dilema do Prisioneiro e Teoria dos Jogos: Guia Prático',
    lead: 'Por que pessoas racionais traem umas às outras mesmo quando cooperar rende mais? Tudo o que acontece por trás do jogo, sem enrolação.',
    matrixHeading: '1. A Matriz de Pontuação',
    matrixIntro: 'Dois jogadores decidem ao mesmo tempo, sem conversar. O ganho de cada um depende das duas escolhas:',
    matrixHeaders: ['Sua escolha', 'O rival Coopera', 'O rival Trai'],
    matrixRows: [
      ['Cooperar', '+3 / +3', '0 / +5'],
      ['Trair', '+5 / 0', '+1 / +1']
    ],
    matrixNote: 'Olhando só para o próprio bolso, trair parece mais seguro: ou você lucra +5 em cima de quem confiou, ou garante +1 para não sair zerado. A ironia é que, quando os dois pensam assim, ambos acabam com +1 em vez de +3.',
    nashHeading: '2. Equilíbrio de Nash vs. Ótimo de Pareto',
    nashBody: 'A Teoria dos Jogos mostra o choque entre o que compensa sozinho e o que compensa juntos:',
    nashPoints: [
      { label: 'Ótimo de Pareto (melhor juntos)', value: '+3 / +3 — 6 moedas no total', tone: 'coop' },
      { label: 'Equilíbrio de Nash (armadilha da rodada única)', value: '+1 / +1 — só 2 moedas no total', tone: 'defect' }
    ],
    hiddenHeading: '3. Por que o fim da partida é surpresa',
    hiddenBody: 'Se ambos soubessem que a partida acaba na rodada 10, a jogada racional na última rodada seria trair (não existe troco depois do fim). Sabendo disso, ambos trairiam na 9ª, na 8ª, até ninguém confiar desde a 1ª rodada. Esse efeito se chama indução retroativa. Quando o fim é imprevisível, pensar no futuro volta a valer a pena.',
    axelrodHeading: '4. Os torneios de Robert Axelrod e o Olho por Olho',
    axelrodBody: 'Em 1980, o cientista político Robert Axelrod desafiou matemáticos e programadores a criar estratégias para um torneio repetido. A vencedora foi a mais simples: Olho por Olho (Tit-for-Tat) — coopere na primeira rodada e depois espelhe a jogada anterior do rival. As melhores estratégias tinham 4 características:',
    axelrodTraits: [
      { title: 'Gentil', desc: 'Nunca é a primeira a trair.' },
      { title: 'Reativa', desc: 'Responde rápido à traição para não virar alvo fácil.' },
      { title: 'Perdoadora', desc: 'Volta a cooperar assim que o rival também volta.' },
      { title: 'Clara', desc: 'Fácil de entender para que outros jogadores aprendam a confiar.' }
    ],
    strategiesHeading: '5. Estratégias clássicas que você enfrenta aqui',
    strategies: [
      { name: 'Olho por Olho (Tit-for-Tat)', tag: 'Espelho', desc: 'Começa cooperando e copia sua última jogada. Simples, justa e difícil de explorar.' },
      { name: 'TFT Generoso', tag: 'Perdão', desc: 'Igual ao Olho por Olho, mas às vezes perdoa uma traição para quebrar ciclos de vingança.' },
      { name: 'Gatilho Implacável (Grim)', tag: 'Rígida', desc: 'Coopera até sofrer uma única traição; depois trai para sempre.' },
      { name: 'Pavlov (Vence-Fica)', tag: 'Adaptativa', desc: 'Repete a jogada quando pontua bem (+3/+5) e troca quando leva a pior (0/+1).' },
      { name: 'Sondador (Prober)', tag: 'Teste', desc: 'Testa sua reação com uma traição no início. Explora passivos e recua diante de troco.' },
      { name: 'Sempre Trair', tag: 'Armadilha', desc: 'Vence vários duelos no mano a mano, mas faz poucas moedas por rodada porque ninguém coopera de volta.' }
    ],
    resourcesHeading: '6. Onde aprender mais',
    localResourcesLabel: 'Em português (PT-BR)',
    englishResourcesLabel: 'Clássicos essenciais em inglês',
    kindLabels: {
      interactive: 'Interativo',
      video: 'Vídeo',
      article: 'Artigo',
      exercises: 'Exercícios',
      book: 'Livro'
    },
    localResources: PT_RESOURCES,
    playCtaTitle: 'Quer testar essas estratégias na prática?',
    playCtaSub: 'Volte para uma partida em tempo real ou enfrente os 20 bots no Laboratório de Estratégias.',
    playCtaBtn: 'Jogar agora',
    backBtn: 'Voltar ao jogo'
  },
  es: {
    ...EN_CORE,
    breadcrumbHome: 'Inicio',
    breadcrumbCurrent: 'Guía de Teoría de Juegos',
    badge: 'GUÍA DE TEORÍA DE JUEGOS',
    h1: 'Dilema del Prisionero y Teoría de Juegos: Guía Práctica',
    lead: 'Por qué dos personas racionales se traicionan aunque cooperar pague más. Reglas, equilibrio de Nash, Axelrod y recursos recomendados.',
    matrixHeading: '1. La Matriz de Pagos',
    matrixIntro: 'Ambos eligen al mismo tiempo sin hablar. Tu resultado depende de las dos decisiones:',
    matrixHeaders: ['Tu jugada', 'El rival Coopera', 'El rival Traiciona'],
    matrixRows: [
      ['Cooperar', '+3 / +3', '0 / +5'],
      ['Traicionar', '+5 / 0', '+1 / +1']
    ],
    matrixNote: 'Individualmente, traicionar parece más seguro (+5 o +1), pero cuando ambos piensan igual terminan con +1 en lugar de +3.',
    nashHeading: '2. Equilibrio de Nash vs. Óptimo de Pareto',
    nashBody: 'El dilema enfrenta lo mejor para uno solo contra lo mejor para ambos:',
    nashPoints: [
      { label: 'Óptimo de Pareto (mejor juntos)', value: '+3 / +3 — 6 monedas', tone: 'coop' },
      { label: 'Equilibrio de Nash (una sola ronda)', value: '+1 / +1 — solo 2 monedas', tone: 'defect' }
    ],
    hiddenHeading: '3. Por qué el final es sorpresa',
    hiddenBody: 'Conocer la última ronda rompe la cooperación por inducción hacia atrás. Ocultar el final mantiene el futuro relevante en cada decisión.',
    axelrodHeading: '4. Los torneos de Axelrod y Ojo por Ojo',
    axelrodBody: 'En 1980, Robert Axelrod descubrió que la estrategia más rentable era la más simple: Ojo por Ojo (Tit for Tat) — coopera primero y luego repite la jugada anterior.',
    strategiesHeading: '5. Estrategias clásicas',
    resourcesHeading: '6. Recursos recomendados',
    localResourcesLabel: 'En español',
    englishResourcesLabel: 'Clásicos esenciales en inglés',
    localResources: [
      {
        title: 'Dilema del prisionero',
        source: 'Wikipedia (ES)',
        url: 'https://es.wikipedia.org/wiki/Dilema_del_prisionero',
        kind: 'article',
        desc: 'Explicación completa en español con formulación clásica y versiones iteradas.'
      },
      {
        title: 'Teoría de juegos',
        source: 'Wikipedia (ES)',
        url: 'https://es.wikipedia.org/wiki/Teor%C3%ADa_de_juegos',
        kind: 'article',
        desc: 'Panorama de conceptos clave: equilibrio de Nash, estrategias dominantes y juegos repetidos.'
      }
    ],
    playCtaTitle: '¿Listo para probar estas estrategias?',
    playCtaSub: 'Vuelve a una partida en vivo o reta a los 20 bots en el Laboratorio.',
    playCtaBtn: 'Jugar ahora',
    backBtn: 'Volver al juego'
  },
  fr: {
    ...EN_CORE,
    breadcrumbHome: 'Accueil',
    breadcrumbCurrent: 'Guide de Théorie des Jeux',
    badge: 'GUIDE DE THÉORIE DES JEUX',
    h1: 'Dilemme du Prisonnier et Théorie des Jeux : Guide Pratique',
    lead: 'Pourquoi deux joueurs rationnels se trahissent alors que coopérer rapporte davantage. Matrice, Nash, Axelrod et ressources.',
    matrixHeading: '1. La matrice des gains',
    matrixHeaders: ['Votre coup', 'L’autre Coopère', 'L’autre Trahit'],
    matrixRows: [
      ['Coopérer', '+3 / +3', '0 / +5'],
      ['Trahir', '+5 / 0', '+1 / +1']
    ],
    resourcesHeading: '6. Pour aller plus loin',
    localResourcesLabel: 'En français',
    englishResourcesLabel: 'Classiques essentiels en anglais',
    localResources: [
      {
        title: 'Dilemme du prisonnier',
        source: 'Wikipédia (FR)',
        url: 'https://fr.wikipedia.org/wiki/Dilemme_du_prisonnier',
        kind: 'article',
        desc: 'Présentation détaillée du dilemme, de sa matrice et du tournoi d’Axelrod.'
      },
      {
        title: 'Théorie des jeux',
        source: 'Wikipédia (FR)',
        url: 'https://fr.wikipedia.org/wiki/Th%C3%A9orie_des_jeux',
        kind: 'article',
        desc: 'Les fondements de la théorie des jeux et de l’équilibre de Nash.'
      }
    ],
    playCtaTitle: 'Prêt à tester ces stratégies en direct ?',
    playCtaBtn: 'Jouer maintenant',
    backBtn: 'Retour au jeu'
  },
  de: {
    ...EN_CORE,
    breadcrumbHome: 'Start',
    breadcrumbCurrent: 'Spieltheorie-Leitfaden',
    badge: 'SPIELTHEORIE-LEITFADEN',
    h1: 'Gefangenendilemma & Spieltheorie: Praktischer Leitfaden',
    lead: 'Warum rationale Spieler sich verraten, obwohl Kooperation mehr bringt — Matrix, Nash-Gleichgewicht, Axelrod und Empfehlungen.',
    matrixHeading: '1. Die Auszahlungsmatrix',
    matrixHeaders: ['Dein Zug', 'Gegner kooperiert', 'Gegner verrät'],
    matrixRows: [
      ['Kooperieren', '+3 / +3', '0 / +5'],
      ['Verraten', '+5 / 0', '+1 / +1']
    ],
    resourcesHeading: '6. Weiterführende Empfehlungen',
    localResourcesLabel: 'Auf Deutsch',
    englishResourcesLabel: 'Klassiker auf Englisch',
    localResources: [
      {
        title: 'Gefangenendilemma',
        source: 'Wikipedia (DE)',
        url: 'https://de.wikipedia.org/wiki/Gefangenendilemma',
        kind: 'article',
        desc: 'Ausführliche Erklärung zu Auszahlungsmatrix, iteriertem Spiel und Tit for Tat.'
      },
      {
        title: 'Spieltheorie',
        source: 'Wikipedia (DE)',
        url: 'https://de.wikipedia.org/wiki/Spieltheorie',
        kind: 'article',
        desc: 'Grundlagen zu Nash-Gleichgewicht, dominanten Strategien und Kooperation.'
      }
    ],
    playCtaTitle: 'Bereit für ein echtes Duell?',
    playCtaBtn: 'Jetzt spielen',
    backBtn: 'Zurück zum Spiel'
  },
  ja: {
    ...EN_CORE,
    breadcrumbHome: 'ホーム',
    breadcrumbCurrent: 'ゲーム理論ガイド',
    badge: 'ゲーム理論ガイド',
    h1: '囚人のジレンマとゲーム理論：実践ガイド',
    lead: '協力した方が得なのに、なぜ合理的な人は裏切ってしまうのか？利得表・ナッシュ均衡・アクセルロッドの大会・おすすめ教材。',
    matrixHeading: '1. 利得表',
    matrixHeaders: ['あなたの選択', '相手が協力', '相手が裏切り'],
    matrixRows: [
      ['協力', '+3 / +3', '0 / +5'],
      ['裏切り', '+5 / 0', '+1 / +1']
    ],
    resourcesHeading: '6. おすすめの学習リソース',
    localResourcesLabel: '日本語のリソース',
    englishResourcesLabel: '英語の定番リソース',
    localResources: [
      {
        title: '囚人のジレンマ',
        source: 'Wikipedia (JA)',
        url: 'https://ja.wikipedia.org/wiki/%E5%9B%9A%E4%BA%BA%E3%81%AE%E3%82%B8%E3%83%AC%E3%83%B3%E3%83%9E',
        kind: 'article',
        desc: '基本ルール、繰り返し囚人のジレンマ、しっぺ返し戦略の解説。'
      },
      {
        title: 'ゲーム理論',
        source: 'Wikipedia (JA)',
        url: 'https://ja.wikipedia.org/wiki/%E3%82%B2%E3%83%BC%E3%83%A0%E7%90%86%E8%AB%96',
        kind: 'article',
        desc: 'ナッシュ均衡や支配戦略などゲーム理論の基礎。'
      }
    ],
    playCtaTitle: '実際の対戦で試してみませんか？',
    playCtaBtn: '今すぐプレイ',
    backBtn: 'ゲームに戻る'
  },
  ko: {
    ...EN_CORE,
    breadcrumbHome: '홈',
    breadcrumbCurrent: '게임 이론 가이드',
    badge: '게임 이론 가이드',
    h1: '죄수의 딜레마와 게임 이론: 실전 가이드',
    lead: '함께 협력하는 것이 더 유리한데 왜 합리적인 선택은 배신으로 흐를까요? 보수 행렬, 내쉬 균형, 액설로드 대회와 추천 자료.',
    matrixHeading: '1. 보수 행렬',
    matrixHeaders: ['내 선택', '상대 협력', '상대 배신'],
    matrixRows: [
      ['협력', '+3 / +3', '0 / +5'],
      ['배신', '+5 / 0', '+1 / +1']
    ],
    resourcesHeading: '6. 더 배우기 좋은 자료',
    localResourcesLabel: '한국어 자료',
    englishResourcesLabel: '영어 필수 클래식',
    localResources: [
      {
        title: '죄수의 딜레마',
        source: '위키백과 (KO)',
        url: 'https://ko.wikipedia.org/wiki/%EC%A3%84%EC%88%98%EC%9D%98_%EB%94%9C%EB%A0%88%EB%A7%88',
        kind: 'article',
        desc: '기본 구조와 반복 죄수의 딜레마, 팃포탯 전략 정리.'
      },
      {
        title: '게임 이론',
        source: '위키백과 (KO)',
        url: 'https://ko.wikipedia.org/wiki/%EA%B2%8C%EC%9E%84_%EC%9D%B4%EB%A1%A0',
        kind: 'article',
        desc: '내쉬 균형, 파레토 최적 등 핵심 개념 개요.'
      }
    ],
    playCtaTitle: '직접 전략을 실험해 볼까요?',
    playCtaBtn: '지금 플레이',
    backBtn: '게임으로 돌아가기'
  },
  zh: {
    ...EN_CORE,
    breadcrumbHome: '首页',
    breadcrumbCurrent: '博弈论指南',
    badge: '博弈论指南',
    h1: '囚徒困境与博弈论：实用指南',
    lead: '为什么理性人明知合作更划算却仍会背叛？一次读懂收益矩阵、纳什均衡、阿克塞尔罗德比赛与精选资料。',
    matrixHeading: '1. 收益矩阵',
    matrixHeaders: ['你的选择', '对方合作', '对方背叛'],
    matrixRows: [
      ['合作', '+3 / +3', '0 / +5'],
      ['背叛', '+5 / 0', '+1 / +1']
    ],
    resourcesHeading: '6. 延伸阅读与推荐资源',
    localResourcesLabel: '中文推荐',
    englishResourcesLabel: '英文经典必读',
    localResources: [
      {
        title: '囚徒困境',
        source: '维基百科 (ZH)',
        url: 'https://zh.wikipedia.org/wiki/%E5%9B%9A%E5%BE%92%E5%9B%B0%E5%A2%83',
        kind: 'article',
        desc: '经典设定、收益分析及重复囚徒困境的中文条目。'
      },
      {
        title: '博弈论',
        source: '维基百科 (ZH)',
        url: 'https://zh.wikipedia.org/wiki/%E5%8D%9A%E5%BC%88%E8%AE%BA',
        kind: 'article',
        desc: '纳什均衡、帕累托最优与合作博弈的系统介绍。'
      }
    ],
    playCtaTitle: '准备好实战检验这些策略了吗？',
    playCtaBtn: '立即开局',
    backBtn: '返回游戏'
  }
};
