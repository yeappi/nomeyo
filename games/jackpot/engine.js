/* ジャックポット（シャット・ザ・ボックス）のルール部分。画面には触らない
   サイコロ2個の合計ぴったりになるように1〜9の札を倒す。倒せなくなったら終わりで、残った数の合計が点
   1周して一番多く残した人が飲む。全部倒したらジャックポットで、他の全員が飲む */
(function (root) {
  const N = 9, JACK = 2; // JACK: ジャックポットの時に飲む量の倍率

  function create(players, rate, rnd = Math.random) {
    return {
      rate, names: players.map(p => p.name), d: players.map(() => 0),
      round: 1, start: Math.floor(rnd() * players.length), i: 0, left: players.map(() => null),
      up: Array(N).fill(true), sel: [], dice: [6, 5], total: null, by: null, ended: false, result: null, over: false,
    };
  }
  const now = s => (s.start + s.i) % s.names.length;
  const ups = s => s.up.map((u, k) => u ? k + 1 : 0).filter(Boolean);
  const sum = a => a.reduce((x, y) => x + y, 0);
  // a の中から、合計が t になる組があるか
  const reach = (a, t) => t === 0 || (t > 0 && a.some((x, k) => x <= t && reach(a.slice(k + 1), t - x)));
  // サイコロ1個も選べるのは、7以上が全部倒れてから
  const oneOk = s => !s.ended && ups(s).every(x => x <= 6);

  function roll(s, n = 2, rnd = Math.random) {
    if (s.over || s.result || s.total !== null || s.i >= s.names.length) return false;
    if (s.ended) { s.up = Array(N).fill(true); s.ended = false; n = 2; } // 次の人の番
    if (n === 1 && !oneOk(s)) n = 2;
    s.by = now(s); s.sel = [];
    s.dice = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 6));
    s.total = sum(s.dice);
    if (!reach(ups(s), s.total)) finish(s);
    return true;
  }
  // 今押せる札。選んだ分と合わせて、合計ぴったりにできるものだけ
  function can(s, x) {
    if (s.total === null || !s.up[x - 1] || s.sel.includes(x)) return false;
    const rest = s.total - sum(s.sel) - x;
    return rest >= 0 && reach(ups(s).filter(y => y !== x && !s.sel.includes(y)), rest);
  }
  // 札を選ぶ。もう一度押すと戻す。ぴったりになったら倒れて 'down' を返す
  function tap(s, x) {
    if (s.total === null) return false;
    if (s.sel.includes(x)) { s.sel = s.sel.filter(y => y !== x); return 'off'; }
    if (!can(s, x)) return false;
    s.sel.push(x);
    if (sum(s.sel) < s.total) return 'on';
    for (const y of s.sel) s.up[y - 1] = false;
    s.sel = []; s.total = null;
    if (!ups(s).length) finish(s);
    return 'down';
  }
  function finish(s) {
    const who = now(s);
    s.left[who] = sum(ups(s)); s.total = null; s.sel = []; s.ended = true; s.i++;
    if (s.left[who] === 0) { // ジャックポット。その場でこの回は終わり
      const losers = s.names.map((_, i) => i).filter(i => i !== who);
      return settle(s, { jack: who, losers, amt: s.rate * JACK });
    }
    if (s.i < s.names.length) return;
    const hi = Math.max(...s.left), losers = s.left.map((x, i) => x === hi ? i : -1).filter(i => i >= 0);
    settle(s, { losers: losers.length === s.names.length ? [] : losers, amt: s.rate });
  }
  function settle(s, r) { s.result = r; for (const i of r.losers) s.d[i] += r.amt; }
  // 次の回へ。飲んだ人から（ジャックポットの時は、出した人から）
  function next(s) {
    if (!s.result) return false;
    s.start = s.result.jack ?? s.result.losers[0] ?? s.start;
    s.result = null; s.round++; s.i = 0; s.by = null; s.left = s.names.map(() => null);
    s.up = Array(N).fill(true); s.ended = false; s.total = null;
    return true;
  }
  root.Jack = { N, JACK, create, now, ups, sum, oneOk, can, roll, tap, next };
})(typeof window === 'undefined' ? module.exports : window);
