/* チンチロのルール部分。画面には触らない
   全員が振り、一番弱い人が飲む。飲む量は「一番強い人の役の倍率 ×（負けた人がヒフミなら2）」 */
(function (root) {
  const THROWS = 3; // 回数の上限は無し。好きな所でやめられる
  const SPILL = 0.02; // 1投ごとに、サイコロが丼からこぼれる確率

  // 強い順。mult は、この役で勝った時に負けた人の飲む量が何倍になるか
  const HANDS = {
    pinzoro: { n: 'ピンゾロ', d: '1・1・1', mult: 5 },
    arashi: { n: 'アラシ', d: '同じ目が3つ', mult: 3 },
    shigoro: { n: 'シゴロ', d: '4・5・6', mult: 2 },
    eye: { n: '出目', d: '2つ揃って、残りの1つが目。6が強い', mult: 1 },
    none: { n: '目なし', d: '3回振って役なし', mult: 1 },
    spill: { n: 'ションベン', d: '丼からこぼれた。その場で終わり', mult: 1 },
    hifumi: { n: 'ヒフミ', d: '1・2・3。負けたら2倍飲む', mult: 1, lose: 2 },
  };

  function judge(dice, spilled) {
    const [a, b, c] = dice.slice().sort((x, y) => x - y);
    if (spilled) return { k: 'spill', rank: 1 };
    if (a === c) return a === 1 ? { k: 'pinzoro', rank: 30 } : { k: 'arashi', v: a, rank: 20 + a };
    if (a === 4 && b === 5 && c === 6) return { k: 'shigoro', rank: 15 };
    if (a === 1 && b === 2 && c === 3) return { k: 'hifumi', rank: 0 };
    if (a === b) return { k: 'eye', v: c, rank: 3 + c };
    if (b === c) return { k: 'eye', v: a, rank: 3 + a };
    return { k: 'none', rank: 2 };
  }
  const handName = h => h.k === 'eye' ? `${h.v}の目` : h.k === 'arashi' ? `${h.v}のアラシ` : HANDS[h.k].n;

  function create(players, rate, rnd = Math.random) {
    return {
      rate, names: players.map(p => p.name), d: players.map(() => 0), unit: rate, // 1倍の時に飲む量
      round: 1, start: Math.floor(rnd() * players.length), i: 0, throws: 0, hands: players.map(() => null),
      dice: [1, 1, 1], spilled: false, by: null, result: null, over: false,
    };
  }
  const now = s => (s.start + s.i) % s.names.length; // 今振る人

  // 1投。役がつくか3投目なら、その人の番は終わり
  function roll(s, rnd = Math.random) {
    if (s.over || s.result || s.i >= s.names.length) return false;
    const who = now(s);
    s.dice = [0, 0, 0].map(() => 1 + Math.floor(rnd() * 6));
    s.spilled = rnd() < SPILL;
    s.by = who; s.throws++;
    const h = judge(s.dice, s.spilled);
    if (h.k === 'none' && s.throws < THROWS) { s.hand = h; return true; }
    s.hand = s.hands[who] = h;
    s.i++; s.throws = 0;
    if (s.i === s.names.length) settle(s);
    return true;
  }
  function settle(s) {
    const r = s.hands.map(h => h.rank), lo = Math.min(...r), hi = Math.max(...r);
    if (lo === hi) { s.result = { losers: [], amt: 0 }; return; } // 全員同じなら引き分け
    const losers = r.map((x, i) => x === lo ? i : -1).filter(i => i >= 0), top = r.indexOf(hi);
    const win = HANDS[s.hands[top].k].mult, lose = HANDS[s.hands[losers[0]].k].lose || 1;
    s.result = { losers, top, win, lose, amt: s.unit * win * lose };
    for (const i of losers) s.d[i] += s.result.amt;
  }
  // 次の回へ。負けた人から振る
  function next(s) {
    if (!s.result) return false;
    if (s.result.losers.length) s.start = s.result.losers[0];
    s.result = null;
    s.round++; s.i = 0; s.throws = 0; s.by = null; s.hand = null; s.hands = s.names.map(() => null);
    return true;
  }
  root.Chin = { THROWS, HANDS, judge, handName, create, now, roll, next };
})(typeof window === 'undefined' ? module.exports : window);
