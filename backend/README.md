# レシピボックスの裏側（Rails）

画面（frontend）に、レシピのデータを JSON で返すところです。
データは MySQL に保存します。

API の中身は docs/API設計.md にあります。

---

## 大事な注意

データベースは、開発用と自分用の2つがあります。

- 開発用（3307 番）：本物のレシピは入れない
  - 確かめの作業のたびに、中身を消している
- 自分用（3308 番）：本物のレシピを入れる
  - 下の「自分用のデータベース」の手順で動かす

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
   - .env を開き、開発用の2つのパスワードを入れる
   - 自分用の2つは、自分用を使うときに入れる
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

## 自分用のデータベース

本物のレシピを入れて、ふだん使うためのデータベースです（F-61）。

開発用とは、次のものが全部別です。

- MySQL のコンテナ：compose.personal.yaml
- データの置き場所（ボリューム）
- ポート：3308
- パスワード：.env の PERSONAL_ で始まる2つ
- Rails の環境：personal

### はじめての準備（1回だけ）

1. .env に、自分用の2つのパスワードを入れる
   - PERSONAL_DB_ROOT_PASSWORD
   - PERSONAL_DB_PASSWORD
   - 開発用とは違う、長いランダムな文字にする
2. 自分用の MySQL を動かす
   - `docker compose -f compose.personal.yaml up -d`
3. 表を作る
   - `RAILS_ENV=personal bin/rails db:prepare`

### ふだんの起動

1. 開発用の Rails が動いていたら、止める（Ctrl + C）
2. `docker compose -f compose.personal.yaml up -d`
3. `RAILS_ENV=personal bin/rails server`
4. 画面（frontend）は、いつもどおり動かす
   - 上の帯に「開発用」の印が出ていないことを確かめる

開発用に戻すときは、Rails を止めて `bin/rails server` で起動し直します。

### 表の形が変わったとき

新しい機能で表の形が変わったら、自分用にも足します。

- 先に、控えを取る：`bin/personal-backup`
- `RAILS_ENV=personal bin/rails db:migrate`

### 控えを取る

- `bin/personal-backup`
- 自分用の MySQL を動かしてから行う
- 控えは、リポジトリの外に置く
  - ふつうは ~/dev-backups/recipe-box（なければ自動で作る）
  - ~/Documents は使わない
    - この Mac では iCloud と同期するため
    - 本物のレシピは、自分の PC だけに置く（要件定義書 Q14）
  - 場所を変えるとき：RECIPE_BOX_BACKUP_DIR に入れる
- 1回で1つのファイルができる。前の控えは消さない
- 自動で取る仕組みは、まだない。大きく直す前に取る

### 控えから戻す

- `bin/personal-restore 控えのファイル`
- 今の中身は、控えの中身に置き換わる
- 戻す前に、今の中身の控えを自動で取る
- ターミナルで yes と入力したときだけ動く
- 戻したあと：`RAILS_ENV=personal bin/rails db:migrate`

### うっかり消さないための守り

自分用では、次の操作を Rails が止めます。

- db:drop・db:reset・db:schema:load・db:truncate_all
- db:setup・db:seed:replant・db:migrate:reset・db:purge

守りを外す DISABLE_DATABASE_ENVIRONMENT_CHECK は使いません。

止まらない操作もあるので、自分で気をつけます。

- `docker compose -f compose.personal.yaml down -v`
  - -v を付けると、データの置き場所ごと消える
  - 止めるときは stop を使う
- `RAILS_ENV=personal bin/rails db:rollback`
  - 表や列を消すことがある。先に控えを取る

### ログ

自分用のログは log/personal.log に残ります。

- 本物のレシピの名前が入ることがある
- GitHub には上げない（.gitignore で止めている）

---

## 確かめる

- 書き方のチェック：`bin/rubocop`
- 守りのチェック：`bin/brakeman`

自動のテストは、まだありません。
あとでまとめて書きます（イシュー #12）。
