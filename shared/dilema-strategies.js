const last = (xs) => xs.at(-1) ?? 'C';
const otherC = (h) => Number(last(h.other) === 'C');
const countB = (xs) => xs.filter(x => x === 'B').length;
const sequence = (h, prefix, next) => h.own.length < prefix.length ? Number(prefix[h.own.length] === 'C') : next();
const record = (id, name, family, description, cooperationProbability) => ({ id, name, family, description, cooperationProbability });
export const STRATEGIES = [
    record('all_c', 'Always Cooperate', 'baseline', 'Coopera sempre.', () => 1),
    record('all_b', 'Always Defect', 'baseline', 'Trai sempre.', () => 0),
    record('tft', 'Tit for Tat', 'reciprocity', 'Começa cooperando e copia a última ação adversária.', otherC),
    record('suspicious_tft', 'Suspicious Tit for Tat', 'reciprocity', 'Começa traindo; depois copia a última ação.', h => h.own.length ? otherC(h) : 0),
    record('two_tats', 'Tit for Two Tats', 'forgiving', 'Trai somente após duas traições consecutivas.', h => Number(h.other.slice(-2).join('') !== 'BB')),
    record('grim', 'Grudger (Grim Trigger)', 'punishment', 'Trai permanentemente após a primeira traição.', h => Number(!h.other.includes('B'))),
    record('pavlov', 'Pavlov (Win-Stay Lose-Shift)', 'adaptive', 'Coopera após escolhas iguais, trai após escolhas diferentes.', h => Number(!h.own.length || last(h.own) === last(h.other))),
    record('random', 'Random (50/50)', 'stochastic', 'Sorteia C ou B independentemente.', () => .5),
    record('alternator', 'Alternator', 'baseline', 'Alterna C e B.', h => Number(h.own.length % 2 === 0)),
    record('joss', 'Joss', 'stochastic', 'Reciproca; trai ocasionalmente após cooperação.', h => !h.other.length ? 1 : otherC(h) * .9),
    record('generous_tft', 'Generous Tit for Tat', 'forgiving', 'Reciproca C, coopera com chance 1/3 após B.', h => otherC(h) || 1 / 3),
    record('prober', 'Prober (variante QA)', 'exploratory', 'Prefixo BCC; testa tolerância antes de explorar ou reciprocar.', h => sequence(h, 'BCC', () => h.other[1] === 'C' && h.other[2] === 'C' ? 0 : otherC(h))),
    record('hard_prober', 'Hard Prober (variante QA)', 'exploratory', 'Prefixo BBCC; depois explora tolerância ou reciproca.', h => sequence(h, 'BBCC', () => h.other[1] === 'C' && h.other[2] === 'C' ? 0 : otherC(h))),
    record('davis', 'Davis', 'adaptive', 'Coopera nas primeiras dez rodadas; depois pune traições observadas.', h => Number(h.own.length < 10 || !h.other.includes('B'))),
    record('firm_fair', 'Firm But Fair', 'forgiving', 'Coopera, exceto após ter cooperado contra traição.', h => Number(!(h.own.length && last(h.own) === 'C' && last(h.other) === 'B'))),
    record('fool_once', 'Fool Me Once (variante QA)', 'punishment', 'Tolera uma traição e pune após duas observadas.', h => Number(countB(h.other) < 2)),
    record('handshake', 'Handshake (variante QA)', 'exploratory', 'Prefixo CB: coopera se identifica o mesmo sinal.', h => sequence(h, 'CB', () => Number(h.other[0] === 'C' && h.other[1] === 'B'))),
    record('reverse_grim', 'Reverse Grudger', 'adaptive', 'Trai até a primeira traição adversária; depois coopera.', h => Number(h.other.includes('B'))),
    record('spiteful_tft', 'Spiteful Tit for Tat (variante QA)', 'punishment', 'Reciproca até observar duas traições seguidas; depois pune.', h => h.other.join('').includes('BB') ? 0 : otherC(h)),
    record('negation', 'Negation (Bully)', 'exploratory', 'Começa sorteando; escolhe o oposto da última ação adversária.', h => h.other.length ? 1 - otherC(h) : .5),
];
const registry = new Map(STRATEGIES.map(s => [s.id, s]));
function validHistory(h) {
    return !!h && Array.isArray(h.own) && Array.isArray(h.other) && h.own.length === h.other.length &&
        Array.from(h.own).every(m => m === 'C' || m === 'B') && Array.from(h.other).every(m => m === 'C' || m === 'B');
}
export function chooseBotMove(id, h, rng = Math.random) {
    if (!validHistory(h))
        throw new Error('As histórias precisam conter somente movimentos válidos de rodadas concluídas, com o mesmo tamanho.');
    const policy = registry.get(id);
    if (!policy)
        throw new Error('Estratégia desconhecida.');
    const probability = policy.cooperationProbability(h), draw = rng();
    if (!(draw >= 0 && draw < 1))
        throw new RangeError('rng deve retornar número em [0, 1).');
    return draw < probability ? 'C' : 'B';
}
export function payoff(a, b) {
    if ((a !== 'C' && a !== 'B') || (b !== 'C' && b !== 'B'))
        throw new RangeError('Movimento inválido.');
    return a === 'C' ? (b === 'C' ? [3, 3] : [0, 5]) : (b === 'C' ? [5, 0] : [1, 1]);
}
const ERROR_MODELS = [{ p: 0, w: .2 }, { p: .005, w: .2 }, { p: .02, w: .25 }, { p: .05, w: .2 }, { p: .10, w: .1 }, { p: .15, w: .05 }];
const logSumExp = (values) => { const hi = Math.max(...values); return hi === -Infinity ? hi : hi + Math.log(values.reduce((t, v) => t + Math.exp(v - hi), 0)); };
function logChoose(n, k) { let s = 0; k = Math.min(k, n - k); for (let i = 1; i <= k; i++)
    s += Math.log((n - k + i) / i); return s; }
function flexibleBaselines(matches, eligible) {
    // Integrate the cooperation probability in each group under Beta(1,1).
    // Broader models guard against confidently naming the closest member of a finite library.
    const partitions = {
        iid: () => 'all',
        memory_one: (h, r) => r === 0 ? 'first' : h.own[r - 1] + h.other[r - 1],
        memory_two: (h, r) => r < 2 ? 'first-' + r : h.own.slice(r - 2, r).join('') + '/' + h.other.slice(r - 2, r).join(''),
        opponent_counts: (h, r) => r === 0 ? 'first' : String(Math.min(3, h.other.slice(Math.max(0, r - 4), r).filter(x => x === 'B').length)),
        phase_3: (_h, r) => r < 3 ? 'early' : 'late',
        phase_6: (_h, r) => r < 6 ? 'early' : 'late',
        phase_9: (_h, r) => r < 9 ? 'early' : 'late',
        periodic_2: (_h, r) => String(r % 2),
        periodic_3: (_h, r) => String(r % 3),
        periodic_4: (_h, r) => String(r % 4),
        periodic_5: (_h, r) => String(r % 5),
    };
    return Object.entries(partitions).map(([id, partition]) => {
        const groups = new Map();
        for (const h of matches)
            for (let r = 0; r < h.own.length; r++) {
                if (!eligible(h, r))
                    continue;
                const key = partition(h, r);
                let g = groups.get(key);
                if (!g) {
                    g = { n: 0, c: 0 };
                    groups.set(key, g);
                }
                g.n++;
                g.c += Number(h.own[r] === 'C');
            }
        const logEvidence = Array.from(groups.values()).reduce((sum, g) => sum - Math.log(g.n + 1) - logChoose(g.n, g.c), 0);
        return { id, logEvidence };
    }).sort((a, b) => b.logEvidence - a.logEvidence || a.id.localeCompare(b.id));
}
export function scoreStrategies(matches) {
    if (!Array.isArray(matches) || Array.from(matches).some(h => !validHistory(h) || (h.observed !== undefined && (!Array.isArray(h.observed) || h.observed.length !== h.own.length || Array.from(h.observed).some(v => typeof v !== 'boolean')))))
        throw new Error('História ou máscara de elegibilidade inválida.');
    const eligible = (h, r) => h.observed?.[r] !== false;
    const nonempty = matches.filter(h => h.own.some((_, i) => eligible(h, i))), decisions = nonempty.reduce((n, h) => n + h.own.filter((_, i) => eligible(h, i)).length, 0), cooperations = nonempty.reduce((n, h) => n + h.own.filter((v, i) => eligible(h, i) && v === 'C').length, 0);
    const contexts = { CC: 0, CB: 0, BC: 0, BB: 0 };
    for (const h of nonempty)
        for (let r = 1; r < h.own.length; r++)
            if (eligible(h, r))
                contexts[(h.own[r - 1] + h.other[r - 1])]++;
    const raw = STRATEGIES.map(s => {
        const logTerms = ERROR_MODELS.map(m => Math.log(m.w));
        for (const h of nonempty)
            for (let r = 0; r < h.own.length; r++) {
                if (!eligible(h, r))
                    continue;
                const p = s.cooperationProbability({ own: h.own.slice(0, r), other: h.other.slice(0, r) });
                for (const [index, err] of ERROR_MODELS.entries()) {
                    const q = p * (1 - err.p) + (1 - p) * err.p, obs = h.own[r] === 'C' ? q : 1 - q;
                    logTerms[index] += Math.log(obs);
                }
            }
        return { id: s.id, name: s.name, logEvidence: logSumExp(logTerms) };
    }).sort((a, b) => b.logEvidence - a.logEvidence || a.id.localeCompare(b.id));
    const norm = logSumExp(raw.map(x => x.logEvidence));
    const candidates = raw.map(x => ({ ...x, relativeWeight: Math.exp(x.logEvidence - norm), marginalLoss: decisions ? -x.logEvidence / decisions : 0 }));
    // Marginal likelihood for independent Bernoulli actions, with unknown bias
    // integrated under a uniform Beta(1,1) prior. This is only a baseline, not a human model.
    const baselines = flexibleBaselines(nonempty, eligible), baselineEvidence = baselines[0].logEvidence;
    return { matches: nonempty.length, decisions, cooperations, contexts, candidates, baselines, baselineEvidence,
        bestGap: raw[0].logEvidence - raw[1].logEvidence, baselineGap: raw[0].logEvidence - baselineEvidence };
}
/** Provisional gates calibrated on the synthetic six-bot campaign; re-validate before any human interpretation. */
export const DEFAULT_THRESHOLDS = { minMatches: 4, minDecisions: 35, minContexts: 2, minContextOccurrences: 3, minLogGap: Math.log(2), minRelativeWeight: .6, minBaselineGap: Math.log(8), maxMarginalLoss: .75 };
function validateThresholds(t) {
    for (const v of [t.minMatches, t.minDecisions, t.minContexts, t.minContextOccurrences])
        if (!Number.isInteger(v) || v < 1)
            throw new RangeError('Limites de amostra precisam ser inteiros positivos.');
    if (t.minContexts > 4 || !Number.isFinite(t.minLogGap) || t.minLogGap < 0 || !Number.isFinite(t.minBaselineGap) || t.minBaselineGap < 0 ||
        !Number.isFinite(t.minRelativeWeight) || t.minRelativeWeight < 0 || t.minRelativeWeight > 1 || !Number.isFinite(t.maxMarginalLoss) || t.maxMarginalLoss < 0)
        throw new RangeError('Limites de evidência inválidos.');
}
function validateEvidence(e) {
    if (!e || !Number.isInteger(e.matches) || e.matches < 0 || !Number.isInteger(e.decisions) || e.decisions < e.matches || !Number.isInteger(e.cooperations) || e.cooperations < 0 || e.cooperations > e.decisions ||
        ![e.baselineEvidence, e.bestGap, e.baselineGap].every(Number.isFinite) || e.bestGap < 0 || !e.contexts ||
        !['CC', 'CB', 'BC', 'BB'].every(k => Number.isInteger(e.contexts[k]) && e.contexts[k] >= 0) ||
        Object.values(e.contexts).reduce((n, v) => n + v, 0) > e.decisions ||
        !Array.isArray(e.candidates) || e.candidates.length !== STRATEGIES.length)
        throw new TypeError('Evidência inválida.');
    const ids = new Set();
    let weight = 0, previous = Infinity;
    for (const c of Array.from(e.candidates)) {
        if (!c || !registry.has(c.id) || ids.has(c.id) || ![c.logEvidence, c.relativeWeight, c.marginalLoss].every(Number.isFinite) || c.relativeWeight < 0 || c.relativeWeight > 1 || c.marginalLoss < 0 || c.logEvidence > previous + 1e-8)
            throw new TypeError('Candidatos inválidos.');
        ids.add(c.id);
        weight += c.relativeWeight;
        previous = c.logEvidence;
    }
    if (Math.abs(weight - 1) > 1e-7 || Math.abs(e.bestGap - (e.candidates[0].logEvidence - e.candidates[1].logEvidence)) > 1e-7 || Math.abs(e.baselineGap - (e.candidates[0].logEvidence - e.baselineEvidence)) > 1e-7)
        throw new TypeError('Evidência inconsistente.');
}
export function assessEvidence(evidence, thresholds = DEFAULT_THRESHOLDS) {
    validateThresholds(thresholds);
    validateEvidence(evidence);
    const t = thresholds, e = evidence, best = e.candidates[0], alternatives = e.candidates.slice(0, 3);
    const out = (status, reason) => ({ status, candidate: status === 'supported' ? best : null, alternatives, reasons: reason, evidence: e });
    const missing = [];
    if (e.matches < t.minMatches)
        missing.push('Poucas partidas');
    if (e.decisions < t.minDecisions)
        missing.push('Poucas escolhas válidas');
    if (Object.values(e.contexts).filter(n => n >= t.minContextOccurrences).length < t.minContexts)
        missing.push('Poucos contextos diferentes com oportunidades suficientes');
    if (missing.length)
        return out('insufficient', missing);
    if (best.marginalLoss > t.maxMarginalLoss || e.baselineGap < t.minBaselineGap)
        return out('unmatched', ['A política conhecida não explica as escolhas melhor que a referências flexíveis, ou o ajuste é baixo.']);
    if (e.bestGap < t.minLogGap || best.relativeWeight < t.minRelativeWeight)
        return out('ambiguous', ['Mais de uma política permanece compatível com o histórico.']);
    return out('supported', ['Aderência relativa suficiente entre as políticas testadas, sob as hipóteses do modelo. Não é identidade, personalidade nem probabilidade calibrada de uma pessoa seguir uma regra.']);
}
export function classifyStrategies(matches, thresholds = DEFAULT_THRESHOLDS) { return assessEvidence(scoreStrategies(matches), thresholds); }
/** Six contrasting conditions for an optional, unranked lab campaign.
 *  Randomize order; reveal the bot only after finishing the experiment. */
export const LAB_CAMPAIGN = ['all_c', 'all_b', 'tft', 'generous_tft', 'hard_prober', 'pavlov'];
