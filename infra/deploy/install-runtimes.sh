#!/bin/bash
# EC2 の中で、Ruby と Node.js を入れる（最初の1回だけ。何度流しても同じ結果）
#
# 使い方（手元から。deploy.sh と同じ SSH の指定で、置いてから裏で動かす）：
#   ssh ... ec2-user@<EC2のIP> 'sudo install -m 700 /dev/stdin /root/install-runtimes.sh' < infra/deploy/install-runtimes.sh
#   ssh ... ec2-user@<EC2のIP> 'sudo setsid nohup bash /root/install-runtimes.sh > /var/tmp/install-runtimes.log 2>&1 < /dev/null &'
#   （SSH が切れても続く。進み具合は /var/tmp/install-runtimes.log）
#
# 版は docs/技術スタック.md のとおりに固定する（Ruby 4.0.10・Node.js 26.15.0）
# t3.micro はメモリが 1GB なので、Ruby は1つずつ組み立てる（-j1）。説明書（doc）は作らない
# 2GB の swap は、user_data.sh で作ってある
# 組み立てには 20〜40分かかる。180分の自動停止の残りを、先に確かめてから流す
set -euo pipefail

RUBY_VERSION="4.0.10"
RUBY_BUILD_TAG="v20261209" # 手元の ruby-build と同じ版。4.0.10 の定義と、取ってくるファイルの指紋が入っている
NODE_VERSION="26.15.0"

ruby_prefix="/opt/ruby/${RUBY_VERSION}"
node_prefix="/opt/node/${NODE_VERSION}"

# 180分の自動停止が、組み立ての途中に来ないようにする
usec=$(sed -n "s/^USEC=//p" /run/systemd/shutdown/scheduled 2>/dev/null || true)
if [ -z "$usec" ] || [ $(( (usec / 1000000 - $(date +%s)) / 60 )) -lt 60 ]; then
  echo "自動停止まで60分ない（または予約が読めない）。EC2 を起動し直してから流してください" >&2
  exit 1
fi

install_node() {
  # ファイルがあるだけでなく、動くかで見る（途中で止まったときの残りを、入っているとみなさない）
  if "${node_prefix}/bin/node" --version >/dev/null 2>&1 && "${node_prefix}/bin/npm" --version >/dev/null 2>&1; then
    echo "Node.js ${NODE_VERSION} は入っている"
    return
  fi
  # 公式の Node.js は libatomic を使う。Amazon Linux 2023 には初めから入っていない
  dnf install -y -q libatomic
  local work name
  work=$(mktemp -d)
  name="node-v${NODE_VERSION}-linux-x64.tar.xz"
  curl -fsSL -o "${work}/${name}" "https://nodejs.org/dist/v${NODE_VERSION}/${name}"
  curl -fsSL -o "${work}/SHASUMS256.txt" "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt"
  # 公式の指紋の一覧と比べる。違えば止まる
  (cd "${work}" && grep " ${name}\$" SHASUMS256.txt | sha256sum -c -)
  rm -rf "${node_prefix}" # 途中で止まったときの残り
  mkdir -p "${node_prefix}"
  tar -xJf "${work}/${name}" -C "${node_prefix}" --strip-components=1
  rm -rf "${work}"
  echo "Node.js ${NODE_VERSION} を入れた"
}

install_ruby() {
  if "${ruby_prefix}/bin/ruby" -e 'require "openssl"; require "psych"; require "bundler"' >/dev/null 2>&1; then
    echo "Ruby ${RUBY_VERSION} は入っている"
    return
  fi
  local src="/opt/ruby-build-${RUBY_BUILD_TAG}"
  if [ ! -d "${src}" ]; then
    git clone --quiet --depth 1 --branch "${RUBY_BUILD_TAG}" https://github.com/rbenv/ruby-build.git "${src}"
  fi
  # 組み立ての作業場所は、ディスク（/var/tmp）に置く
  # Amazon Linux 2023 の /tmp はメモリの上にあり（約450MB）、組み立ての途中で入りきらない
  local work_dir="/var/tmp/recipe-box-ruby-build"
  rm -rf /tmp/ruby-build.* "${work_dir}" # 前に失敗したときの残り（/tmp の分はメモリを使う）
  mkdir -p "${work_dir}"
  # ruby-build は、取ってきたファイルの指紋を確かめてから組み立てる
  TMPDIR="${work_dir}" MAKE_OPTS="-j1" RUBY_CONFIGURE_OPTS="--disable-install-doc" \
    "${src}/bin/ruby-build" "${RUBY_VERSION}" "${ruby_prefix}"
  rm -rf "${work_dir}"
  echo "Ruby ${RUBY_VERSION} を入れた"
}

install_node
install_ruby
"${node_prefix}/bin/node" --version
"${ruby_prefix}/bin/ruby" --version
