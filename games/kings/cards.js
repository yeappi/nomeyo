/* トランプの絵。ほかのトランプゲームでも使える。Cards.face({r:1〜13 か 'JOKER', s:'S'|'H'|'D'|'C'}) */
const Cards = (() => {
  const RED = '#e01f5a', INK = '#1a1040';
  const SUIT = {
    H: '<path d="M0 9C-13-1-9.5-10-4.5-9.5-1.5-9.2 0-6.5 0-4.8 0-6.5 1.5-9.2 4.5-9.5 9.5-10 13-1 0 9z"/>',
    D: '<path d="M0-10.5 7.8 0 0 10.5-7.8 0z"/>',
    S: '<path d="M0-10.500C11-1 9.5 6.5 5 6.5 2.7 6.5 1.2 5 .8 4L2.8 10.500H-2.800L-.8 4C-1.2 5-2.7 6.5-5 6.5-9.5 6.5-11-1 0-10.500z"/>',
    C: '<circle cy="-5.3" r="4.7"/><circle cx="-5" cy="2.2" r="4.7"/><circle cx="5" cy="2.2" r="4.7"/><path d="M-1.2-2H1.200L2.9 10.500H-2.900z"/>',
  };
  const L = 31, R = 69, C = 50;
  const PIPS = {
    2: [[C, 30], [C, 110]], 3: [[C, 30], [C, 70], [C, 110]], 4: [[L, 30], [R, 30], [L, 110], [R, 110]],
    5: [[L, 30], [R, 30], [C, 70], [L, 110], [R, 110]], 6: [[L, 30], [R, 30], [L, 70], [R, 70], [L, 110], [R, 110]],
    7: [[L, 30], [R, 30], [C, 50], [L, 70], [R, 70], [L, 110], [R, 110]],
    8: [[L, 30], [R, 30], [C, 50], [L, 70], [R, 70], [C, 90], [L, 110], [R, 110]],
    9: [[L, 30], [R, 30], [L, 57], [R, 57], [C, 70], [L, 83], [R, 83], [L, 110], [R, 110]],
    10: [[L, 30], [R, 30], [C, 43], [L, 57], [R, 57], [L, 83], [R, 83], [C, 97], [L, 110], [R, 110]],
  };
  // 絵札の冠。Kは王冠、Qはティアラ、Jは羽根つき帽子
  const HEAD = {
    13: '<path d="M-19 9-22-9-11-1 0-15 11-1 22-9 19 9z"/><circle cy="-17" r="2.6"/><circle cx="-23" cy="-11" r="2.4"/><circle cx="23" cy="-11" r="2.4"/><path d="M-19 12.500H19V16H-19z"/>',
    12: '<path d="M-21 9Q-19-6-12-5-8-4-7 1-5-13 0-13 5-13 7 1 8-4 12-5 19-6 21 9 0 2-21 9z"/><circle cy="-16.5" r="3"/><circle cx="-13" cy="-9" r="2.2"/><circle cx="13" cy="-9" r="2.2"/>',
    11: '<path d="M-20 9Q0 1 20 9L21 13Q0 6-21 13z"/><path d="M-14 6Q-13-7 1-7 13-7 14 6 0 0-14 6z"/><path d="M8-6Q12-20 24-18 22-6 11-2z"/>',
  };
  const name = r => ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[r] || String(r));
  function face(c) {
    const joker = c.r === 'JOKER', col = joker ? (c.s === 'R' ? RED : INK) : 'HD'.includes(c.s) ? RED : INK;
    const pip = (x, y, k, flip) => `<g transform="translate(${x} ${y}) scale(${k})${flip ? ' rotate(180)' : ''}">${SUIT[c.s]}</g>`;
    let mid, corner;
    if (joker) {
      mid = `<path d="M50 78Q26 80 20 54 36 54 40 64 38 36 50 30 62 36 60 64 64 54 80 54 74 80 50 78z"/><circle cx="20" cy="51" r="4.5"/><circle cx="80" cy="51" r="4.5"/><circle cx="50" cy="26" r="4.5"/><path d="M28 84H72V90H28z"/><text x="50" y="112" font-size="16" text-anchor="middle">JOKER</text>`;
      corner = 'JOKER'.split('').map((k, i) => `<text x="9.5" y="${17 + i * 11}" font-size="11" text-anchor="middle">${k}</text>`).join('');
    } else {
      corner = `<text x="11" y="19" font-size="${c.r === 10 ? 15 : 18}" text-anchor="middle"${c.r === 10 ? ' letter-spacing="-1.5"' : ''}>${name(c.r)}</text>${pip(11, 30, .6)}`;
      if (c.r === 1) mid = pip(50, 70, 2.9);
      else if (c.r > 10) mid = `<rect x="23" y="17" width="54" height="106" rx="5" fill="${col}" fill-opacity=".07" stroke="${col}" stroke-width="1.3"/><g transform="translate(50 44)">${HEAD[c.r]}</g><g transform="translate(50 96) rotate(180)">${HEAD[c.r]}</g>${pip(50, 70, 1)}`;
      else mid = PIPS[c.r].map(([x, y]) => pip(x, y, .95, y > 70)).join('');
    }
    return `<svg class="face" viewBox="0 0 100 140" role="img" aria-label="${joker ? 'ジョーカー' : { S: 'スペード', H: 'ハート', D: 'ダイヤ', C: 'クラブ' }[c.s] + 'の' + name(c.r)}"><rect x=".7" y=".7" width="98.6" height="138.6" rx="8" fill="#fffdf8" stroke="#cfc4e6" stroke-width="1.4"/>
      <g fill="${col}" font-family="Georgia,'Times New Roman',serif" font-weight="700">${mid}${corner}<g transform="rotate(180 50 70)">${corner}</g></g></svg>`;
  }
  const back = () => '<svg class="face" viewBox="0 0 100 140" aria-hidden="true"><rect x=".7" y=".7" width="98.6" height="138.6" rx="8" fill="#fffdf8"/><rect x="6" y="6" width="88" height="128" rx="5" fill="#3a1a8c"/><g fill="none" stroke="#ff7ab2" stroke-width="2"><rect x="11" y="11" width="78" height="118" rx="3"/><path d="M50 20 80 70 50 120 20 70z"/><path d="M50 40 68 70 50 100 32 70z"/></g></svg>';
  return { face, back, name };
})();
