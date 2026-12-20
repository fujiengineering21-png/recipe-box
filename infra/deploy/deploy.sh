#!/bin/bash
# 手元（Mac）でアプリを組み立てて、EC2 に送り、新しい版に切り替えて起動する
#
# 使い方（リポジトリのどこからでもよい）：
#   bash infra/deploy/deploy.sh                    # 組み立てて、送って、切り替える
#   bash infra/deploy/deploy.sh --create-db-user   # 初回だけ。アプリ用のデータベースユーザーも作る
#
# 前提：
#   ・terraform apply が済んでいる（infra/terraform）
#   ・SSH の指紋を ~/.ssh/known_hosts_recipe_box に、別名 recipe-box-ec2 で記録してある
#     （やり方は TaskBoard の deploy.sh と同じ。鍵だけ ~/.ssh/recipe-box-aws にする）
#   ・EC2 に Ruby と Node.js を入れてある（install-runtimes.sh）
#   ・手元の Node.js が 26.15.0（nvm use 26.15.0）
#
# 送るのは、コミットした物だけ（git archive）。.env・master.key などは送らない
# パスワードは扱わない。サーバーの with-secrets.sh が、起動のときにパラメータストアから読む
# 例外は --create-db-user の管理者のパスワード。手元で読み、SSH の標準入力でそのまま渡す
# 新しい版が起動しなければ、サーバーの activate.sh が前の版に戻す
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
mode="${1:-}"
if [ -n "$mode" ] && [ "$mode" != "--create-db-user" ]; then
  echo "使い方：deploy.sh [--create-db-user]" >&2
  exit 1
fi

node_version="26.15.0"
# 初回は gem の組み立てとユーザー作りがあるので、長めに残りを求める
min_minutes_left=30
if [ "$mode" = "--create-db-user" ]; then
  min_minutes_left=60
fi
region=$(tr -d '[:space:]' < infra/aws-region)
instance_id=$(terraform -chdir=infra/terraform output -raw instance_id)
db_host=$(terraform -chdir=infra/terraform output -raw db_endpoint | cut -d: -f1)

# 起動し直すと公開の IP が変わるので、毎回 AWS に問い合わせる
ip=$(aws ec2 describe-instances --region "$region" --instance-ids "$instance_id" \
  --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)
if [ -z "$ip" ] || [ "$ip" = "None" ]; then
  echo "EC2 が動いていません。起動してから流してください" >&2
  exit 1
fi

ssh_opts=(-i "$HOME/.ssh/recipe-box-aws" -o IdentitiesOnly=yes
  -o UserKnownHostsFile="$HOME/.ssh/known_hosts_recipe_box" -o HostKeyAlias=recipe-box-ec2
  -o StrictHostKeyChecking=yes -o ConnectTimeout=10 -o LogLevel=ERROR)
remote() { ssh "${ssh_opts[@]}" "ec2-user@${ip}" "$@"; }

# どの版を送ったか、コミットで分かるようにする
if [ -n "$(git status --porcelain -- backend frontend infra/deploy)" ]; then
  echo "backend・frontend・infra/deploy に、コミットしていない変更があります" >&2
  exit 1
fi

if [ "$(node --version)" != "v${node_version}" ]; then
  echo "手元の Node.js を ${node_version} にしてください（nvm use ${node_version}）" >&2
  exit 1
fi

# 180分の自動停止の、残りの時間を見る。足りなければ始めない
# 予約が読めないときも、分からないまま始めずに止まる
usec=$(remote 'sed -n "s/^USEC=//p" /run/systemd/shutdown/scheduled')
if [ -z "$usec" ]; then
  echo "自動停止の予約が読めません。EC2 を起動し直してから流してください" >&2
  exit 1
fi
left=$(( (usec / 1000000 - $(date +%s)) / 60 ))
echo "== 自動停止まで、あと約 ${left} 分"
if [ "$left" -lt "$min_minutes_left" ]; then
  echo "残りが ${min_minutes_left} 分を切っています。EC2 を起動し直してから流してください" >&2
  exit 1
fi

if ! remote 'test -x /opt/ruby/4.0.10/bin/ruby && test -x /opt/node/26.15.0/bin/node'; then
  echo "EC2 に Ruby か Node.js がありません。先に install-runtimes.sh を流してください" >&2
  exit 1
fi

version="$(date +%Y%m%d%H%M%S)-$(git rev-parse --short HEAD)"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

echo "== 手元で組み立てる（${version}）"
mkdir -p "$work/src"
git archive --format=tar HEAD backend frontend infra/deploy | tar -x -C "$work/src"
# Next.js の組み立てはメモリを多く使うので、EC2（1GB）ではなく手元で行う
(cd "$work/src/frontend" &&
  npm ci --no-audit --no-fund --loglevel=error &&
  API_BASE_URL=http://127.0.0.1:3001 npm run build)
# 動かす部品は EC2 で入れ直す（手元の部品は Mac 用のため）
tar -C "$work/src" --exclude=frontend/node_modules --exclude=frontend/.next/cache \
  -czf "$work/release.tgz" .

echo "== EC2 に送る"
remote "sudo install -d -m 755 /opt/recipe-box/releases/${version} &&
  sudo tar -xzf - -C /opt/recipe-box/releases/${version}" < "$work/release.tgz"

echo "== EC2 で準備して、切り替える"
activate="sudo bash /opt/recipe-box/releases/${version}/infra/deploy/activate.sh ${version} ${db_host} ${region}"
if [ "$mode" = "--create-db-user" ]; then
  # 管理者のパスワードは、画面にもファイルにも出さず、そのまま SSH の標準入力に流す
  aws ssm get-parameter --region "$region" --name /recipe-box/db/master-password \
    --with-decryption --query Parameter.Value --output text |
    remote "${activate} --create-db-user"
else
  remote "$activate" < /dev/null
fi

echo "== 載せた：${version}"
