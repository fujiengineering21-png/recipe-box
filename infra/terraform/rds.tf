# RDS（MySQL 9.7.4。公開デモ用の DB。機能一覧 F-61 の3つ目）と、その付き物。
# 守りは TaskBoard と同じに重ねる：
#   公開 IP なし・外への道がないサブネット・EC2 からだけ許すファイアウォール・暗号化・消すときの最後の控え

locals {
  db_name               = "recipe_box_production" # backend/config/database.yml の production と同じ
  db_username           = "recipe_box_admin"
  db_azs                = ["${local.region}a", "${local.region}c"] # RDS は2か所以上のサブネットが必要
  db_password_parameter = "/recipe-box/db/master-password"

  # アプリ専用のユーザー（管理者は使わない）。名前は database.yml の default と同じ
  # 作るのは RDS の中（デプロイの手順で行う）
  db_app_username           = "recipe_box"
  db_app_password_parameter = "/recipe-box/db/app-password"
}

# --- ネットワーク ---

# データベース専用のサブネット。下の経路表にはインターネットへの出口がない
# 番号は TaskBoard（172.31.128.0/24・129.0/24）と重ならない所にする。両方を同時に作れるように
resource "aws_subnet" "db" {
  count = length(local.db_azs)

  vpc_id                  = data.aws_vpc.default.id
  cidr_block              = cidrsubnet(data.aws_vpc.default.cidr_block, 8, 136 + count.index)
  availability_zone       = local.db_azs[count.index]
  map_public_ip_on_launch = false

  tags = {
    Name = "recipe-box-db-private-${count.index + 1}"
  }
}

# 経路を1つも足さない経路表（VPC の中だけで通信できる）
resource "aws_route_table" "db" {
  vpc_id = data.aws_vpc.default.id

  tags = {
    Name = "recipe-box-db-private"
  }
}

resource "aws_route_table_association" "db" {
  count = length(local.db_azs)

  subnet_id      = aws_subnet.db[count.index].id
  route_table_id = aws_route_table.db.id
}

resource "aws_db_subnet_group" "main" {
  name        = "recipe-box-db"
  description = "Recipe Box: private subnets for the database"
  subnet_ids  = aws_subnet.db[*].id
}

# --- ファイアウォール ---

# 外へ出る決まりは作らない（データベースから通信を始める必要がないため）
resource "aws_security_group" "db" {
  name        = "recipe-box-db"
  description = "Recipe Box: MySQL from the app server only"
  vpc_id      = data.aws_vpc.default.id
}

# 入れるのは、EC2 のファイアウォールを付けたサーバーからの 3306 番だけ。IP の指定はしない
resource "aws_vpc_security_group_ingress_rule" "db_from_app" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.app.id
  description                  = "MySQL from the app server"
  from_port                    = 3306
  to_port                      = 3306
  ip_protocol                  = "tcp"
}

# --- MySQL の設定 ---

# 文字の決まりを、開発用・自分用と同じにする（docs/技術スタック.md 4章）。
# MySQL 9.7 の初期値は utf8mb4_0900_ai_ci なので、ここで変える
resource "aws_db_parameter_group" "main" {
  name        = "recipe-box-mysql97"
  family      = "mysql9.7"
  description = "Recipe Box: utf8mb4_general_ci and TLS only"

  parameter {
    name  = "character_set_server"
    value = "utf8mb4"
  }

  parameter {
    name  = "collation_server"
    value = "utf8mb4_general_ci"
  }

  # 暗号化なしの接続を断る。RDS の初期値も 1 だが、守りなので明示する
  # AWS は、この設定の反映のしかたを pending-reboot と記録する（#50）
  # 書かないと、plan のたびに「変更」と出るので、AWS に合わせる（値は同じ 1）
  parameter {
    name         = "require_secure_transport"
    value        = "1"
    apply_method = "pending-reboot"
  }
}

# --- パスワード ---

# 自動で作る。ephemeral は、記録（state）にも plan にも残らない
ephemeral "random_password" "db" {
  length  = 32
  special = false # RDS で使えない記号があるので、英数字だけにして長くする
}

# EC2 が読み出せるように、暗号化して保存する（パラメータストアの標準は無料）
resource "aws_ssm_parameter" "db_password" {
  name        = local.db_password_parameter
  description = "Recipe Box RDS master password"
  type        = "SecureString"

  # _wo（書き込み専用）の値は、記録（state）に残らない
  value_wo         = ephemeral.random_password.db.result
  value_wo_version = var.db_password_version
}

# RDS に渡す値は、保存した項目から読み直す。
# 自動で作る値は実行のたびに変わるので、直接渡すと、片方だけ書き込んだときにずれる
ephemeral "aws_ssm_parameter" "db_password" {
  arn = aws_ssm_parameter.db_password.arn
}

# アプリ専用ユーザーのパスワード。管理者のものと同じやり方で、自動で作り、記録（state）に残さない
ephemeral "random_password" "db_app" {
  length  = 32
  special = false
}

resource "aws_ssm_parameter" "db_app_password" {
  name        = local.db_app_password_parameter
  description = "Recipe Box app DB user password"
  type        = "SecureString"

  value_wo         = ephemeral.random_password.db_app.result
  value_wo_version = var.db_app_password_version
}

# --- データベース本体 ---

# 消すとき（destroy など）に残す、最後のスナップショットの名前に付ける乱数（TaskBoard と同じ）。
# ・一度作ると値が変わらないので、plan のたびに差は出ない
# ・全部消して作り直すと、この乱数も作り直されるので、前に残したスナップショットと名前がぶつからない
# ・名前がぶつかったときは、消さずに止まる（データは消えない）。
#   そのときは terraform apply -replace=random_id.final_snapshot で名前を作り直してから消す
resource "random_id" "final_snapshot" {
  byte_length = 4
}

resource "aws_db_instance" "main" {
  identifier     = "recipe-box-db"
  engine         = "mysql"
  engine_version = "9.7.4" # 版は固定する（CLAUDE.md 9章）
  instance_class = var.db_instance_class

  # ディスクは最小の 20GB。自動では増やさない（料金が勝手に増えないように）
  allocated_storage = 20
  storage_type      = "gp3"
  storage_encrypted = true

  db_name             = local.db_name
  username            = local.db_username
  password_wo         = ephemeral.aws_ssm_parameter.db_password.value
  password_wo_version = aws_ssm_parameter.db_password.value_wo_version

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.db.id]
  parameter_group_name   = aws_db_parameter_group.main.name
  publicly_accessible    = false
  ca_cert_identifier     = "rds-ca-rsa2048-g1"

  # 料金を増やさない設定
  multi_az                     = false
  monitoring_interval          = 0
  performance_insights_enabled = false
  engine_lifecycle_support     = "open-source-rds-extended-support-disabled"

  backup_retention_period = 1
  # 版を固定するので、小さな版の上げも自動ではしない（上げるときはイシューを作る）
  auto_minor_version_upgrade = false
  apply_immediately          = true

  # 消すときは、最後のスナップショットを残す（TaskBoard と同じ）。
  # Terraform の外に残るので、destroy では消えない。少額の料金がかかる。要らなくなったら自分で消す
  skip_final_snapshot       = false
  final_snapshot_identifier = "recipe-box-db-final-${random_id.final_snapshot.hex}"
  copy_tags_to_snapshot     = true # 目印（Project など）をスナップショットにも付けて、一覧で見分ける

  # 削除の保護は、まだ入れない（TaskBoard と同じ。作って消すことが多いため）。
  # 消す操作は、毎回本人に確かめる（CLAUDE.md 11章）
  deletion_protection = false
}
