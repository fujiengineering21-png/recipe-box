#!/bin/bash
# EC2 の中で、パラメータストアからパスワードと鍵を読み、環境変数で渡して、コマンドを動かす
#
# 使い方（サービスの起動と、migrate のとき）：
#   with-secrets.sh bundle exec puma -C config/puma.rb
#
# 読むのは2つだけ（EC2 の権限で、ほかは読めない。infra/terraform/iam.tf）
#   - アプリ用のデータベースのパスワード → DB_PASSWORD
#   - Rails の secret_key_base → SECRET_KEY_BASE
# 値はファイルにも、コマンドの引数にも、ログにも書かない
set -euo pipefail

: "${AWS_REGION:?AWS_REGION がありません（/etc/recipe-box/env）}"

read_param() {
  aws ssm get-parameter --region "$AWS_REGION" --name "$1" --with-decryption \
    --query Parameter.Value --output text
}

DB_PASSWORD="$(read_param /recipe-box/db/app-password)"
SECRET_KEY_BASE="$(read_param /recipe-box/app/secret-key-base)"
export DB_PASSWORD SECRET_KEY_BASE

exec "$@"
