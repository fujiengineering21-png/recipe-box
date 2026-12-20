# EC2 に持たせる権限（TaskBoard と同じ形）。
# ふだんは、アプリ用の DB のパスワードと、Rails の秘密の鍵の2項目を読むことだけを許す。
# アクセスキーをサーバーに置かずに済む。
# 管理者のパスワードは読ませない（アプリが乗っ取られても、管理者として DB に入られないように）。
# DB ユーザーを作るなど、管理の作業のときだけ allow_admin_password_read = true にして apply し、
# 終わったら false に戻して apply する

data "aws_iam_policy_document" "ec2_assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "app" {
  name               = "recipe-box-app-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume.json
}

data "aws_iam_policy_document" "read_app_secrets" {
  statement {
    actions = ["ssm:GetParameter"]
    resources = concat(
      [
        aws_ssm_parameter.db_app_password.arn,
        aws_ssm_parameter.secret_key_base.arn,
      ],
      var.allow_admin_password_read ? [aws_ssm_parameter.db_password.arn] : [],
    )
  }
}

resource "aws_iam_role_policy" "read_app_secrets" {
  name   = "read-app-secrets"
  role   = aws_iam_role.app.id
  policy = data.aws_iam_policy_document.read_app_secrets.json
}

resource "aws_iam_instance_profile" "app" {
  name = "recipe-box-app-profile"
  role = aws_iam_role.app.name
}
