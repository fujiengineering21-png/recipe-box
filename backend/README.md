# レシピボックスの裏側（Rails）

画面（frontend）に、レシピのデータを JSON で返すところです。
データは MySQL に保存します。

API の中身は docs/API設計.md にあります。

---

## 大事な注意

ここで動かすデータベースは、開発用です。
本物のレシピは入れないでください。

- 確かめの作業のたびに、中身を消している
- くわしくは、いちばん上の README.md

---

## 版

- Ruby 4.0.10（rbenv。このフォルダの .ruby-version）
- Rails 8.1.4.1
- MySQL 9.7.4（Docker）
- 理由は docs/技術スタック.md

---

## はじめて動かすとき

この backend の中で、順に行います。

1. Ruby の版を合わせる
   - `rbenv install 4.0.10`（入っていなければ）
2. 部品を入れる
   - `bundle install`
3. パスワードの設定を作る
   - `cp .env.example .env`
   - .env を開き、2つのパスワードを入れる
   - 長いランダムな文字にする（例：`openssl rand -hex 24`）
   - .env は GitHub に上げない（.gitignore で止めている）
4. MySQL を動かす
   - `docker compose up -d`
   - 自分の PC からだけつながる（3307 番）
5. データベースの表を作る
   - `bin/rails db:prepare`

---

## 動かす

- MySQL：`docker compose up -d`
- Rails：`bin/rails server`
  - http://localhost:3001 で動く
  - 自分の PC からだけつながる
- 止めるとき
  - Rails：ターミナルで Ctrl + C
  - MySQL：`docker compose stop`

動いているかは、次で確かめられます。

- `curl http://localhost:3001/api/v1/recipes`

---

## 確かめる

- 書き方のチェック：`bin/rubocop`
- 守りのチェック：`bin/brakeman`

自動のテストは、まだありません。
あとでまとめて書きます（イシュー #12）。
