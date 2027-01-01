/* 全ゲーム共通：プレイヤーと、ゲームをまたいだ記録（マッチ）。端末の中にだけ保存する
   ゲーム側がやること：
     Players.list()                         今いるプレイヤー [{id,name}]
     const sid = Match.session()            ゲーム開始時に1つ取る
     Match.report(sid, 'ゲーム名', {id: 杯数})  そのゲームで飲んだ累計を、変わるたびに渡す */
// 単位の「杯」の代わりに出すショットグラス
const GLASS = '<svg class="cup" viewBox="0 0 30 34" role="img" aria-label="杯"><path d="M5.2 13h19.6l-2.3 16.5h-15z" fill="#ff8a3c"/><path d="M3 2.5h24l-4 29H7z" fill="none" stroke="#ffe04d" stroke-width="6" opacity=".28" stroke-linejoin="round"/><path d="M3 2.5h24l-4 29H7z" fill="none" stroke="#fff3b0" stroke-width="2.6" stroke-linejoin="round"/></svg>';
const cups = n => +n.toFixed(2) + GLASS;
const escHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const { Match, Players } = (() => {
  const KEY = 'nomeyo.match', MAX = 12, NAME = 10, HIST = 50;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const fresh = players => ({ id: uid(), start: null, players, games: [] });
  let mem = null; // 保存できない環境でも、開いている間は動くように

  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    d = d && d.cur && Array.isArray(d.hist) ? d : mem;
    if (!d) {
      let old = null; // 前の保存形式から引き継ぐ
      try { old = JSON.parse(localStorage.getItem('nomeyo.players')); } catch (e) {}
      d = { cur: fresh((Array.isArray(old) ? old : []).map(p => ({ id: uid(), name: p.name }))), hist: [] };
      save(d);
    }
    return mem = d;
  }
  function save(d) { mem = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  const edit = f => { const d = load(), r = f(d.cur, d); save(d); return r; };
  const clean = s => String(s || '').trim().slice(0, NAME);
  const total = (m, id) => m.games.reduce((a, g) => a + (g.cups[id] || 0), 0);

  const Players = {
    MAX, NAME,
    list: () => load().cur.players.filter(p => !p.out),
    add: name => edit(m => {
      const l = m.players.filter(p => !p.out);
      if (l.length >= MAX) return false;
      let n = 1;
      while (m.players.some(p => p.name === 'プレイヤー' + n)) n++;
      m.players.push({ id: uid(), name: clean(name) || 'プレイヤー' + n });
      return true;
    }),
    rename: (id, name) => edit(m => { const p = m.players.find(x => x.id === id); if (p && clean(name)) p.name = clean(name); }),
    // 飲んだ記録がある人は「帰った」として結果に残す
    remove: id => edit(m => {
      if (m.games.some(g => g.cups[id])) m.players.find(p => p.id === id).out = true;
      else m.players = m.players.filter(p => p.id !== id);
    }),
    back: id => edit(m => { delete m.players.find(p => p.id === id).out; }),
  };

  const Match = {
    current: () => load().cur,
    history: () => load().hist,
    // 飲んだ量が多い順
    ranking: m => m.players.map(p => ({ ...p, cups: total(m, p.id) })).sort((a, b) => b.cups - a.cups),
    session: () => load().cur.id + ':' + uid(),
    alive: sid => String(sid).split(':')[0] === load().cur.id,
    report: (sid, game, c) => edit(m => {
      if (String(sid).split(':')[0] !== m.id) return; // 終わったマッチの分は足さない
      let g = m.games.find(x => x.sid === sid);
      if (!g && !Object.values(c).some(n => n > 0)) return; // 誰も飲んでいないゲームは残さない
      if (!g) { g = { sid, game, at: Date.now() }; m.games.push(g); m.start = m.start || g.at; }
      g.cups = c;
    }),
    // そのゲームの記録を無かったことにする
    drop: sid => edit(m => { m.games = m.games.filter(g => g.sid !== sid); if (!m.games.length) m.start = null; }),
    // 今のマッチを、履歴に残さず0杯からやり直す
    reset: () => edit((m, d) => { d.cur = fresh(m.players.filter(p => !p.out).map(p => ({ id: p.id, name: p.name }))); }),
    end: reason => edit((m, d) => {
      const done = { ...m, end: Date.now(), reason: String(reason || '').trim().slice(0, 40) };
      d.hist = [done, ...d.hist].slice(0, HIST);
      d.cur = fresh(m.players.filter(p => !p.out).map(p => ({ id: p.id, name: p.name })));
      return done;
    }),
  };
  return { Match, Players };
})();
// 「戻る」で古い画面が出た時は読み直す
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
