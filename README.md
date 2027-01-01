# nomeyo

飲みゲーを並べたホーム画面と、各ゲームの見本。ビルド不要の静的サイト。

- `index.html`：ホーム画面。ゲームを足すときは `GAMES` に1行足す
- `shared/neon.css`：全画面共通のネオン配色と枠
- `shared/match.js`：プレイヤーと、ゲームをまたいだ飲んだ量の記録。ゲーム側の使い方は先頭のコメント
- `match/index.html`：マッチ管理（プレイヤー、結果、終了理由、過去のマッチ）
- `games/masuhai/engine.js`：マスハイのルールとマスの枚数
- `games/masuhai/index.html`：マスハイの画面
- `games/kings/`：キングスカップ。`engine.js` がルール、`cards.js` がトランプの絵（ほかのゲームでも使える）
