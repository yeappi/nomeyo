/* 全ゲーム共通のプレイヤー管理。端末の中にだけ保存する */
(function () {
  const KEY = 'nomeyo.players', MAX = 12;
  let mem = null;
  function load() {
    if (mem) return mem;
    try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!Array.isArray(mem) || !mem.length) mem = [{ name: 'プレイヤー1' }];
    return mem;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} }
  window.Players = {
    MAX,
    list: () => load().slice(),
    add() {
      const l = load();
      if (l.length >= MAX) return false;
      let n = 1;
      while (l.some(p => p.name === 'プレイヤー' + n)) n++;
      l.push({ name: 'プレイヤー' + n }); save(); return true;
    },
    rename(i, name) { name = name.trim().slice(0, 10); if (name) { load()[i].name = name; save(); } },
    remove(i) { if (load().length > 1) { mem.splice(i, 1); save(); } },
  };
})();
