# レシピボックスの開発ルール

Claude Code がこのリポジトリで作業するときに守るルール。

GitHub での作業は、次の順で進める。

- イシュー → ブランチ → コミット → PR → マージ

1〜5は、必ず守るルール。

---

## 1. イシューを先に作る（イシュー必須）

- 作業を始める前に、GitHub にイシューを作る（`gh issue create`）
- イシューのない作業は始めない
- イシューには「やること」と「終わりの条件」を書く

---

## 2. ブランチ名は `feature/#イシュー番号-説明`

- 例：`feature/#3-dev-rules`
- 機能の追加だけでなく、修正や文書の変更も `feature/` で始める
- 説明は、英小文字・数字・ハイフンだけにする
  - 日本語と空白は使わない
- 最新の main から作る
  - `git fetch origin`
  - `git switch --no-track -c 'feature/#3-dev-rules' origin/main`
- `--no-track` を付ける
  - 付けないと、送り先が main になってしまう
- ブランチ名に `#` が入るので、コマンドでは引用符で囲む

---

## 3. main に直接 push しない

- main の上でコミットしない
  - 作業の前に `git branch --show-current` で、main にいないことを確かめる
- `git push origin main` はしない
- push するのは、作業ブランチだけ
  - 初回：`git push -u origin 'feature/#3-dev-rules'`
- push は、ユーザーが「push して」と言ったときだけ
  - コミットのあと、push の前に必ず止めて、中身を見せる

---

## 4. PR を必ず作る（PR 必須）

- main への反映は、必ず PR を通す（`gh pr create`）
- PR のタイトルと本文は日本語
- 本文に書くこと
  - 変えたこと
  - 確かめたこと
  - `Closes #イシュー番号`（マージすると、イシューが自動で閉じる）
- マージはユーザーが行う。Claude はマージしない
- マージのあと
  - `git switch main` → `git pull --ff-only origin main` で、手元の main を最新にする
  - 作業ブランチを消すときは、ユーザーに頼む

---

## 5. コミットメッセージは日本語

- 形式：`<種類>: <日本語の説明>`
  - 種類だけ英語のまま：feat・fix・docs・refactor・test・chore
  - 例：`docs: 開発ルールを追加する`
- 本文も日本語で、何を・なぜ変えたかを書く
- 本文の最後に `Refs #イシュー番号` を書く
- 署名行（Co-Authored-By など）は付けない
- コミットの前に `git status` で、入るファイルをユーザーに見せる

---

## 6. 秘密の情報と、本物のレシピを入れない

このリポジトリは公開（PUBLIC）にしている（要件定義書 Q19）。

- 入れないもの
  - `.env` などの秘密の設定
  - API キー・パスワード・トークン・鍵のファイル
  - 自分の本物のレシピのデータ（自分用データベースの中身や、その写し）
- `.gitignore` で止めているが、コミットの前に `git status` でも確かめる
- 鍵やパスワードの文字は、画面に出さない
- 入れてしまったら、すぐに作業を止めてユーザーに伝える

---

## 7. gh で作る・変える前に、アカウントを確かめる

- `gh` でイシュー・PR・設定を作ったり変えたりする前に確かめる
  - `gh api user --jq .login` が `fujiengineering21-png` であること
- 違っていたら、操作を止めてユーザーに聞く

---

## 8. 文書の書き方

ユーザーは Cursor で .md を、プレビューにせず生のまま読む。

- `|` で区切る表は使わない
  - 代わりに「見出し」＋「箇条書き」で書く
- 1行に書くのは1つのことだけ。日本語で40字前後まで
- 章の間は `---` で区切る
- 書いたあと `grep -c '^|' <ファイル>` が 0 であることを確かめる

---

## 9. 版を固定する

- 使う技術の版は、docs/技術スタック.md のとおりに固定する
  - Next.js 16.5.2 / Node.js 26.15.0
  - Rails 8.1.4.1 / Ruby 4.0.10
  - MySQL 9.7.4
- 版を変えるときは、イシューを作って PR で行う
- 困ったときに一段下の版に下げる決まりも、技術スタック.md の2章のとおり

---

## 10. サーバーのポート番号

- 番号は、環境構築のときに決めて、ここに書く
- 決めた番号
  - 裏側（Rails）：3001（backend/config/puma.rb）
  - 表側（Next.js）：3000（frontend/package.json の dev と start）
  - 開発用のデータベース（MySQL）：3307（backend/compose.yaml）
    - 自分の PC（127.0.0.1）からだけつなげる
    - Mac に別の MySQL を入れたときの 3306 と重ねないため
  - 自分用のデータベース（MySQL）：3308（backend/compose.personal.yaml）
    - 本物のレシピが入る。12章の決まりを守る
- どのサーバーも、自分の PC からだけ待ち受ける
  - Rails の personal は backend/config/puma.rb で localhost に決めている
  - Next.js は package.json の -H 127.0.0.1
- TaskBoard と重なる番号は使わない
  - 8080・5173・5433・80
- 決めたあとは、別の番号で起動しない
  - ポートが使われていたら、何が使っているかを調べてユーザーに伝える
- 確かめるために起動したサーバーは、作業の終わりに止める

---

## 11. AWS のデータを消す操作は、毎回ユーザーに確かめる

公開デモ（AWS）を作ってから使う決まり。

- 対象
  - `terraform destroy`、`terraform apply`
  - RDS・スナップショット・バックアップを消す AWS のコマンド
  - 削除の保護を外すコマンド
- 実行の前に、消える物の一覧を見せて、ユーザーの「はい」をもらう
  - 前に「はい」をもらっていても、毎回確かめる
- `python3`・`bash -c` などで包んで、確認を通らない形で動かさない
- 守りは `.claude/settings.json` の `ask`

---

## 12. 自分用のデータベースに触らない

自分用のデータベースには、本物のレシピが入っている（機能一覧 F-61）。

- Claude は、自分用のデータベースを起動しない・読まない・書かない
  - `RAILS_ENV=personal` を付けたコマンドを動かさない
  - `docker compose -f compose.personal.yaml` を動かさない
  - `bin/personal-backup`・`bin/personal-restore` を動かさない
  - 3308 番につながない
  - backend/log/personal.log と、控えのファイルを読まない
- 確かめは、開発用か、試し用の名前で行う
  - 試し用：`docker compose -f compose.personal.yaml -p recipe-box-personal-test`
  - 試し用の置き場所を、先に作る
    - `docker volume create recipe-box-personal-test-db-data`
  - 試し用のパスワードは、シェルの変数で渡す。.env は読まない
  - 控えのスクリプトは、2つの変数で試し用に向ける
    - RECIPE_BOX_PERSONAL_PROJECT=recipe-box-personal-test
    - RECIPE_BOX_BACKUP_DIR=作業用の一時フォルダ
  - 画面の印は、にせの status API を一時ポートに立てると試しやすい
    - Next.js の API_BASE_URL を、そこに向けて起動する
  - 終わったら、試し用だけを消す
    - `down` のあと `docker volume rm recipe-box-personal-test-db-data`
    - external なので、`down -v` では消えない
  - 本物の recipe-box-personal-db-data がないことを確かめる
    - 本物の置き場所は、Claude が作らない
- 自分用を使う作業が要るときは、手順を見せて、ユーザーに頼む
- 守りを外す DISABLE_DATABASE_ENVIRONMENT_CHECK は使わない
