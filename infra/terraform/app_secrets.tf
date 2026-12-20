# Rails の秘密の鍵（secret_key_base）。本番の Rails は、これがないと起動しない。
# master.key をサーバーに置かずに済むように、DB のパスワードと同じやり方で作って保存する。
# 自動で作り、記録（state）にも plan にも残さない

ephemeral "random_password" "secret_key_base" {
  length  = 128
  special = false
}

resource "aws_ssm_parameter" "secret_key_base" {
  name        = "/recipe-box/app/secret-key-base"
  description = "Recipe Box Rails secret_key_base"
  type        = "SecureString"

  value_wo         = ephemeral.random_password.secret_key_base.result
  value_wo_version = var.secret_key_base_version
}
