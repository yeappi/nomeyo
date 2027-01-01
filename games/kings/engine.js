/* キングスカップのルール部分。画面には触らない */
(function (root) {
  const SUITS = ['S', 'H', 'D', 'C'];
  /* 人数ごとの重さ [グイ1回, 真ん中の杯]（レート1の時の杯数）
     どの人数でも1人平均が約40杯（レート1）になり、マスハイと揃う。自動対戦で出した値 */
  const WEIGHT = { 2: [3, 8], 3: [2, 4], 4: [2, 10], 5: [3, 5], 6: [3, 9], 7: [3, 12], 8: [4, 5], 9: [4, 8], 10: [4, 8], 11: [4, 12], 12: [4, 12] };
  const AVG = 40;
  const amounts = (n, rate) => { const w = WEIGHT[Math.min(12, Math.max(2, n))]; return { gui: w[0] * rate, cup: w[1] * rate }; };
  const GAP = 3;  // 隣り合うこの枚数分の隙間ができたら、輪が切れる

  /* 数字ごとの指示
     who  : 最初から飲むことになっている人（s, 引いた人）=> 番号の配列
     pick : 'one' 1人選ぶ / 'many' 何人でも選ぶ。who と両方ある時は、選び直しもできる
     act  : 飲む以外の効果 */
  const others = (s, t) => s.names.map((_, i) => i).filter(i => i !== t);
  const sex = k => (s, t) => { const l = s.names.map((_, i) => i).filter(i => s.sex[i] === k); return l.length ? l : [t]; };
  const sides = (s, t) => { const n = s.names.length; return [...new Set([(t + n - 1) % n, (t + 1) % n])]; };
  const RULES = {
    1: { t: '引いた人以外がグイ', who: others },
    2: { t: '指名された人がグイ', d: '引いた人が1人を指名する', pick: 'one' },
    3: { t: '引いた人がグイ', who: (s, t) => [t] },
    4: { t: '女子がグイ', d: 'いなければ引いた人が飲む', who: sex('f') },
    5: { t: '引いた人の左右がグイ', who: sides },
    6: { t: '男子がグイ', d: 'いなければ引いた人が飲む', who: sex('m') },
    7: { t: '片手を上げろ！', d: '一番遅い人がグイ', pick: 'one' },
    8: { t: '連帯責任の相棒を決める', d: '片方が飲む時は、もう片方も飲む。次の8が出たら解消', pick: 'one', act: 'pair' },
    9: { t: '好きなゲーム', d: '引いた人がゲームを決める。負けた人がグイ', pick: 'many' },
    10: { t: '次のターンは3枚引く', d: '引いた人の、次の番から', act: 'triple' },
    11: { t: '好きなルールを作る', d: '破った人はグイ。ゲームが終わるまで続く', act: 'rule' },
    12: { t: 'クエスチョンマスター', d: '引いた人の質問に答えたらグイ。次のQが出たら交代', act: 'qm' },
    13: { t: '4枚目を引いた人が、真ん中の杯を飲み干す', act: 'king' },
    JOKER: { t: '2枚目を引いた人が、真ん中の杯の2倍を飲む', act: 'joker' },
  };

  /* 2人用。相手が1人しかいないと意味が重なるカードを差し替える */
  const duo = s => s.names.length === 2;
  const mixed = s => s.sex.includes('f') && s.sex.includes('m');
  const both = () => [0, 1];
  const last = c => (s, t) => { const i = s.lastBy && s.lastBy[c]; return [i === undefined || i === null ? t : i]; };
  const DUO = {
    1: { t: '相手がグイ', who: others },
    2: { t: 'じゃんけん！', d: '負けた方がグイ', pick: 'one' },
    5: { t: '2人で乾杯', d: '両方グイ', who: both },
    8: { t: '次は道連れ', d: '次にどちらかが飲む時、もう片方も飲む。1回だけ', who: others, act: 'pair', fixed: true },
  };
  const SAME = { // 2人が男女の組み合わせでない時
    4: { t: '最後に黒を引いた人がグイ', d: 'この札の前に、黒を引いた人。いなければ引いた人', who: last('B') },
    6: { t: '最後に赤を引いた人がグイ', d: 'この札の前に、赤を引いた人。いなければ引いた人', who: last('R') },
  };
  // 今の人数での指示。s は {names, sex} があればいい
  const rule = (s, r) => duo(s) && (DUO[r] || (!mixed(s) && SAME[r])) || RULES[r];

  function create(players, rate, rnd = Math.random) {
    const deck = [];
    // 2人の時は30枚。KとJOKERは全部残し、ほかは黒と赤を1枚ずつにする
    for (const s of SUITS) for (let r = 1; r <= 13; r++) if (players.length > 2 || r === 13 || 'SH'.includes(s)) deck.push({ r, s });
    deck.push({ r: 'JOKER', s: 'R' }, { r: 'JOKER', s: 'B' });
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    return {
      deck, rate, ...amounts(players.length, rate), names: players.map(p => p.name), sex: players.map(p => p.sex || ''), d: players.map(() => 0),
      turn: Math.floor(rnd() * players.length), draws: 1, triple: players.map(() => false),
      kings: 0, jokers: 0, pair: null, qm: null, rules: [], pop: null, over: false,
      lastBy: { B: null, R: null }, // 黒と赤を最後に引いた人
      broken: false, // 輪が切れたか。切れるのは1ゲームに1回だけ
    };
  }
  const left = s => s.deck.filter(c => !c.out).length;

  // i を抜いた時の、i を含む隙間の長さ
  function gap(s, i) {
    const n = s.deck.length; let g = 1;
    for (const d of [1, n - 1]) for (let j = (i + d) % n; s.deck[j].out && j !== i && g < n; j = (j + d) % n) g++;
    return g;
  }

  // 引く。出たカードの内容を s.pop に置く
  function draw(s, i) {
    const c = s.deck[i];
    if (s.over || s.pop || !c || c.out) return false;
    c.out = true;
    const R = rule(s, c.r);
    const p = { i, r: c.r, s: c.s, sel: R.who ? R.who(s, s.turn) : [], pick: R.pick || (R.who && !R.fixed ? 'many' : null), act: R.act || null, amt: s.gui };
    if (s.lastBy) s.lastBy['HDR'.includes(c.s) ? 'R' : 'B'] = s.turn;
    if (R.act === 'pair') s.pair = null; // 前の相棒はここで解消
    if (R.act === 'qm') s.qm = s.turn;
    if (R.act === 'triple') s.triple[s.turn] = true;
    if (R.act === 'king' && ++s.kings === 4) { p.sel = [s.turn]; p.amt = s.cup; p.hit = true; }
    if (R.act === 'joker' && ++s.jokers === 2) { p.sel = [s.turn]; p.amt = s.cup * 2; p.hit = true; }
    if (!s.broken && gap(s, i) >= GAP) { s.broken = true; p.brk = true; }
    s.pop = p;
    return true;
  }
  // 番の外で、ルール違反やクエスチョンマスターに答えた人が飲む
  function foul(s) {
    if (s.over || s.pop) return false;
    s.pop = { foul: true, sel: [], pick: 'many', amt: s.gui };
    return true;
  }
  const drinks = p => !['pair', 'triple', 'rule', 'qm'].includes(p.act) && (!['king', 'joker'].includes(p.act) || !!p.hit);

  function toggle(s, i) {
    const p = s.pop;
    if (!p || !p.pick || (p.act === 'pair' && i === s.turn)) return false;
    if (p.pick === 'one') p.sel = [i];
    else p.sel = p.sel.includes(i) ? p.sel.filter(x => x !== i) : [...p.sel, i];
    return true;
  }
  // 連帯責任を足した、実際に飲む人
  function drinkers(s) {
    const p = s.pop;
    if (!p || !drinks(p)) return [];
    const a = p.sel.slice();
    if (s.pair && s.pair.some(i => a.includes(i))) for (const i of s.pair) if (!a.includes(i)) a.push(i);
    return a;
  }
  const ready = s => !!s.pop && (s.pop.foul || !s.pop.pick || s.pop.sel.length > 0);

  // カードの処理を終えて次へ。text は 11 で作ったルール
  function done(s, text) {
    const p = s.pop;
    if (!ready(s)) return false;
    const who = drinkers(s);
    for (const i of who) s.d[i] += p.amt;
    if (duo(s) && who.length > p.sel.length) s.pair = null; // 2人用の道連れは1回で終わり
    if (p.act === 'pair') s.pair = [s.turn, p.sel[0]];
    if (p.act === 'rule' && String(text || '').trim()) s.rules.push(String(text).trim().slice(0, 24));
    s.pop = null;
    if (p.foul) return true;
    // カードの処理のあとに、輪を切った分を飲む。番はまだ進めない
    if (p.brk) { s.pop = { cut: true, sel: [s.turn], pick: null, amt: s.gui }; return true; }
    if (s.kings === 4 && s.jokers === 2) { s.over = true; return true; }
    if (--s.draws <= 0) {
      s.turn = (s.turn + 1) % s.names.length;
      s.draws = s.triple[s.turn] ? 3 : 1;
      s.triple[s.turn] = false;
    }
    return true;
  }
  root.Kings = { RULES, rule, duo, GAP, gap, AVG, amounts, create, left, draw, foul, toggle, drinkers, drinks, ready, done };
})(typeof window === 'undefined' ? module.exports : window);
