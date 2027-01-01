/* キングスカップのルール部分。画面には触らない */
(function (root) {
  const SUITS = ['S', 'H', 'D', 'C'];
  const SHOT = 1; // ショット1杯分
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
    12: { t: 'クエスチョンマスター', d: '引いた人の質問に答えたらグイ。次の12が出たら交代', act: 'qm' },
    13: { t: '4枚目を引いた人がショット', act: 'king' },
    JOKER: { t: '2枚目を引いた人がショット2杯', act: 'joker' },
  };

  function create(players, rate, rnd = Math.random) {
    const deck = [];
    for (const s of SUITS) for (let r = 1; r <= 13; r++) deck.push({ r, s });
    deck.push({ r: 'JOKER', s: 'R' }, { r: 'JOKER', s: 'B' });
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    return {
      deck, rate, names: players.map(p => p.name), sex: players.map(p => p.sex || ''), d: players.map(() => 0),
      turn: Math.floor(rnd() * players.length), draws: 1, triple: players.map(() => false),
      kings: 0, jokers: 0, pair: null, qm: null, rules: [], pop: null, over: false,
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
    const R = RULES[c.r];
    const p = { i, r: c.r, s: c.s, sel: R.who ? R.who(s, s.turn) : [], pick: R.pick || (R.who ? 'many' : null), act: R.act || null, amt: s.rate };
    if (R.act === 'pair') s.pair = null; // 前の相棒はここで解消
    if (R.act === 'qm') s.qm = s.turn;
    if (R.act === 'triple') s.triple[s.turn] = true;
    if (R.act === 'king' && ++s.kings === 4) { p.sel = [s.turn]; p.amt = SHOT; p.hit = true; }
    if (R.act === 'joker' && ++s.jokers === 2) { p.sel = [s.turn]; p.amt = SHOT * 2; p.hit = true; }
    if (!s.broken && gap(s, i) >= GAP) { s.broken = true; p.brk = true; }
    s.pop = p;
    return true;
  }
  // 番の外で、ルール違反やクエスチョンマスターに答えた人が飲む
  function foul(s) {
    if (s.over || s.pop) return false;
    s.pop = { foul: true, sel: [], pick: 'many', amt: s.rate };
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
    for (const i of drinkers(s)) s.d[i] += p.amt;
    if (p.act === 'pair') s.pair = [s.turn, p.sel[0]];
    if (p.act === 'rule' && String(text || '').trim()) s.rules.push(String(text).trim().slice(0, 24));
    s.pop = null;
    if (p.foul) return true;
    // カードの処理のあとに、輪を切った分を飲む。番はまだ進めない
    if (p.brk) { s.pop = { cut: true, sel: [s.turn], pick: null, amt: s.rate }; return true; }
    if (s.kings === 4 && s.jokers === 2) { s.over = true; return true; }
    if (--s.draws <= 0) {
      s.turn = (s.turn + 1) % s.names.length;
      s.draws = s.triple[s.turn] ? 3 : 1;
      s.triple[s.turn] = false;
    }
    return true;
  }
  root.Kings = { RULES, GAP, gap, SHOT, create, left, draw, foul, toggle, drinkers, drinks, ready, done };
})(typeof window === 'undefined' ? module.exports : window);
