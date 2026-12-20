#!/bin/bash
# EC2 の中で、送られてきた版を準備して、切り替えて起動する
# deploy.sh が root で動かす。新しい版が返事をしなければ、前の版に戻す
#
# 使い方：activate.sh <版の名前> <RDS の住所> <地域> [--create-db-user]
#   --create-db-user：初回だけ。標準入力の管理者のパスワードで、アプリ用のユーザーを作る
set -euo pipefail

version="${1:?版の名前を渡してください}"
db_host="${2:?RDS の住所を渡してください}"
region="${3:?地域を渡してください}"
create_db_user="${4:-}"

base=/opt/recipe-box
release_dir="${base}/releases/${version}"
ruby_bin=/opt/ruby/4.0.10/bin
node_bin=/opt/node/26.15.0/bin

as_app() {
  # 実行用のユーザーで動かす。Ruby・Node.js・gem の置き場所を渡す
  sudo -u recipe-box env \
    HOME="${base}/home" \
    PATH="${ruby_bin}:${node_bin}:/usr/local/bin:/usr/bin" \
    BUNDLE_PATH="${base}/shared/bundle" \
    BUNDLE_DEPLOYMENT=true \
    BUNDLE_WITHOUT=development:test:personal \
    MAKE="make -j1" \
    "$@"
}

echo "== サーバーの準備"
# 標準入力（初回の管理者のパスワード）は、ユーザーを作る手順にだけ渡す
bash "${release_dir}/infra/deploy/server-setup.sh" "$release_dir" "$db_host" "$region" </dev/null
chown -R recipe-box:recipe-box "$release_dir"

echo "== gem を入れる（初回は組み立てに時間がかかる）"
(cd "${release_dir}/backend" && as_app bundle install --jobs 1 --quiet </dev/null)

echo "== 表側の部品を入れる（動かすのに要る物だけ）"
(cd "${release_dir}/frontend" && as_app npm ci --omit=dev --no-audit --no-fund --loglevel=error </dev/null)

if [ "$create_db_user" = "--create-db-user" ]; then
  echo "== アプリ用のデータベースユーザーを用意する"
  # 管理者のパスワードは、この標準入力からそのまま渡す（ファイルにしない）
  (cd "${release_dir}/backend" && as_app env $(cat /etc/recipe-box/env) \
    bundle exec ruby "${release_dir}/infra/deploy/create-app-db-user.rb")
fi

echo "== データベースを新しい形にする（migrate）"
(cd "${release_dir}/backend" && as_app env RAILS_ENV=production $(cat /etc/recipe-box/env) \
  "${release_dir}/infra/deploy/with-secrets.sh" bin/rails db:migrate </dev/null)

previous=""
if [ -L "${base}/current" ]; then
  previous=$(readlink "${base}/current")
fi

switch_to() {
  ln -sfn "$1" "${base}/current.tmp"
  mv -T "${base}/current.tmp" "${base}/current"
  systemctl restart recipe-box-api.service
  systemctl restart recipe-box-web.service
}

healthy() {
  # 裏側がデータベースまで読めるか（カテゴリーの一覧）と、表側が返事をするかを見る
  # /up は Rails が起動したことしか見ないので、データベースに触る API で確かめる
  # 初回は起動が遅い（キャッシュなし・swap）ので、3分まで待つ
  local i
  for i in $(seq 1 60); do
    if curl -fsS -o /dev/null -m 5 http://127.0.0.1:3001/api/v1/categories &&
       curl -fsS -o /dev/null -m 10 http://127.0.0.1:3000/recipes; then
      return 0
    fi
    sleep 3
  done
  return 1
}

echo "== 切り替えて起動する"
# 起動の失敗でここで止まらず、下の「前の版に戻す」まで進むようにする
switch_to "$release_dir" || true
if healthy; then
  echo "== 起動した：${version}"
  exit 0
fi

echo "!! 新しい版が返事をしない。ログ："
journalctl -u recipe-box-api.service -u recipe-box-web.service -n 40 --no-pager || true
if [ -n "$previous" ]; then
  echo "!! 前の版に戻す：${previous}"
  echo "!! データベースの形（migrate）は戻らない。migrate は、列や表を足すだけにする"
  switch_to "$previous" || true
  if healthy; then
    echo "!! 前の版で動いている"
  else
    echo "!! 前の版も返事をしない。journalctl でログを見てください"
  fi
fi
exit 1
