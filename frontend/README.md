# レシピボックスの表側（Next.js）

画面を作るところです。
裏側（Rails）の API からレシピを取って出します。

---

## 版

- Next.js 16.5.2、Node.js 26.15.0
- 理由は docs/技術スタック.md の 3.7・3.8

---

## はじめて動かすとき

1. 裏側の MySQL と Rails を動かす（backend の中で）
   - `docker compose up -d`
   - `bin/rails server`（3001 番で動く）
2. この frontend の中に入る
3. Node.js の版を合わせる
   - `nvm use 26.15.0`
4. 部品を入れる
   - `npm install`
5. 住所の設定を作る
   - `cp .env.example .env.local`

---

## 動かす

- `npm run dev`
- ブラウザで http://localhost:3000 を開く
  - 自分の PC からだけつながる（127.0.0.1 で待ち受ける）
  - 同じ Wi-Fi のスマホからは開けない
- 止めるときは、ターミナルで Ctrl + C

裏側を開発用で動かしているときは、上の帯に「開発用」の印が出ます。

- 自分用（本物のレシピ）のときは、印は出ない
- 裏側か DB が止まっているときは「DB を確認できません」が出る
- 起動は `npm run dev`・`npm start` で行う
  - どちらも、自分の PC だけで待ち受ける（-H 127.0.0.1）
- 切り替え方は backend/README.md の「自分用のデータベース」

---

## 確かめる

- 書き方のチェック：`npm run lint`
- 本番用に組み立てる：`npm run build`
