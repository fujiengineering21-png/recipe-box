# DB設計：レシピボックス

## この文書について

- 版：v0.7
- 作成日：2026-12-17
- 更新日：2026-12-20
- 状態：下書き（確認待ち）
- 親の文書：要件定義書.md

この文書に書くこと：

- データベースに、どんな表を作るか
- 表ごとの項目（列）
- 表同士のつながり
- データベースで守る決まり

番号の見方：

- F：機能、R：細かい動きのルール（機能一覧.md）
- Q：決定事項（要件定義書.md）

言葉の使い分け：

- 表：データベースのテーブル
- 列：表の項目（カラム）
- 行：表に入る1件分のデータ

---

## 1. 方針

- ログインがないので、使う人の表は作らない（Q2）
- 表は6つ
  - 最初の完成（Must）に必要な分だけにする
- 削除すると、行そのものを消す（F-05）
  - ごみ箱は作らない
  - 「削除済み」の印の列は持たない
- 上限の数は、Rails の側で確かめる（R-04）
  - 例：レシピは500件まで、材料は50行まで
- データベースは、最後の守りとして次を守る
  - 文字数、空を許すか、つながり、重複
  - 詳しくは「4. データベースの決まり」
- 文字は utf8mb4 にする（日本語の特別な漢字も入る形）
  - 名前に絵文字は入れない決まり（R-09）。Rails で止める
- 文字の比べ方（照合順序）は utf8mb4_general_ci
  - ひらがなとカタカナを区別し、英字の大文字と小文字は区別しない（R-20）
  - 試した結果と理由は、技術スタック.md の4章
- MySQL は 9.7.4（技術スタック.md）
- データベースは3つあり、どれも同じ形（Q20）
  - 開発用・自分用・公開デモ用
  - 表の形は、どれも同じ migration で作る
- 手元のデータベースの名前（#40）
  - 開発用：recipe_box_development（3307 番の MySQL）
  - 自動テスト用：recipe_box_test（開発用と同じ MySQL）
  - 自分用：recipe_box_personal（3308 番の、別の MySQL）
    - データの置き場所：recipe-box-personal-db-data（external）
    - 開発用の Rails の設定には、出てこない（personal のときだけ読む）

---

## 2. 表の一覧

- recipes：レシピ
- ingredients：材料（1行に材料1つ）
- steps：作り方の手順（1行に手順1つ）
- categories：カテゴリー
- labels：ラベル
- recipe_labels：レシピとラベルの結び付き

作らない表：

- 買い物リスト（Should）
  - お店でどう見るかを決めてから作る
- 作った記録の歴史
  - 最後に作った日と回数だけを持つ（Q7）
- 材料・手順の ✓
  - 保存しない決まり（F-81・F-82）

---

## 3. 各表の項目

### 型の読み方

- bigint：大きな整数（番号に使う）
- smallint・tinyint：小さな整数
- varchar(n)：n 文字までの文字
- boolean：はい／いいえ
- date：日付だけ
- datetime：日付と時刻

### 全部の表に共通する列

- id：番号（bigint）
  - 自動で付く。表の中で1つだけ（主キー）
- created_at：作った日時（datetime）
- updated_at：最後に変わった日時（datetime）
- この3つは Rails が自動で入れる

### 3.1 recipes（レシピ）

- name：料理名（varchar(50)）
  - 必ず入れる。1〜50字（R-04）
- servings：何人分（tinyint）
  - 空でもよい。1〜20
- category_id：カテゴリーの番号（bigint）
  - categories.id を指す
  - 空なら「未分類」（R-10）
- favorite：★（boolean）
  - 最初は「いいえ」
- url：URL（varchar(2000)）
  - 空でもよい
  - http:// か https:// で始まるもの（R-05）
- memo：メモ（varchar(2000)）
  - 空でもよい
- impression：感想（varchar(2000)）（#52）
  - 空でもよい
  - 長さはメモと同じ
  - 詳細の画面でも書ける（API設計.md 13章）
- last_cooked_on：最後に作った日（date）
  - 空なら「まだ作っていない」
  - 日本時間の日付（R-41）
- cooked_count：作った回数（smallint）
  - 0〜999。最初は0（R-33）
- edited_at：内容を最後に変えた日時（datetime）
  - 一覧の並び順に使う（R-30）
  - 理由は「6. 決めたことと理由」

### 3.2 ingredients（材料）

- recipe_id：どのレシピの材料か（bigint）
  - recipes.id を指す。必ず入る
- position：並び順（smallint）
  - 0 から始まる。小さいほど上
- name：材料の名前（varchar(30)）
  - 必ず入れる。1〜30字
- amount：分量（varchar(20)）
  - 空でもよい。20字まで

### 3.3 steps（作り方の手順）

- recipe_id：どのレシピの手順か（bigint）
  - recipes.id を指す。必ず入る
- position：並び順（smallint）
  - 0 から始まる
  - 画面では +1 して「手順1」と出す
- body：手順の文（varchar(500)）
  - 必ず入れる。1〜500字

### 3.4 categories（カテゴリー）

- name：名前（varchar(20)）
  - 必ず入れる。1〜20字
  - 同じ名前は2つ作れない（R-13）

### 3.5 labels（ラベル）

- name：名前（varchar(20)）
  - 必ず入れる。1〜20字
  - 同じ名前は2つ作れない（R-13）
  - 色が違っても、同じ名前は作れない
- color：色（varchar(10)）
  - 次の6つのどれか
  - green・yellow・orange・red・purple・blue

### 3.6 recipe_labels（レシピとラベルの結び付き）

- recipe_id：レシピの番号（bigint）
  - recipes.id を指す。必ず入る
- label_id：ラベルの番号（bigint）
  - labels.id を指す。必ず入る
- 1行で「このレシピに、このラベルが付いている」を表す

---

## 4. データベースの決まり

画面や Rails を通さずにデータが送られても、
データベースそのものが次の決まりを守ります。

### 4.1 消したときの動き（外部キー）

レシピを消したとき（R-14）：

- そのレシピの材料（ingredients）も消える
  - 決まり：ingredients.recipe_id は ON DELETE CASCADE
- そのレシピの手順（steps）も消える
  - 決まり：steps.recipe_id は ON DELETE CASCADE
- そのレシピとラベルの結び付きも消える
  - 決まり：recipe_labels.recipe_id は ON DELETE CASCADE
- カテゴリーとラベルそのものは消えない

カテゴリーを消したとき（R-11）：

- そのレシピの category_id が空になる
  - ＝ レシピは「未分類」になる
  - 決まり：recipes.category_id は ON DELETE SET NULL
- レシピそのものは消えない

ラベルを消したとき（R-12）：

- そのラベルの結び付きだけが消える
  - 決まり：recipe_labels.label_id は ON DELETE CASCADE
- レシピそのものは消えない

言葉の意味：

- ON DELETE CASCADE
  - 指している先が消えたら、この行も一緒に消す
- ON DELETE SET NULL
  - 指している先が消えたら、この列を空にする

### 4.2 同じものを2回入れない（UNIQUE）

- 同じレシピに、同じラベルは2回付けられない
  - 決まり：recipe_labels の (recipe_id, label_id) の組は UNIQUE
- 同じ名前のカテゴリーは2つ作れない（R-13）
  - 決まり：categories.name は UNIQUE
- 同じ名前のラベルは2つ作れない（R-13）
  - 決まり：labels.name は UNIQUE

### 4.3 空を許さない列（NOT NULL）

- recipes：name、favorite、cooked_count、edited_at
- ingredients：recipe_id、position、name
- steps：recipe_id、position、body
- categories：name
- labels：name、color
- recipe_labels：recipe_id、label_id
- 全部の表の id、created_at、updated_at

### 4.4 入れてよい値の範囲（CHECK）

- labels.color
  - 6色（green・yellow・orange・red・purple・blue）のどれか
- recipes.servings
  - 空か、1〜20
- recipes.cooked_count
  - 0〜999

### 4.5 Rails の側で確かめること

データベースでは決めにくいので、Rails で確かめます。

- 数の上限（R-04）
  - レシピ500件、材料50行、手順30個
  - カテゴリー30個、ラベル30個
- 空白だけの入力は「空」として扱う（R-02）
- URL の形（R-05）
- 最後に作った日は、今日より先にしない（R-33）
- 回数が0なら、最後に作った日も空にする（R-33）
- 名前に使えない字（R-09）
  - 料理名・カテゴリー名・ラベル名：絵文字
  - カテゴリー名・ラベル名：特別な漢字（U+10000 より後ろの字）
  - 理由：照合順序が、これらをどれも同じ字と見なす
  - そのままだと、4.2 の UNIQUE が別の名前を断ってしまう
- 選んだカテゴリーとラベルが、まだあるか
  - ないときは、外部キーで断られる前に 422 で知らせる

---

## 5. 表同士のつながり

### 5.1 文で説明

- カテゴリー1つに、レシピがたくさん
  - レシピのカテゴリーは、0か1つ
  - 0のときが「未分類」
- レシピ1つに、材料がたくさん
- レシピ1つに、手順がたくさん
- レシピとラベルは「たくさん対たくさん」
  - 1つのレシピに、ラベルがたくさん
  - 1つのラベルは、たくさんのレシピに付く
  - 間に recipe_labels を置いて結ぶ

### 5.2 ER図（Mermaid）

記号の見方：

- PK：その表の番号（主キー）
- FK：ほかの表の番号を指す列（外部キー）
- UK：同じ値を2つ入れられない列

```mermaid
erDiagram
    categories |o--o{ recipes : "分ける"
    recipes ||--o{ ingredients : "持つ"
    recipes ||--o{ steps : "持つ"
    recipes ||--o{ recipe_labels : "付けられる"
    labels ||--o{ recipe_labels : "付く"

    recipes {
        bigint id PK "番号"
        varchar(50) name "料理名"
        tinyint servings "何人分（空でもよい）"
        bigint category_id FK "カテゴリー（空＝未分類）"
        boolean favorite "★"
        varchar(2000) url "URL（空でもよい）"
        varchar(2000) memo "メモ（空でもよい）"
        varchar(2000) impression "感想（空でもよい）"
        date last_cooked_on "最後に作った日（空でもよい）"
        smallint cooked_count "作った回数"
        datetime edited_at "内容を変えた日時（並び順）"
        datetime created_at "作った日時"
        datetime updated_at "変わった日時"
    }
    ingredients {
        bigint id PK "番号"
        bigint recipe_id FK "レシピ"
        smallint position "並び順"
        varchar(30) name "材料の名前"
        varchar(20) amount "分量（空でもよい）"
        datetime created_at "作った日時"
        datetime updated_at "変わった日時"
    }
    steps {
        bigint id PK "番号"
        bigint recipe_id FK "レシピ"
        smallint position "並び順"
        varchar(500) body "手順の文"
        datetime created_at "作った日時"
        datetime updated_at "変わった日時"
    }
    categories {
        bigint id PK "番号"
        varchar(20) name UK "名前"
        datetime created_at "作った日時"
        datetime updated_at "変わった日時"
    }
    labels {
        bigint id PK "番号"
        varchar(20) name UK "名前"
        varchar(10) color "色（6つのどれか）"
        datetime created_at "作った日時"
        datetime updated_at "変わった日時"
    }
    recipe_labels {
        bigint id PK "番号"
        bigint recipe_id FK "レシピ"
        bigint label_id FK "ラベル"
        datetime created_at "作った日時"
        datetime updated_at "変わった日時"
    }
```

---

## 6. 決めたことと理由

### 材料と手順は、別の表にする

- 決定：1つの長い文にまとめず、1行ずつ表に入れる
- 理由：
  - 材料で検索（F-24）で、材料を1つずつ探すため
  - 買い物リスト（F-40）で、材料を1つずつ使うため
  - 行ごとの上限（R-04）を確かめやすい

### 「未分類」は表に入れない

- 決定：category_id を空にして表す
- 理由：未分類は、作ったり消したりできない（R-10）

### 並び順用に edited_at を別に持つ

- 決定：内容を変えた日時を、updated_at とは別に持つ
- 理由：
  - Rails の updated_at は、★や「作った」でも変わる
  - R-30 では、★と「作った」で並び順を変えない
- edited_at を変えるのは、次のときだけ
  - レシピを登録したとき
  - 編集画面で「保存」したとき

### 作った記録は、レシピの表に2つの列で持つ

- 決定：last_cooked_on と cooked_count だけを持つ
- 理由：Q7 で、最後に作った日と回数だけを残すと決めた
- 取り消し（F-31。#34 で作った）：
  - 押す前の日付と回数は、表に持たない
  - 「作った」の返事で、Rails が押す前の値を返す
  - 画面はそれを覚えておき、「取り消す」で送り返す
  - Rails は、今も押したあとのままのときだけ、その値に戻す
  - 詳しくは API設計.md 11章

### 買い物リストの表は、今は作らない

- 決定：Should の機能を作るときに決める
- 理由：お店でどう見るか（未決事項）が決まっていない

---

## 7. 見本データ

開発用と公開デモ用に入れる、架空のデータです。

- 中身は、モック（prototype/js/data.js）の5件をもとにする
  - レシピ5件、カテゴリー3つ、ラベル3つ
- 公開デモは、毎日 午前4時にこの状態へ戻す（F-63）
- 自分用のデータベースには入れない
- 開発用に入れる仕組みは、作らないことにした（#40）
  - 開発用は、確かめのたびに試しのデータを作って消している
- 公開デモ用の入れ方は、公開デモを作るときに決める

---

## 8. あとの段階で確かめること

技術選定で決まったもの（技術スタック.md）：

- 検索で、ひらがなとカタカナを区別する（R-20）
  - utf8mb4_general_ci に決めた（4章）
- 英字の大文字と小文字は、区別しない（R-20）
  - 同じく utf8mb4_general_ci で満たす
- 日時を日本時間で扱う設定（R-41）
  - 5章に決めた
- MySQL の版
  - 9.7.4 に決めた。CHECK の決まりも効く版

表を作って確かめたこと（2026-12-17・イシュー #9）：

- 4.4 の CHECK の決まりが、実際に効いた
  - 6色以外の色、人数 0・21、回数 -1・1000 は断られた
- 4.1 の消したときの動きが、設計どおりだった
- 4.2 の UNIQUE が効いた
  - 大文字と小文字だけ違う名前も、同じ名前として断られた
- ひらがなとカタカナは、別の名前として入った（R-20）
- 絵文字も入り、1字として数えた
  - ただし照合順序が絵文字どうしを同じ字と見なす（技術スタック 4.4）
  - そのため、名前に絵文字は入れない決まりにした（R-09・#28）
- 試し方
  - Rails を通さず、MySQL に直接データを入れた
  - 試したデータは、最後に全部消した

わかったこと：

- 空の文字（''）は、データベースでは止めない
  - 止めるのは空（NULL）だけ
  - 空白だけの入力と一緒に、Rails の側で止める（4.5・R-02）
- mysql コマンドで直接さわるときは、文字の決まりを指定する
  - `--default-character-set=utf8mb4` を付ける
  - 付けないと、日本語が化けて入る

---

## 9. 変更履歴

- v0.1（2026-12-17）
  - 初版の下書き
  - 表6つ、各表の項目、つながり、ER図を書いた
  - データベースの決まり（4章）を書いた
- v0.2（2026-12-17）
  - 照合順序（utf8mb4_general_ci）と MySQL の版を、1章に書いた
  - 8章を、技術選定で決まったものに合わせて直した
- v0.3（2026-12-17）
  - 8章：表を作って、決まりが効いたことを書いた
- v0.4（2026-12-18・#28）
  - 4.5：名前に使えない字（R-09）と、選んだものの確かめを足した
  - 1章・8章：「絵文字も入る」を、R-09 に合わせて直した
- v0.5（2026-12-19・#34）
  - 6章：「作った」の取り消しの持ち方を、作ったものに合わせて直した
- v0.6（2026-12-20・#40）
  - 1章：手元のデータベースの名前と、どこで動くかを書いた
  - 7章：開発用に見本データを入れる仕組みは作らない、と書いた
  - 品質チェックのあと
    - 1章：自分用のデータの置き場所と、設定の読み方を書いた
- v0.7（2026-12-21・#52）
  - 3.1・ER図：recipes に感想（impression）の列を足した
  - 足すだけの migrate にした（前の版に戻しても動くように）
