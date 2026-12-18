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
- 止めるときは、ターミナルで Ctrl + C

---

## 確かめる

- 書き方のチェック：`npm run lint`
- 本番用に組み立てる：`npm run build`
