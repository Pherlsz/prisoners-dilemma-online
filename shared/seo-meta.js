export const SITE_ORIGIN = 'https://prisonersdilemma.cloud.run';

export const INDEXABLE_LOCALE_PATHS = {
  en: '/',
  pt: '/pt',
  es: '/es',
  fr: '/fr',
  de: '/de',
  ja: '/ja',
  ko: '/ko',
  zh: '/zh'
};

export const PATH_TO_LOCALE = {
  '/pt': 'pt',
  '/es': 'es',
  '/fr': 'fr',
  '/de': 'de',
  '/ja': 'ja',
  '/ko': 'ko',
  '/zh': 'zh'
};

export const HREFLANG_LINKS = [
  { hreflang: 'x-default', path: '/' },
  { hreflang: 'en', path: '/' },
  { hreflang: 'pt-BR', path: '/pt' },
  { hreflang: 'pt', path: '/pt' },
  { hreflang: 'es', path: '/es' },
  { hreflang: 'fr', path: '/fr' },
  { hreflang: 'de', path: '/de' },
  { hreflang: 'ja', path: '/ja' },
  { hreflang: 'ko', path: '/ko' },
  { hreflang: 'zh-Hans', path: '/zh' }
];

export const SEO_BY_LOCALE = {
  en: {
    htmlLang: 'en',
    ogLocale: 'en_US',
    path: '/',
    title: "Prisoner's Dilemma Online — Multiplayer Game Theory Game",
    description:
      "Play the Iterated Prisoner's Dilemma online in real time. Cooperate or betray a stranger, learn Robert Axelrod's Tit for Tat, and test 20 classic game theory bots.",
    ogImageAlt: "Prisoner's Dilemma Online mascots facing off — Cooperate or Betray",
    siteName: "Prisoner's Dilemma Online",
    keywords: [
      "Prisoner's Dilemma",
      "Iterated Prisoner's Dilemma",
      'Game Theory',
      'Game Theory Game',
      'Tit for Tat',
      'Robert Axelrod',
      'Nash Equilibrium',
      'Cooperate or Betray',
      'Multiplayer Strategy Experiment'
    ],
    about: [
      { '@type': 'Thing', name: "Prisoner's dilemma", sameAs: 'https://en.wikipedia.org/wiki/Prisoner%27s_dilemma' },
      { '@type': 'Thing', name: 'Game theory', sameAs: 'https://en.wikipedia.org/wiki/Game_theory' },
      { '@type': 'Thing', name: 'Tit for tat', sameAs: 'https://en.wikipedia.org/wiki/Tit_for_tat' }
    ],
    faqs: [
      {
        q: "What is the Prisoner's Dilemma in game theory?",
        a: "The Prisoner's Dilemma is a classic game theory scenario where two players choose simultaneously to cooperate or betray without communicating. Betraying always yields a higher individual payoff regardless of the other player's move, yet mutual cooperation leaves both players better off than mutual betrayal."
      },
      {
        q: "How does the scoring matrix work in Prisoner's Dilemma Online?",
        a: 'If both players cooperate, each earns +3 coins. If one betrays while the other cooperates, the betrayer earns +5 and the cooperator earns 0. If both betray, each earns +1 coin. The leaderboard uses a Bayesian-smoothed average so short lucky streaks cannot unfairly beat consistent players.'
      },
      {
        q: "What is the best strategy in the Iterated Prisoner's Dilemma?",
        a: "In Robert Axelrod's famous 1980 computer tournaments, Tit for Tat won overall: start by cooperating, then mirror whatever your opponent did on the previous round. It rewards cooperation, retaliates immediately against betrayal, and forgives as soon as the rival cooperates again."
      },
      {
        q: 'Why is the final round hidden in this game?',
        a: 'Knowing the exact last round triggers backward induction: rational players defect on the final round, then the second-to-last, unraveling trust from round one. Keeping the ending unpredictable keeps cooperation strategically viable on every move.'
      },
      {
        q: 'What is the difference between Nash Equilibrium and Pareto Optimum here?',
        a: 'Mutual betrayal (+1 / +1) is the Nash Equilibrium in a one-shot game because neither player can improve by switching alone. Mutual cooperation (+3 / +3) is the Pareto Optimum because both players gain strictly more together.'
      },
      {
        q: 'Can I play for free without an account and test classic bots?',
        a: 'Yes. You can play ranked-style duels immediately as a guest, export a vertical Stories result card, or enter the unranked Strategy Lab to face 20 classic game theory bots (Tit for Tat, Grim Trigger, Pavlov, Prober, Joss, and more) with zero login required.'
      }
    ],
    noscript: {
      h1: "Prisoner's Dilemma Online — Multiplayer Game Theory",
      lead: "Can you trust a stranger? Play a free real-time Iterated Prisoner's Dilemma where nobody knows when the match ends.",
      matrixHeading: 'Payoff Matrix',
      matrix: [
        'Both Cooperate: +3 / +3 coins (Pareto optimum)',
        'One Betrays, One Cooperates: +5 / 0 coins',
        'Both Betray: +1 / +1 coins (one-shot Nash equilibrium)'
      ],
      theoryHeading: 'Game Theory & Robert Axelrod’s Lesson',
      theoryBody:
        'When the final round is known, rational players defect early by backward induction. Hiding the ending keeps future rewards relevant and lets you test classic Robert Axelrod strategies—Tit for Tat, Grim Trigger, Pavlov (WSLS), Prober, and 16 more—inside the unranked 20-bot Strategy Lab.',
      ctaNote: 'Enable JavaScript to play live matches in your browser.'
    }
  },
  pt: {
    htmlLang: 'pt-BR',
    ogLocale: 'pt_BR',
    path: '/pt',
    title: 'Dilema do Prisioneiro Online — Jogo de Teoria dos Jogos',
    description:
      'Jogue o Dilema do Prisioneiro Iterado em tempo real. Coopere ou traia um estranho sem saber quando acaba, aprenda Olho por Olho (Tit-for-Tat) e enfrente 20 bots.',
    ogImageAlt: 'Mascotes do Dilema do Prisioneiro Online frente a frente — Cooperar ou Trair',
    siteName: 'Dilema do Prisioneiro Online',
    keywords: [
      'Dilema do Prisioneiro',
      'Teoria dos Jogos',
      'Jogo de Teoria dos Jogos',
      'Dilema do Prisioneiro Online',
      'Olho por Olho',
      'Tit for Tat',
      'Robert Axelrod',
      'Equilíbrio de Nash',
      'Cooperar ou Trair'
    ],
    about: [
      {
        '@type': 'Thing',
        name: 'Dilema do prisioneiro',
        sameAs: 'https://pt.wikipedia.org/wiki/Dilema_do_prisioneiro'
      },
      {
        '@type': 'Thing',
        name: 'Teoria dos jogos',
        sameAs: 'https://pt.wikipedia.org/wiki/Teoria_dos_jogos'
      },
      {
        '@type': 'Thing',
        name: 'Tit for tat',
        sameAs: 'https://en.wikipedia.org/wiki/Tit_for_tat'
      }
    ],
    faqs: [
      {
        q: 'O que é o Dilema do Prisioneiro na Teoria dos Jogos?',
        a: 'O Dilema do Prisioneiro é o experimento mais famoso da Teoria dos Jogos: duas pessoas escolhem ao mesmo tempo entre cooperar ou trair sem conversar. Individualmente, trair parece mais seguro, mas quando ambos traem os dois saem pior do que se tivessem cooperado.'
      },
      {
        q: 'Como funciona a pontuação do Dilema do Prisioneiro Online?',
        a: 'Quando os dois cooperam, cada um ganha +3 moedas. Se um trai e o outro coopera, quem traiu leva +5 e quem cooperou fica com 0. Se os dois traem, cada um ganha +1 moeda. O ranking usa média bayesiana para evitar que poucas rodadas de sorte superem jogadores consistentes.'
      },
      {
        q: 'Qual é a melhor estratégia no Dilema do Prisioneiro Iterado?',
        a: 'Nos torneios de 1980 de Robert Axelrod, a estratégia mais lucrativa foi Olho por Olho (Tit-for-Tat): comece cooperando e depois espelhe a jogada anterior do rival. Ela incentiva a cooperação, reage rápido à traição e perdoa quando o oponente volta a cooperar.'
      },
      {
        q: 'Por que o fim da partida é surpresa?',
        a: 'Saber qual é a última rodada quebra a confiança por indução retroativa: todo mundo trairia no final, depois na penúltima, até ninguém cooperar desde o início. Quando a partida pode acabar a qualquer momento, pensar no futuro volta a valer a pena.'
      },
      {
        q: 'Qual a diferença entre Equilíbrio de Nash e Ótimo de Pareto neste jogo?',
        a: 'A traição mútua (+1 / +1) é o Equilíbrio de Nash numa rodada única porque nenhum jogador melhora mudando sozinho. Já a cooperação mútua (+3 / +3) é o Ótimo de Pareto porque ambos saem significativamente melhores juntos.'
      },
      {
        q: 'Dá para jogar grátis sem conta e testar os 20 bots clássicos?',
        a: 'Sim. Você joga imediatamente como convidado, gera um card vertical para compartilhar nos Stories e pode entrar no Laboratório de Estratégias (fora do ranking) para enfrentar 20 bots clássicos como Olho por Olho, Gatilho Implacável, Pavlov e Sondador.'
      }
    ],
    noscript: {
      h1: 'Dilema do Prisioneiro Online — Teoria dos Jogos Multiplayer',
      lead: 'Você confiaria em um estranho? Jogue grátis o Dilema do Prisioneiro Iterado em tempo real, sem saber quando a partida termina.',
      matrixHeading: 'Matriz de Pontuação',
      matrix: [
        'Ambos Cooperam: +3 / +3 moedas (Ótimo de Pareto)',
        'Um Trai e o Outro Coopera: +5 / 0 moedas',
        'Ambos Traem: +1 / +1 moedas (Equilíbrio de Nash)'
      ],
      theoryHeading: 'A Lição de Robert Axelrod e o Olho por Olho',
      theoryBody:
        'Saber qual é a última rodada quebra o jogo por indução retroativa. Com fim surpresa, a confiança volta a valer a pena — e você pode testar 20 estratégias clássicas (Olho por Olho, Gatilho Implacável, Pavlov, Sondador e mais) no Laboratório de Estratégias.',
      ctaNote: 'Ative o JavaScript para jogar partidas em tempo real no navegador.'
    }
  },
  es: {
    htmlLang: 'es',
    ogLocale: 'es_ES',
    path: '/es',
    title: 'El Dilema del Prisionero Online — Teoría de Juegos',
    description:
      'Juega al Dilema del Prisionero Iterado en tiempo real. Coopera o traiciona a un desconocido sin saber cuándo termina y prueba 20 bots clásicos de teoría de juegos.',
    ogImageAlt: 'Mascotas de El Dilema del Prisionero Online — Cooperar o Traicionar',
    siteName: 'El Dilema del Prisionero Online',
    keywords: ['Dilema del Prisionero', 'Teoría de Juegos', 'Ojo por Ojo', 'Tit for Tat', 'Equilibrio de Nash', 'Axelrod'],
    about: [
      { '@type': 'Thing', name: 'Dilema del prisionero', sameAs: 'https://es.wikipedia.org/wiki/Dilema_del_prisionero' },
      { '@type': 'Thing', name: 'Teoría de juegos', sameAs: 'https://es.wikipedia.org/wiki/Teor%C3%ADa_de_juegos' }
    ],
    faqs: [
      { q: '¿Qué es el Dilema del Prisionero?', a: 'Es un problema clásico de teoría de juegos donde dos personas eligen cooperar o traicionar a la vez. Traicionar conviene individualmente, pero cooperar juntos da mejor resultado que traicionarse mutuamente.' },
      { q: '¿Cómo funciona la puntuación?', a: 'Si ambos cooperan: +3 / +3. Si uno traiciona y el otro coopera: +5 / 0. Si ambos traicionan: +1 / +1.' },
      { q: '¿Cuál es la mejor estrategia?', a: 'En los torneos de Robert Axelrod (1980), Ojo por Ojo (Tit for Tat) ganó: empieza cooperando y luego repite la jugada anterior del rival.' },
      { q: '¿Por qué el final es sorpresa?', a: 'Conocer la última ronda rompe la confianza por inducción hacia atrás. Un final impredecible hace que cooperar valga la pena.' },
      { q: '¿Qué es el Equilibrio de Nash aquí?', a: 'Traición mutua (+1 / +1) es el Equilibrio de Nash en una ronda única; cooperación mutua (+3 / +3) es el óptimo de Pareto.' },
      { q: '¿Necesito cuenta para jugar?', a: 'No. Juega gratis como invitado y prueba los 20 bots clásicos en el Laboratorio de Estrategias sin iniciar sesión.' }
    ],
    noscript: {
      h1: 'El Dilema del Prisionero Online — Teoría de Juegos',
      lead: 'Coopera o traiciona a un desconocido en tiempo real sin saber cuándo termina la partida.',
      matrixHeading: 'Matriz de pagos',
      matrix: ['Ambos cooperan: +3 / +3', 'Uno traiciona: +5 / 0', 'Ambos traicionan: +1 / +1'],
      theoryHeading: 'La lección de Axelrod',
      theoryBody: 'Ocultar la última ronda mantiene viva la cooperación y te permite probar 20 estrategias clásicas en el Laboratorio.',
      ctaNote: 'Activa JavaScript para jugar en tiempo real.'
    }
  },
  fr: {
    htmlLang: 'fr',
    ogLocale: 'fr_FR',
    path: '/fr',
    title: 'Dilemme du Prisonnier en Ligne — Théorie des Jeux',
    description:
      'Jouez au Dilemme du Prisonnier Itéré en temps réel. Coopérez ou trahissez sans connaître la fin et testez 20 bots classiques de théorie des jeux.',
    ogImageAlt: 'Mascottes du Dilemme du Prisonnier en Ligne — Coopérer ou Trahir',
    siteName: 'Dilemme du Prisonnier en Ligne',
    keywords: ['Dilemme du Prisonnier', 'Théorie des jeux', 'Donnant-donnant', 'Tit for Tat', 'Équilibre de Nash', 'Axelrod'],
    about: [
      { '@type': 'Thing', name: 'Dilemme du prisonnier', sameAs: 'https://fr.wikipedia.org/wiki/Dilemme_du_prisonnier' },
      { '@type': 'Thing', name: 'Théorie des jeux', sameAs: 'https://fr.wikipedia.org/wiki/Th%C3%A9orie_des_jeux' }
    ],
    faqs: [
      { q: 'Qu’est-ce que le Dilemme du Prisonnier ?', a: 'Un jeu classique de théorie des jeux où deux joueurs choisissent de coopérer ou trahir simultanément. La trahison tente chacun, mais la coopération mutuelle rapporte plus.' },
      { q: 'Comment fonctionne le score ?', a: 'Coopération mutuelle : +3 / +3. Trahison unilatérale : +5 / 0. Trahison mutuelle : +1 / +1.' },
      { q: 'Quelle est la meilleure stratégie ?', a: 'Dans les tournois de Robert Axelrod (1980), Donnant-Donnant (Tit for Tat) a dominé : coopérer d’abord, puis copier le coup précédent.' },
      { q: 'Pourquoi la fin est-elle cachée ?', a: 'Connaître le dernier tour détruit la confiance par induction à rebours.' },
      { q: 'Équilibre de Nash vs Optimum de Pareto ?', a: 'Trahison mutuelle (+1/+1) est l’équilibre de Nash ; coopération mutuelle (+3/+3) est l’optimum de Pareto.' },
      { q: 'Faut-il un compte pour jouer ?', a: 'Non, jouez gratuitement en invité et défiez les 20 bots du Laboratoire de Stratégies.' }
    ],
    noscript: {
      h1: 'Dilemme du Prisonnier en Ligne — Théorie des Jeux',
      lead: 'Coopérez ou trahissez un inconnu en temps réel sans savoir quand la partie s’arrête.',
      matrixHeading: 'Matrice des gains',
      matrix: ['Les deux coopèrent : +3 / +3', 'Un seul trahit : +5 / 0', 'Les deux trahissent : +1 / +1'],
      theoryHeading: 'La leçon d’Axelrod',
      theoryBody: 'Masquer la fin garde la coopération viable face aux 20 stratégies classiques du Laboratoire.',
      ctaNote: 'Activez JavaScript pour jouer en direct.'
    }
  },
  de: {
    htmlLang: 'de',
    ogLocale: 'de_DE',
    path: '/de',
    title: 'Gefangenendilemma Online — Spieltheorie Multiplayer',
    description:
      'Spiele das iterierte Gefangenendilemma in Echtzeit. Kooperiere oder verrate einen Fremden bei unbekanntem Ende und teste 20 klassische Spieltheorie-Bots.',
    ogImageAlt: 'Gefangenendilemma Online Maskottchen — Kooperieren oder Verraten',
    siteName: 'Gefangenendilemma Online',
    keywords: ['Gefangenendilemma', 'Spieltheorie', 'Tit for Tat', 'Nash-Gleichgewicht', 'Robert Axelrod'],
    about: [
      { '@type': 'Thing', name: 'Gefangenendilemma', sameAs: 'https://de.wikipedia.org/wiki/Gefangenendilemma' },
      { '@type': 'Thing', name: 'Spieltheorie', sameAs: 'https://de.wikipedia.org/wiki/Spieltheorie' }
    ],
    faqs: [
      { q: 'Was ist das Gefangenendilemma?', a: 'Ein Klassiker der Spieltheorie: Zwei Spieler wählen gleichzeitig Kooperation oder Verrat. Beiderseitige Kooperation lohnt sich mehr als beiderseitiger Verrat.' },
      { q: 'Wie funktioniert die Auszahlungsmatrix?', a: 'Beide kooperieren: +3 / +3. Einer verrät: +5 / 0. Beide verraten: +1 / +1.' },
      { q: 'Welche Strategie ist am besten?', a: 'In Robert Axelrods Turnieren (1980) gewann Tit for Tat: zuerst kooperieren, dann den letzten Zug des Gegners spiegeln.' },
      { q: 'Warum ist das Spielende geheim?', a: 'Eine bekannte letzte Runde zerstört Vertrauen durch Rückwärtsinduktion.' },
      { q: 'Nash-Gleichgewicht vs. Pareto-Optimum?', a: 'Beiderseitiger Verrat (+1/+1) ist das Nash-Gleichgewicht; Kooperation (+3/+3) ist Pareto-optimal.' },
      { q: 'Brauche ich ein Konto?', a: 'Nein. Spiele kostenlos als Gast und teste alle 20 Bots im Strategielabor.' }
    ],
    noscript: {
      h1: 'Gefangenendilemma Online — Spieltheorie Multiplayer',
      lead: 'Kooperiere oder verrate einen Fremden in Echtzeit bei unbekanntem Spielende.',
      matrixHeading: 'Auszahlungsmatrix',
      matrix: ['Beide kooperieren: +3 / +3', 'Einer verrät: +5 / 0', 'Beide verraten: +1 / +1'],
      theoryHeading: 'Axelrods Erkenntnis',
      theoryBody: 'Das offene Ende macht Vertrauen lohnend — teste 20 klassische Strategien im Labor.',
      ctaNote: 'Aktiviere JavaScript zum Spielen.'
    }
  },
  ja: {
    htmlLang: 'ja',
    ogLocale: 'ja_JP',
    path: '/ja',
    title: '囚人のジレンマ オンライン — ゲーム理論マルチプレイ',
    description:
      '繰り返し囚人のジレンマをリアルタイムで対戦。終了が分からないまま協力か裏切りかを選び、しっぺ返し戦略など20体の古典ボットを試せます。',
    ogImageAlt: '囚人のジレンマ オンライン — 協力か裏切りか',
    siteName: '囚人のジレンマ オンライン',
    keywords: ['囚人のジレンマ', 'ゲーム理論', 'しっぺ返し戦略', 'ナッシュ均衡', 'アクセルロッド'],
    about: [
      { '@type': 'Thing', name: '囚人のジレンマ', sameAs: 'https://ja.wikipedia.org/wiki/%E5%9B%9A%E4%BA%BA%E3%81%AE%E3%82%B8%E3%83%AC%E3%83%B3%E3%83%9E' },
      { '@type': 'Thing', name: 'ゲーム理論', sameAs: 'https://ja.wikipedia.org/wiki/%E3%82%B2%E3%83%BC%E3%83%A0%E7%90%86%E8%AB%96' }
    ],
    faqs: [
      { q: '囚人のジレンマとは何ですか？', a: 'ゲーム理論の代表的な問題で、2人が同時に「協力」か「裏切り」を選びます。互いに裏切るより、互いに協力する方が得になります。' },
      { q: '得点ルールは？', a: '両方協力：+3/+3。片方裏切り：+5/0。両方裏切り：+1/+1。' },
      { q: '最強の戦略は？', a: '1980年のアクセルロッドの大会では「しっぺ返し（Tit for Tat）」が優勝しました。最初に協力し、以降は相手の直前の手を真似します。' },
      { q: 'なぜ終了ターンを隠すのですか？', a: '最終回が分かると後ろ向き帰納法で協力が崩壊するためです。' },
      { q: 'ナッシュ均衡とパレート最適の違いは？', a: '相互裏切り(+1/+1)がナッシュ均衡、相互協力(+3/+3)がパレート最適です。' },
      { q: 'アカウント登録は必要ですか？', a: '不要です。ゲストのまま無料で遊び、20体のボットと対戦できる戦略ラボも使えます。' }
    ],
    noscript: {
      h1: '囚人のジレンマ オンライン — ゲーム理論',
      lead: '終了が分からないリアルタイム対戦で、協力するか裏切るか選択してください。',
      matrixHeading: '利得表',
      matrix: ['両方協力: +3 / +3', '片方裏切り: +5 / 0', '両方裏切り: +1 / +1'],
      theoryHeading: 'アクセルロッドの教訓',
      theoryBody: '終了を隠すことで協力戦略が成り立ち、20体の古典ボットを試せます。',
      ctaNote: 'JavaScriptを有効にしてプレイしてください。'
    }
  },
  ko: {
    htmlLang: 'ko',
    ogLocale: 'ko_KR',
    path: '/ko',
    title: '죄수의 딜레마 온라인 — 게임 이론 멀티플레이',
    description:
      '반복 죄수의 딜레마를 실시간으로 플레이하세요. 종료 시점을 모른 채 협력과 배신 중 선택하고 팃포탯 등 20개 클래식 게임 이론 봇을 실험할 수 있습니다.',
    ogImageAlt: '죄수의 딜레마 온라인 — 협력 또는 배신',
    siteName: '죄수의 딜레마 온라인',
    keywords: ['죄수의 딜레마', '게임 이론', '팃포탯', '내쉬 균형', '로버트 액설로드'],
    about: [
      { '@type': 'Thing', name: '죄수의 딜레마', sameAs: 'https://ko.wikipedia.org/wiki/%EC%A3%84%EC%88%98%EC%9D%98_%EB%94%9C%EB%A0%88%EB%A7%88' },
      { '@type': 'Thing', name: '게임 이론', sameAs: 'https://ko.wikipedia.org/wiki/%EA%B2%8C%EC%9E%84_%EC%9D%B4%EB%A1%A0' }
    ],
    faqs: [
      { q: '죄수의 딜레마란 무엇인가요?', a: '두 사람이 동시에 협력 또는 배신을 선택하는 대표적인 게임 이론 문제로, 서로 배신할 때보다 서로 협력할 때 결과가 더 좋습니다.' },
      { q: '점수 규칙은 어떻게 되나요?', a: '모두 협력: +3/+3. 한 명 배신: +5/0. 모두 배신: +1/+1.' },
      { q: '가장 좋은 전략은?', a: '1980년 액설로드 토너먼트에서 팃포탯(Tit for Tat)이 우승했습니다. 처음엔 협력하고 이후 상대의 이전 선택을 따라 합니다.' },
      { q: '왜 종료 시점을 숨기나요?', a: '마지막 라운드를 알면 역진 귀납으로 협력이 무너지기 때문입니다.' },
      { q: '내쉬 균형과 파레토 최적의 차이는?', a: '상호 배신(+1/+1)이 내쉬 균형이며, 상호 협력(+3/+3)이 파레토 최적입니다.' },
      { q: '로그인 없이 플레이할 수 있나요?', a: '네. 게스트로 바로 플레이하고 20개 봇 전략 연구소를 무료로 이용할 수 있습니다.' }
    ],
    noscript: {
      h1: '죄수의 딜레마 온라인 — 게임 이론',
      lead: '끝을 알 수 없는 실시간 대전에서 협력과 배신을 선택하세요.',
      matrixHeading: '보수 행렬',
      matrix: ['모두 협력: +3 / +3', '한 명 배신: +5 / 0', '모두 배신: +1 / +1'],
      theoryHeading: '액설로드의 교훈',
      theoryBody: '종료 라운드를 숨기면 협력이 유효해지며 20개 클래식 전략을 시험할 수 있습니다.',
      ctaNote: '실시간 플레이를 위해 JavaScript를 활성화해 주세요.'
    }
  },
  zh: {
    htmlLang: 'zh-CN',
    ogLocale: 'zh_CN',
    path: '/zh',
    title: '囚徒困境在线 — 博弈论多人实时对战游戏',
    description:
      '实时体验重复囚徒困境。在不知道何时结束的对局中选择合作或背叛，学习以牙还牙（Tit for Tat）策略，并在策略实验室挑战 20 个经典博弈论机器人。',
    ogImageAlt: '囚徒困境在线 — 合作还是背叛',
    siteName: '囚徒困境在线',
    keywords: ['囚徒困境', '博弈论', '以牙还牙', 'Tit for Tat', '纳什均衡', '阿克塞尔罗德'],
    about: [
      { '@type': 'Thing', name: '囚徒困境', sameAs: 'https://zh.wikipedia.org/wiki/%E5%9B%9A%E5%BE%92%E5%9B%B0%E5%A2%83' },
      { '@type': 'Thing', name: '博弈论', sameAs: 'https://zh.wikipedia.org/wiki/%E5%8D%9A%E5%BC%88%E8%AE%BA' }
    ],
    faqs: [
      { q: '什么是博弈论中的囚徒困境？', a: '两名玩家同时选择合作或背叛。单次看背叛看似更有利，但双方合作的结果远好于双方背叛。' },
      { q: '计分规则是什么？', a: '双方合作各 +3；一方背叛一方合作 +5 / 0；双方背叛各 +1。' },
      { q: '重复囚徒困境的最佳策略是什么？', a: '在罗伯特·阿克塞尔罗德 1980 年的比赛中，以牙还牙（Tit for Tat）胜出：先合作，之后模仿对手上一轮的选择。' },
      { q: '为什么要隐藏最后一轮？', a: '知道结束轮次会触发逆向归纳，导致信任从第一轮就崩溃。' },
      { q: '纳什均衡与帕累托最优有何区别？', a: '双方背叛（+1/+1）是纳什均衡，双方合作（+3/+3）是帕累托最优。' },
      { q: '不登录也能游玩吗？', a: '可以。无需账号即可免费对战，并在策略实验室测试全部 20 个经典机器人。' }
    ],
    noscript: {
      h1: '囚徒困境在线 — 博弈论多人对战',
      lead: '在不知道何时结束的实时对局中选择合作或背叛陌生人。',
      matrixHeading: '收益矩阵',
      matrix: ['双方合作: +3 / +3', '一方背叛: +5 / 0', '双方背叛: +1 / +1'],
      theoryHeading: '阿克塞尔罗德的启示',
      theoryBody: '隐藏结束轮次让合作重新变得有利可图，你还可以挑战 20 个经典机器人。',
      ctaNote: '请启用 JavaScript 以进行实时对局。'
    }
  }
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildHreflangTags() {
  return HREFLANG_LINKS.map(
    (item) => `  <link rel="alternate" hreflang="${item.hreflang}" href="${SITE_ORIGIN}${item.path}" />`
  ).join('\n');
}

export function buildJsonLd(locale) {
  const seo = SEO_BY_LOCALE[locale] || SEO_BY_LOCALE.en;
  const url = `${SITE_ORIGIN}${seo.path}`;
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: seo.siteName,
        alternateName: ["Prisoner's Dilemma Online", 'Dilema do Prisioneiro Online', 'DILEMA'],
        url,
        inLanguage: ['en', 'pt-BR', 'es', 'fr', 'de', 'ja', 'ko', 'zh-CN']
      },
      {
        '@type': 'VideoGame',
        name: seo.siteName,
        alternateName: ["Prisoner's Dilemma Online", 'Dilema do Prisioneiro Online', 'El Dilema del Prisionero Online', 'DILEMA'],
        url,
        image: `${SITE_ORIGIN}/og-card.png`,
        description: seo.description,
        genre: ['Strategy', 'Game Theory', 'Multiplayer Experiment'],
        keywords: seo.keywords.join(', '),
        gamePlatform: ['Web Browser', 'Mobile Web'],
        applicationCategory: 'Game',
        operatingSystem: 'Any',
        inLanguage: ['en', 'pt-BR', 'es', 'fr', 'de', 'ja', 'ko', 'zh-CN'],
        about: seo.about,
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD'
        }
      },
      {
        '@type': 'FAQPage',
        inLanguage: seo.htmlLang,
        mainEntity: seo.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.a
          }
        }))
      }
    ]
  };
  return JSON.stringify(graph, null, 2).replace(/<\//g, '<\\/');
}

function buildNoscriptHtml(locale) {
  const seo = SEO_BY_LOCALE[locale] || SEO_BY_LOCALE.en;
  const ns = seo.noscript;
  const matrixItems = ns.matrix.map((m) => `          <li>${escapeHtml(m)}</li>`).join('\n');
  const langLinks = Object.entries(INDEXABLE_LOCALE_PATHS)
    .map(([code, p]) => `<a href="${p}" style="color:#1D773F;margin-right:0.65rem;">${code.toUpperCase()}</a>`)
    .join('');

  const guidePath = locale === 'pt' ? '/pt/guia' : locale === 'es' ? '/es/guia' : locale === 'en' ? '/guide' : `/${locale}/guide`;
  return `<noscript>
    <main style="max-width:720px;margin:2rem auto;padding:1.5rem;font-family:system-ui,-apple-system,sans-serif;color:#1B1916;background:#F6F2E7;line-height:1.6;">
      <h1 style="font-size:2rem;margin:0 0 0.5rem;">${escapeHtml(ns.h1)}</h1>
      <p style="margin:0 0 1rem;">${escapeHtml(ns.lead)}</p>
      <section aria-label="${escapeHtml(ns.matrixHeading)}" style="margin:1.25rem 0;">
        <h2 style="font-size:1.2rem;margin:0 0 0.5rem;">${escapeHtml(ns.matrixHeading)}</h2>
        <ul style="margin:0;padding-left:1.25rem;">
${matrixItems}
        </ul>
      </section>
      <section aria-label="${escapeHtml(ns.theoryHeading)}" style="margin:1.25rem 0;">
        <h2 style="font-size:1.2rem;margin:0 0 0.5rem;">${escapeHtml(ns.theoryHeading)}</h2>
        <p style="margin:0;">${escapeHtml(ns.theoryBody)}</p>
      </section>
      <p style="margin:1.25rem 0 0.5rem;">${escapeHtml(ns.ctaNote)}</p>
      <nav aria-label="Languages" style="margin-top:1rem;font-size:0.9rem;">
        ${langLinks}<a href="${guidePath}" style="color:#1D773F;margin-right:0.65rem;">Guide</a><a href="/terms" style="color:#544E46;">Terms &amp; Privacy</a>
      </nav>
    </main>
  </noscript>`;
}

export function renderLocalizedHtml(baseHtml, locale) {
  const seo = SEO_BY_LOCALE[locale] || SEO_BY_LOCALE.en;
  const canonicalUrl = `${SITE_ORIGIN}${seo.path}`;
  let html = baseHtml;

  html = html.replace(/<html\s+lang="[^"]*"/i, `<html lang="${seo.htmlLang}"`);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(seo.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/i,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i,
    `<link rel="canonical" href="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:url" content="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:site_name" content="${escapeHtml(seo.siteName)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:locale" content="${seo.ogLocale}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:image:alt" content="${escapeHtml(seo.ogImageAlt)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`
  );

  html = html.replace(
    /<!-- HREFLANG_START -->[\s\S]*?<!-- HREFLANG_END -->/,
    `<!-- HREFLANG_START -->\n${buildHreflangTags()}\n  <!-- HREFLANG_END -->`
  );
  html = html.replace(
    /<!-- JSONLD_START -->[\s\S]*?<!-- JSONLD_END -->/,
    `<!-- JSONLD_START -->\n  <script type="application/ld+json">\n${buildJsonLd(locale)}\n  </script>\n  <!-- JSONLD_END -->`
  );
  html = html.replace(
    /<!-- NOSCRIPT_START -->[\s\S]*?<!-- NOSCRIPT_END -->/,
    `<!-- NOSCRIPT_START -->\n  ${buildNoscriptHtml(locale)}\n  <!-- NOSCRIPT_END -->`
  );

  return html;
}

export const GUIDE_LOCALE_PATHS = {
  en: '/guide',
  pt: '/pt/guia',
  es: '/es/guia',
  fr: '/fr/guide',
  de: '/de/guide',
  ja: '/ja/guide',
  ko: '/ko/guide',
  zh: '/zh/guide'
};

export const GUIDE_PATH_TO_LOCALE = {
  '/guide': 'en',
  '/pt/guia': 'pt',
  '/pt/guide': 'pt',
  '/es/guia': 'es',
  '/es/guide': 'es',
  '/fr/guide': 'fr',
  '/de/guide': 'de',
  '/ja/guide': 'ja',
  '/ko/guide': 'ko',
  '/zh/guide': 'zh'
};

export const GUIDE_HREFLANG_LINKS = [
  { hreflang: 'x-default', path: '/guide' },
  { hreflang: 'en', path: '/guide' },
  { hreflang: 'pt-BR', path: '/pt/guia' },
  { hreflang: 'pt', path: '/pt/guia' },
  { hreflang: 'es', path: '/es/guia' },
  { hreflang: 'fr', path: '/fr/guide' },
  { hreflang: 'de', path: '/de/guide' },
  { hreflang: 'ja', path: '/ja/guide' },
  { hreflang: 'ko', path: '/ko/guide' },
  { hreflang: 'zh-Hans', path: '/zh/guide' }
];

export const GUIDE_SEO_BY_LOCALE = {
  en: {
    title: "Prisoner's Dilemma & Game Theory Guide — Strategies, Payoffs & Axelrod",
    description:
      "Learn the Prisoner's Dilemma and Game Theory clearly: payoff matrix (+3/+3, +5/0, +1/+1), Nash vs Pareto, Tit for Tat, and top interactive guides & videos.",
    headline: "Prisoner's Dilemma & Game Theory: A Practical Guide",
    homeLabel: 'Home',
    guideLabel: 'Game Theory Guide'
  },
  pt: {
    title: 'Guia do Dilema do Prisioneiro e Teoria dos Jogos — Estratégias e Exemplos',
    description:
      'Entenda o Dilema do Prisioneiro e a Teoria dos Jogos na prática: matriz de pontos, Equilíbrio de Nash, Olho por Olho (Tit-for-Tat) e melhores conteúdos em PT-BR e EN.',
    headline: 'Dilema do Prisioneiro e Teoria dos Jogos: Guia Prático',
    homeLabel: 'Início',
    guideLabel: 'Guia de Teoria dos Jogos'
  },
  es: {
    title: 'Guía del Dilema del Prisionero y Teoría de Juegos — Estrategias y Recursos',
    description:
      'Aprende el Dilema del Prisionero y la Teoría de Juegos: matriz de pagos, Equilibrio de Nash, Ojo por Ojo (Tit for Tat) y mejores recursos en español e inglés.',
    headline: 'Dilema del Prisionero y Teoría de Juegos: Guía Práctica',
    homeLabel: 'Inicio',
    guideLabel: 'Guía de Teoría de Juegos'
  },
  fr: {
    title: 'Guide du Dilemme du Prisonnier et Théorie des Jeux — Stratégies',
    description:
      'Comprendre le Dilemme du Prisonnier et la Théorie des Jeux : matrice des gains, équilibre de Nash, Donnant-Donnant et meilleures ressources.',
    headline: 'Dilemme du Prisonnier et Théorie des Jeux : Guide Pratique',
    homeLabel: 'Accueil',
    guideLabel: 'Guide de Théorie des Jeux'
  },
  de: {
    title: 'Gefangenendilemma & Spieltheorie Leitfaden — Strategien & Axelrod',
    description:
      'Verstehe das Gefangenendilemma und die Spieltheorie: Auszahlungsmatrix, Nash-Gleichgewicht, Tit for Tat und kuratierte Empfehlungen.',
    headline: 'Gefangenendilemma & Spieltheorie: Praktischer Leitfaden',
    homeLabel: 'Start',
    guideLabel: 'Spieltheorie-Leitfaden'
  },
  ja: {
    title: '囚人のジレンマとゲーム理論ガイド — 利得表・戦略・おすすめ教材',
    description:
      '囚人のジレンマとゲーム理論を分かりやすく解説。利得表、ナッシュ均衡、しっぺ返し戦略、日本語と英語のおすすめリソース。',
    headline: '囚人のジレンマとゲーム理論：実践ガイド',
    homeLabel: 'ホーム',
    guideLabel: 'ゲーム理論ガイド'
  },
  ko: {
    title: '죄수의 딜레마와 게임 이론 가이드 — 보수 행렬·전략·추천 자료',
    description:
      '죄수의 딜레마와 게임 이론을 쉽게 정리했습니다. 보수 행렬, 내쉬 균형, 팃포탯, 한국어 및 영어 추천 자료.',
    headline: '죄수의 딜레마와 게임 이론: 실전 가이드',
    homeLabel: '홈',
    guideLabel: '게임 이론 가이드'
  },
  zh: {
    title: '囚徒困境与博弈论指南 — 收益矩阵、经典策略与精选资料',
    description:
      '通俗讲解囚徒困境与博弈论：收益矩阵、纳什均衡、以牙还牙（Tit for Tat）及中英文精选学习资源。',
    headline: '囚徒困境与博弈论：实用指南',
    homeLabel: '首页',
    guideLabel: '博弈论指南'
  }
};

export function renderGuideHtml(baseHtml, locale) {
  const loc = GUIDE_SEO_BY_LOCALE[locale] ? locale : 'en';
  const seo = SEO_BY_LOCALE[loc] || SEO_BY_LOCALE.en;
  const gSeo = GUIDE_SEO_BY_LOCALE[loc];
  const guidePath = GUIDE_LOCALE_PATHS[loc];
  const guideUrl = `${SITE_ORIGIN}${guidePath}`;
  const homeUrl = `${SITE_ORIGIN}${seo.path}`;

  const hreflangBlock = GUIDE_HREFLANG_LINKS.map(
    (item) => `  <link rel="alternate" hreflang="${item.hreflang}" href="${SITE_ORIGIN}${item.path}" />`
  ).join('\n');

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: gSeo.headline,
        description: gSeo.description,
        inLanguage: seo.htmlLang,
        url: guideUrl,
        mainEntityOfPage: guideUrl,
        image: `${SITE_ORIGIN}/og-card.png`,
        datePublished: '2026-12-29',
        dateModified: '2026-12-29',
        author: { '@type': 'Organization', name: "Prisoner's Dilemma Online", url: `${SITE_ORIGIN}/` },
        publisher: {
          '@type': 'Organization',
          name: "Prisoner's Dilemma Online",
          url: `${SITE_ORIGIN}/`,
          logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/icon-192.png` }
        },
        about: seo.about
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: gSeo.homeLabel, item: homeUrl },
          { '@type': 'ListItem', position: 2, name: gSeo.guideLabel, item: guideUrl }
        ]
      },
      {
        '@type': 'FAQPage',
        inLanguage: seo.htmlLang,
        mainEntity: seo.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a }
        }))
      }
    ]
  };
  const jsonLdStr = JSON.stringify(graph, null, 2).replace(/<\//g, '<\\/');

  let html = baseHtml;
  html = html.replace(/<html\s+lang="[^"]*"/i, `<html lang="${seo.htmlLang}"`);
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(gSeo.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/i,
    `<meta name="description" content="${escapeHtml(gSeo.description)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i,
    `<link rel="canonical" href="${guideUrl}" />`
  );
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:type" content="article" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:url" content="${guideUrl}" />`
  );
  html = html.replace(
    /<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:site_name" content="${escapeHtml(seo.siteName)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:title" content="${escapeHtml(gSeo.title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:description" content="${escapeHtml(gSeo.description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:locale" content="${seo.ogLocale}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:title" content="${escapeHtml(gSeo.title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:description" content="${escapeHtml(gSeo.description)}" />`
  );
  html = html.replace(
    /<!-- HREFLANG_START -->[\s\S]*?<!-- HREFLANG_END -->/,
    `<!-- HREFLANG_START -->\n${hreflangBlock}\n  <!-- HREFLANG_END -->`
  );
  html = html.replace(
    /<!-- JSONLD_START -->[\s\S]*?<!-- JSONLD_END -->/,
    `<!-- JSONLD_START -->\n  <script type="application/ld+json">\n${jsonLdStr}\n  </script>\n  <!-- JSONLD_END -->`
  );
  html = html.replace(
    /<!-- NOSCRIPT_START -->[\s\S]*?<!-- NOSCRIPT_END -->/,
    `<!-- NOSCRIPT_START -->\n  <noscript><main style="max-width:720px;margin:2rem auto;padding:1.5rem;font-family:system-ui,sans-serif;color:#1B1916;background:#F6F2E7;"><h1>${escapeHtml(gSeo.headline)}</h1><p>${escapeHtml(gSeo.description)}</p><p><a href="${seo.path}">${escapeHtml(gSeo.homeLabel)}</a></p></main></noscript>\n  <!-- NOSCRIPT_END -->`
  );
  return html;
}

export function renderTermsHtml(baseHtml) {
  const url = `${SITE_ORIGIN}/terms`;
  let html = baseHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>Terms &amp; Privacy — Prisoner&#39;s Dilemma Online</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/i,
    `<meta name="description" content="Simple terms and cookie-less privacy summary for Prisoner's Dilemma Online." />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i,
    `<link rel="canonical" href="${url}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:url" content="${url}" />`
  );
  return html;
}
