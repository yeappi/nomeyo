/* マスハイのルール部分。画面には触らない（バランス調整はここだけ直せばいい） */
(function (root) {
  const SIZE = 8, MIN_DIG = 3, RELEASE = 3; // RELEASE: ハズレで飲む倍率

  // d は2人用、m は3人以上の時の説明。
  // 効果マス。系統ごとに1種 + 残りから1種 = 5種を2マスずつ入れる
  const FX = {
    swap:    { g: '移す', n: '入れ替え', d: 'お互いの溜まりを交換', m: '1人選んで、溜まりを交換' },
    push:    { g: '移す', n: '押しつけ', d: '自分の分を最大2杯、相手へ移す', m: '自分の分を最大2杯、選んだ1人へ移す' },
    split:   { g: '移す', n: '割り勘', d: '合計を半分ずつ。端数は掘った人へ', m: '全員の合計を等分。端数は掘った人へ' },
    treat:   { g: '移す', n: 'おごり', d: '相手の分を最大2杯、自分が引き取る', m: '選んだ1人の分を最大2杯、自分が引き取る' },
    flush:   { g: '増減', n: 'お流し', d: '1杯飲めば全員0にして交代。使わなくてもいい' },
    half:    { g: '増減', n: '半額', d: '自分の分が半分。端数は切り捨て' },
    refill:  { g: '増減', n: 'おかわり', d: '全員に＋2杯' },
    boost:   { g: '増減', n: '倍プッシュ', d: '溜まりが多い方だけ2倍。同じなら何もなし', m: '溜まりが一番多い人だけ2倍。同点なら何もなし' },
    train:   { g: '掘り', n: '終電', d: '飲まずに交代。溜まりは残る' },
    more:    { g: '掘り', n: 'もう1軒', d: 'あと2マス掘るまでやめられない' },
    pick:    { g: '掘り', n: '指名', d: '次に掘るマスは相手が決める', m: '次に掘るマスは、次の番の人が決める' },
    show:    { g: '掘り', n: 'ご開帳', d: '好きな1マスを全員に公開。効果はまだ出ない' },
    link:    { g: '勝負', n: '道連れ', d: '次のハズレで、もう1人も自分の溜まりを飲む', m: '次のハズレで、他の全員も自分の溜まりを飲む' },
    bottle:  { g: '勝負', n: 'ボトルキープ', d: '次に自分がハズレを踏んでも3倍にならない' },
    janken:  { g: '勝負', n: 'じゃんけん', d: '負けた方が2人分を全部背負う', m: '負けた1人が全員分を背負う' },
    cheers:  { g: '勝負', n: '乾杯', d: '全員1杯飲む。溜まりはそのまま' },
  };

  // [種類, 値, 枚数]  self=掘った人 / opp=掘った人以外の全員
  const CHARGE = [
    ['self', 1, 9], ['self', 2, 4], ['self', 3, 1],
    ['opp', 1, 12], ['opp', 2, 6], ['opp', 3, 2],
    ['self', -1, 6], ['self', -2, 3], ['self', -3, 1],
    ['opp', -1, 3], ['opp', -2, 1],
  ];

  function shuffle(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickFx(rnd) {
    const out = [], rest = [];
    for (const g of ['移す', '増減', '掘り', '勝負']) {
      const ks = shuffle(Object.keys(FX).filter(k => FX[k].g === g), rnd);
      out.push(ks[0]); rest.push(...ks.slice(1));
    }
    out.push(shuffle(rest, rnd)[0]);
    return out;
  }

  function create(names, rnd = Math.random) {
    const release = 5 + Math.floor(rnd() * 4); // 5〜8。数は画面に出さない
    const tiles = [];
    for (const [k, v, n] of CHARGE) for (let i = 0; i < n; i++) tiles.push({ k, v });
    // ハズレの数に合わせてチャージを増減し、必ず64マスにする
    const drop = (k, v) => tiles.splice(tiles.findIndex(t => t.k === k && t.v === v), 1);
    if (release === 5) tiles.push({ k: 'opp', v: 1 });
    if (release >= 7) drop('opp', 1);
    if (release === 8) drop('self', -1);
    for (let i = 0; i < release; i++) tiles.push({ k: 'release' });
    for (const k of pickFx(rnd)) tiles.push({ k }, { k });
    shuffle(tiles, rnd);
    return {
      tiles, names, turn: Math.floor(rnd() * names.length),
      p: names.map(() => ({ s: 0, d: 0, b: false })),
      must: MIN_DIG, dug: 0, picking: false, link: false,
      ask: null,    // flush / janken / show / who（相手を1人選ぶ）の入力待ち
      notice: null, // 「飲む」画面。{title, drinks:[{p,n}], next, over}
      last: null,   // 直前に掘ったマス
      over: false,
    };
  }

  const nextOf = s => (s.turn + 1) % s.p.length;
  const others = s => s.p.map((_, i) => i).filter(i => i !== s.turn);
  const total = s => s.p.reduce((a, x) => a + x.s, 0);
  const left = s => s.tiles.filter(t => !t.open).length;
  const canStop = s => !s.over && !s.ask && !s.notice && !s.picking && s.must === 0;

  function around(i) {
    const x = i % SIZE, y = Math.floor(i / SIZE), out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE) out.push(ny * SIZE + nx);
    }
    return out;
  }

  // 周りの未開封チャージの合計。未開封が無ければ null
  function hint(s, i) {
    const ts = around(i).map(j => s.tiles[j]).filter(t => !t.open);
    if (!ts.length) return null;
    const sum = k => ts.reduce((a, t) => a + (t.k === k ? t.v : 0), 0);
    return { self: sum('self'), opp: sum('opp') };
  }

  // 周りの未開封を掘ると、どちらが増えやすいか。+なら掘る人、-なら相手。強さは1〜3、0は五分。未開封が無ければ null
  function lean(s, i) {
    const h = hint(s, i);
    if (!h) return null;
    const d = (h.self - h.opp) / around(i).filter(j => !s.tiles[j].open).length, a = Math.abs(d);
    return Math.sign(d) * (a < 0.12 ? 0 : a < 0.45 ? 1 : a < 0.9 ? 2 : 3);
  }

  const add = (pl, n) => { pl.s = Math.max(0, pl.s + n); };

  function notice(s, title, drinks, opt) {
    drinks = drinks.filter(x => x.n > 0);
    for (const x of drinks) s.p[x.p].d += x.n;
    s.notice = Object.assign({ title, drinks, next: false, over: false }, opt);
  }

  function release(s, final) {
    const me = s.p[s.turn];
    const drinks = [{ p: s.turn, n: Math.max(1, me.b ? me.s : me.s * RELEASE) }];
    me.s = 0; me.b = false;
    if (final || s.link) {
      for (const i of others(s)) { drinks.push({ p: i, n: s.p[i].s }); s.p[i].s = 0; }
      s.link = false;
    }
    notice(s, final ? '最後の1マス' : 'ハズレ', drinks, final ? { over: true } : { next: true });
  }

  // 1人を狙う効果
  function target(s, k, i) {
    const me = s.p[s.turn], op = s.p[i];
    if (k === 'swap') [me.s, op.s] = [op.s, me.s];
    if (k === 'push') { const n = Math.min(2, me.s); me.s -= n; op.s += n; }
    if (k === 'treat') { const n = Math.min(2, op.s); op.s -= n; me.s += n; }
  }

  function dig(s, i) {
    const t = s.tiles[i];
    if (s.over || s.ask || s.notice || !t || t.open) return false;
    t.open = true; s.dug++; s.must = Math.max(0, s.must - 1); s.picking = false;
    s.last = { i, k: t.k, v: t.v };
    const me = s.p[s.turn], end = left(s) === 0;
    let pass = false;
    switch (t.k) {
      case 'self': add(me, t.v); break;
      case 'opp': for (const j of others(s)) add(s.p[j], t.v); break;
      case 'release': release(s, end); return true;
      case 'swap': case 'push': case 'treat':
        if (s.p.length === 2) { target(s, t.k, nextOf(s)); break; }
        if (t.k === 'push' ? !me.s : t.k === 'treat' ? total(s) === me.s : !total(s)) break; // 動かす分が無い
        s.ask = 'who'; return true;
      case 'split': {
        const n = total(s), each = Math.floor(n / s.p.length);
        for (const x of s.p) x.s = each;
        me.s += n - each * s.p.length; break;
      }
      case 'half': me.s = Math.floor(me.s / 2); break;
      case 'refill': for (const x of s.p) x.s += 2; break;
      case 'boost': {
        const top = Math.max(...s.p.map(x => x.s)), who = s.p.filter(x => x.s === top);
        if (who.length === 1) top && (who[0].s *= 2); break;
      }
      case 'train': pass = true; break;
      case 'more': s.must += 2; break;
      case 'pick': s.must = Math.max(1, s.must); s.picking = true; break;
      case 'link': s.link = true; break;
      case 'bottle': me.b = true; break;
      case 'cheers':
        if (end) { for (const x of s.p) x.d++; } // 最後の画面にまとめるため、ここでは加算だけ
        else notice(s, '乾杯', s.p.map((_, j) => ({ p: j, n: 1 })), {});
        break;
      case 'flush': s.ask = 'flush'; return true;
      case 'janken': if (total(s) > 0) { s.ask = 'janken'; return true; } break;
      case 'show': if (s.tiles.some(x => !x.open && !x.shown)) { s.ask = 'show'; return true; } break;
    }
    if (end) {
      release(s, true);
      if (t.k === 'cheers') s.notice.cheers = true;
    } else if (pass) notice(s, '終電', [], { next: true });
    return true;
  }

  // flush: true/false、janken: 負けた人の番号、show: マスの番号、who: 選んだ人の番号
  function answer(s, v) {
    const me = s.p[s.turn], end = left(s) === 0, ask = s.ask;
    if (ask === 'show') {
      const t = s.tiles[v];
      if (!t || t.open || t.shown) return false;
      t.shown = true; s.ask = null; return true;
    }
    if (!ask || (ask === 'who' && (v === s.turn || !s.p[v]))) return false;
    s.ask = null;
    if (ask === 'janken') { const n = total(s); for (const x of s.p) x.s = 0; s.p[v].s = n; }
    if (ask === 'who') target(s, s.last.k, v);
    if (ask === 'flush' && v) {
      for (const x of s.p) x.s = 0;
      if (end) { me.d++; release(s, true); s.notice.drinks[0].n++; return true; }
      notice(s, 'お流し', [{ p: s.turn, n: 1 }], { next: true });
      return true;
    }
    if (end) release(s, true);
    return true;
  }

  function stop(s) {
    if (!canStop(s)) return false;
    const me = s.p[s.turn], n = me.s;
    me.s = 0;
    notice(s, '降りる', [{ p: s.turn, n }], { next: true });
    return true;
  }

  function confirm(s) {
    const n = s.notice;
    if (!n) return;
    s.notice = null;
    if (n.over) s.over = true;
    else if (n.next) { s.turn = nextOf(s); s.must = MIN_DIG; s.dug = 0; s.picking = false; s.last = null; }
  }

  root.Masuhai = { SIZE, MIN_DIG, RELEASE, FX, create, dig, answer, stop, confirm, canStop, left, hint, lean, around, nextOf, others, total };
})(typeof window === 'undefined' ? module.exports : window);
