# 公開デモ（AWS）の Terraform。TaskBoard の infra/terraform から、必要な所だけを流用した
# 作るものの一覧と料金は、docs/技術スタック.md 6.2 に書く
terraform {
  # 1.11 以上：パスワードを記録（state）に残さない「書き込み専用」の引数を使うため
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    # パスワードと、消すときの控えの名前に付ける乱数を作る、HashiCorp 公式の部品
    random = {
      source  = "hashicorp/random"
      version = "~> 3.7"
    }
  }
}

provider "aws" {
  region = local.region

  # 作るもの全部に同じ目印を付ける（画面や料金の一覧で、TaskBoard と見分けるため）
  default_tags {
    tags = {
      Project   = "recipe-box"
      ManagedBy = "terraform"
    }
  }
}
