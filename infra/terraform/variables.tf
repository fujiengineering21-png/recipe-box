# 作る場所（地域。今は東京）は、infra/aws-region の1か所だけで決める。
# ほかの場所に地域を直接書かない
locals {
  region = trimspace(file("${path.module}/../aws-region"))
}

variable "instance_type" {
  description = "EC2 の大きさ"
  type        = string
  default     = "t3.micro"
}

variable "my_ip_cidr" {
  description = "22番と80番を開ける、自分の IP（例：203.0.113.10/32）。terraform.tfvars に書く"
  type        = string

  # 間違って広い範囲（0.0.0.0/0 など）を開けないように、1つの IP（/32）だけを許す
  validation {
    condition     = can(cidrhost(var.my_ip_cidr, 0)) && endswith(var.my_ip_cidr, "/32")
    error_message = "自分の IP を1つだけ、/32 を付けて指定してください。"
  }
}

variable "public_key_path" {
  description = "SSH の公開鍵（.pub）の場所。秘密の鍵は指定しない"
  type        = string
  default     = "~/.ssh/recipe-box-aws.pub"

  validation {
    condition     = endswith(var.public_key_path, ".pub")
    error_message = "公開鍵（末尾が .pub のファイル）を指定してください。"
  }
}

variable "volume_size_gb" {
  description = "サーバーのディスクの大きさ（GB）。Ruby をサーバーの中で組み立てるので、TaskBoard より少し大きい"
  type        = number
  default     = 16
}

variable "auto_stop_minutes" {
  description = "起動してから自動で停止するまでの分（消し忘れ対策。Q16）"
  type        = number
  default     = 180
}

variable "db_instance_class" {
  description = "RDS の大きさ"
  type        = string
  default     = "db.t4g.micro"
}

variable "db_password_version" {
  description = "データベースの管理者のパスワードを作り直したいときに、1 増やす"
  type        = number
  default     = 1
}

variable "db_app_password_version" {
  description = "アプリ用ユーザーのパスワードを作り直したいときに、1 増やす"
  type        = number
  default     = 1
}

variable "secret_key_base_version" {
  description = "Rails の秘密の鍵（secret_key_base）を作り直したいときに、1 増やす"
  type        = number
  default     = 1
}

variable "allow_admin_password_read" {
  description = "EC2 に管理者のパスワードを読ませるか。DB ユーザーを作るなど、管理の作業のときだけ true にする"
  type        = bool
  default     = false
}
