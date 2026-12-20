#!/bin/bash
# EC2 の中を準備する（何度流しても同じ結果）
# activate.sh が、載せるたびに root で動かす
#
#   - 実行用のユーザー recipe-box（ログインはできない）
#   - フォルダ /opt/recipe-box（releases・shared）
#   - 秘密ではない設定 /etc/recipe-box/env（DB_HOST・DB_SSL_CA・AWS_REGION）
#   - systemd のサービス2つ、nginx の中継の設定
#
# 使い方：server-setup.sh <この版のフォルダ> <RDS の住所> <地域>
set -euo pipefail

release_dir="${1:?この版のフォルダを渡してください}"
db_host="${2:?RDS の住所を渡してください}"
region="${3:?地域を渡してください}"
here="${release_dir}/infra/deploy"

# 実行用のユーザー（ログインはできない）
if ! id recipe-box >/dev/null 2>&1; then
  useradd --system --home-dir /opt/recipe-box/home --shell /sbin/nologin recipe-box
fi

install -d -o root -g root -m 755 /opt/recipe-box /opt/recipe-box/releases
install -d -o recipe-box -g recipe-box -m 755 /opt/recipe-box/shared /opt/recipe-box/shared/bundle /opt/recipe-box/home

# 秘密ではない設定だけを書く。パスワードは with-secrets.sh が起動のときに読む
install -d -o root -g root -m 755 /etc/recipe-box
env_tmp=$(mktemp)
cat > "$env_tmp" <<EOF
DB_HOST=${db_host}
DB_SSL_CA=/etc/pki/rds/${region}-bundle.pem
AWS_REGION=${region}
EOF
install -o root -g recipe-box -m 640 "$env_tmp" /etc/recipe-box/env
rm -f "$env_tmp"

# サービスと nginx の設定を置く
install -o root -g root -m 644 "${here}/recipe-box-api.service" /etc/systemd/system/recipe-box-api.service
install -o root -g root -m 644 "${here}/recipe-box-web.service" /etc/systemd/system/recipe-box-web.service
install -o root -g root -m 644 "${here}/recipe-box.nginx.conf" /etc/nginx/default.d/recipe-box.conf
# nginx の版を、返事に出さない
echo "server_tokens off;" > /etc/nginx/conf.d/recipe-box-http.conf

systemctl daemon-reload
systemctl enable recipe-box-api.service recipe-box-web.service >/dev/null
nginx -t -q
systemctl reload nginx
