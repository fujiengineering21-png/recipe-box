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
2. データの置き場所（ボリューム）を作る
   - `docker volume create recipe-box-personal-db-data`
   - compose の外で作るので、`down -v` でも消えない
   - 作らずに up すると「external volume not found」で止まる
3. 自分用の MySQL を動かす
   - `docker compose -f compose.personal.yaml up -d`
4. 表を作る
   - `RAILS_ENV=personal bin/rails db:prepare`

### ふだんの起動

1. 開発用の Rails が動いていたら、止める（Ctrl + C）
2. `docker compose -f compose.personal.yaml up -d`
3. `RAILS_ENV=personal bin/rails server`
4. 画面（frontend）は、いつもどおり `npm run dev` などで動かす
   - 上の帯に、印が何も出ていないことを確かめる
   - 「開発用」なら、開発用の DB につながっている
   - 「DB を確認できません」なら、Rails か MySQL が止まっている

開発用に戻すときは、Rails を止めて `bin/rails server` で起動し直します。

自分用の MySQL を止めるときは、`stop` を使います。

- `docker compose -f compose.personal.yaml stop`
- `down` は使わない（コンテナを消すため。データは残る）

### 自分の PC からだけ

- Rails は、自分の PC（localhost）だけで待ち受ける
  - config/puma.rb で決めている
- 起動に `-p` や `-b 0.0.0.0` を付けても、ほかの機械には 403 を返す
  - personal の入口で、送り元を確かめている
- Next.js は、npm の命令で起動したときだけ守られる
  - package.json の dev と start に `-H 127.0.0.1` がある
  - `npx next dev` などで直に起動すると、この守りがない

### 鍵（master.key）

- personal は、config/master.key がなくても起動する
- 鍵は、はじめての起動で tmp/local_secret.txt に作る
  - git には入らない
  - SECRET_KEY_BASE を入れれば、そちらを使う

### 表の形が変わったとき

新しい機能で表の形が変わったら、自分用にも足します。

- 先に、控えを取る：`bin/personal-backup`
- `RAILS_ENV=personal bin/rails db:migrate`
- 自分用では、db/schema.rb を書き換えない
  - 表の形の正しい元は、開発用で作った db/schema.rb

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
  - 名前：`recipe-box-personal-日付-時刻.sql.gz`
  - 1行目に、取った先の印を書く（`-- recipe-box-backup project=…`）
- 知らせの文が1行でも出たら、失敗として止める
  - MySQL は、読めない所があっても「成功」で終わることがあるため
- 自動で取る仕組みは、まだない。大きく直す前に取る
- 戻した控え（gzip -d で作った *.sql）も、git には入らない

### 控えから戻す

- `bin/personal-restore 控えのファイル`
- 1行目の印が、戻す先と同じ控えだけを受け付ける
  - 試し用・開発用で取った控えや、印のない控えは断る
- 今の表を全部落としてから、控えを流す
  - 控えのあとに足した表や、migrate の記録も消える
- 戻す前に、今の中身の控えを自動で取る
- ターミナルで yes と入力したときだけ動く
- 戻したあと：`RAILS_ENV=personal bin/rails db:migrate`

### うっかり消さないための守り

自分用では、次の操作を Rails が止めます。

- db:drop・db:reset・db:schema:load・db:truncate_all
- db:setup・db:seed:replant・db:migrate:reset・db:purge

守りを外す DISABLE_DATABASE_ENVIRONMENT_CHECK は使いません。

開発用の Rails からは、自分用の DB が見えません。

- database.yml の personal は、RAILS_ENV=personal のときだけ読む
- 開発用で db:drop:all を打っても、自分用には届かない

データの置き場所は compose の外で作るので、次の操作でも消えません。

- `docker compose -f compose.personal.yaml down -v`

止まらない操作もあるので、自分で気をつけます。

- `docker volume rm recipe-box-personal-db-data`
- `docker volume prune -a`
  - 使われていない置き場所を、名前つきでも全部消す
  - 自分用のコンテナを消したあとだと、自分用の置き場所も消える
- mysql に直につないで打つ DROP など
- `RAILS_ENV=personal bin/rails db:rollback`
  - 表や列を消すことがある。先に控えを取る

### ログ

自分用のログは log/personal.log に残ります。

- 残すのは info から。SQL の行は残さない
- 料理名・材料・メモ・URL・検索の言葉は [FILTERED] にする
- それでも、エラーの文などに名前が入ることはありうる
- GitHub には上げない（.gitignore で止めている）

---

## 確かめる

- 書き方のチェック：`bin/rubocop`
- 守りのチェック：`bin/brakeman`

自動のテストは、まだありません。
あとでまとめて書きます（イシュー #12）。
