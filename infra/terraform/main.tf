# EC2（サーバー）と、その付き物（ファイアウォール・SSH の公開鍵）。
# 画面（Next.js）と裏側（Rails）を、この1台に載せる（要件定義書 Q15）。
# データベースは rds.tf、EC2 の権限は iam.tf。
# ロードバランサー・NAT ゲートウェイ・固定 IP は作らない（料金を増やさないため）

# Amazon Linux 2023 の最新のイメージ番号を、AWS の公開の一覧から読む
data "aws_ssm_parameter" "al2023" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

# 最初から用意されているネットワーク（既定の VPC）を使う。新しくは作らない
data "aws_vpc" "default" {
  default = true
}

# SSH の公開鍵を登録する。秘密の鍵は自分の PC に置いたまま
resource "aws_key_pair" "admin" {
  key_name   = "recipe-box-admin"
  public_key = file(pathexpand(var.public_key_path))
}

# ファイアウォール。説明の文は AWS の決まりで英数字だけ
resource "aws_security_group" "app" {
  name        = "recipe-box-app"
  description = "Recipe Box: SSH and HTTP from my IP only"
  vpc_id      = data.aws_vpc.default.id
}

# 入口は、自分の IP からの 22番（SSH）と 80番（画面）だけ。TaskBoard と同じ
# 裏側（Rails の 3001番）は開けない。画面がサーバーの中から呼ぶだけなので
resource "aws_vpc_security_group_ingress_rule" "ssh" {
  security_group_id = aws_security_group.app.id
  description       = "SSH from my IP"
  cidr_ipv4         = var.my_ip_cidr
  from_port         = 22
  to_port           = 22
  ip_protocol       = "tcp"
}

resource "aws_vpc_security_group_ingress_rule" "http" {
  security_group_id = aws_security_group.app.id
  description       = "HTTP from my IP"
  cidr_ipv4         = var.my_ip_cidr
  from_port         = 80
  to_port           = 80
  ip_protocol       = "tcp"
}

# 443番も、自分の IP からだけ入れる（#50）
# サーバーは 443番で待ち受けていないので、すぐ「つながらない」が返る
# Chrome は http の住所でもまず https で開こうとし、返事がないと時間切れで失敗する
# すぐに断られると、Chrome は http に切り替えて開き直す
resource "aws_vpc_security_group_ingress_rule" "https_refuse" {
  security_group_id = aws_security_group.app.id
  description       = "HTTPS from my IP (refused fast so browsers fall back to HTTP)"
  cidr_ipv4         = var.my_ip_cidr
  from_port         = 443
  to_port           = 443
  ip_protocol       = "tcp"
}

# 外へ出る通信は許可する（ソフトのダウンロードに必要）
resource "aws_vpc_security_group_egress_rule" "all" {
  security_group_id = aws_security_group.app.id
  description       = "All outbound"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

resource "aws_instance" "app" {
  ami                    = nonsensitive(data.aws_ssm_parameter.al2023.value)
  instance_type          = var.instance_type
  key_name               = aws_key_pair.admin.key_name
  vpc_security_group_ids = [aws_security_group.app.id]
  # パスワードなどを読むための権限（iam.tf）
  iam_instance_profile = aws_iam_instance_profile.app.name

  associate_public_ip_address = true
  # サーバーの中で shutdown したら、削除ではなく停止にする
  instance_initiated_shutdown_behavior = "stop"

  # 最初の起動で1回だけ動く準備（自動停止・ソフトのインストール）
  user_data = templatefile("${path.module}/user_data.sh", {
    auto_stop_minutes = var.auto_stop_minutes
    region            = local.region
  })

  # CPU を使い切っても遅くしない設定（超えた分は少額の追加料金）。TaskBoard と同じ
  # 最初の Ruby の組み立てで、CPU を長く使うため
  credit_specification {
    cpu_credits = "unlimited"
  }

  # サーバーの情報を読む仕組みは、合言葉（トークン）が必要な新しい方式だけにする
  metadata_options {
    http_tokens = "required"
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = var.volume_size_gb
    encrypted   = true
  }

  # 新しいイメージが出ても、サーバーを作り直さない（中のデータが消えるため）
  lifecycle {
    ignore_changes = [ami]
  }

  tags = {
    Name = "recipe-box-app"
  }
}
