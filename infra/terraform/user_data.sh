#!/bin/bash
# サーバーを作った最初の起動で、1回だけ動く準備（TaskBoard の user_data.sh をもとにした）。
# 記録はサーバーの /var/log/cloud-init-output.log で見られる。
# Ruby 4.0.10 と Node.js 26.15.0 は、Amazon Linux の部品にない版なので、ここでは入れない。
# 版を固定して入れるのは、デプロイの手順で行う（CLAUDE.md 9章）
set -euxo pipefail

# 1. 消し忘れ対策：起動するたびに、一定の時間がたったら停止する（Q16）。
#    あとの手順が失敗しても停止するように、いちばん先に入れる
cat > /etc/systemd/system/auto-stop.service <<'UNIT'
[Unit]
Description=Stop this instance after a fixed time

[Service]
Type=oneshot
ExecStart=/usr/sbin/shutdown -h +${auto_stop_minutes}

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now auto-stop.service

# 2. メモリーの足し（2GB の swap）。t3.micro はメモリーが 1GB なので、
#    Ruby と Next.js を組み立てるときに足りなくならないようにする
if [ ! -f /swapfile ]; then
  dd if=/dev/zero of=/swapfile bs=1M count=2048
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap defaults 0 0' >> /etc/fstab
fi

# 3. 使うソフトを入れる
#    Nginx：80番で受けて、画面（Next.js の 3000番）に渡す
#    git と、Ruby を組み立てるための部品
dnf install -y \
  nginx git tar xz gzip bzip2 \
  gcc gcc-c++ make patch \
  openssl-devel libyaml-devel zlib-devel readline-devel libffi-devel

# 4. RDS が本物かを確かめるための証明書（AWS の公式の配布場所から）
install -d -m 755 /etc/pki/rds
curl -fsSL --retry 5 \
  -o /etc/pki/rds/${region}-bundle.pem \
  https://truststore.pki.rds.amazonaws.com/${region}/${region}-bundle.pem
chmod 644 /etc/pki/rds/${region}-bundle.pem

# 5. Nginx を起動し、サーバーを起動し直しても動くようにする
systemctl enable --now nginx
