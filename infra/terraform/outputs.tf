# apply のあとに表示する情報。パスワードは1つも出さない。
# IP は停止して起動すると変わる。そのときは AWS の画面か CLI で調べ直す
output "instance_id" {
  description = "EC2 の番号（停止・起動に使う）"
  value       = aws_instance.app.id
}

output "public_ip" {
  description = "公開の IP"
  value       = aws_instance.app.public_ip
}

output "app_url" {
  description = "ブラウザで開く住所（自分の IP からだけ開ける）"
  value       = "http://${aws_instance.app.public_ip}/"
}

# 指紋は、初回に記録したもの（別名 recipe-box-ec2）で照合する（TaskBoard と同じやり方）
output "ssh_command" {
  description = "SSH で入るコマンド（記録した指紋で照合する）"
  value       = "ssh -i ~/.ssh/recipe-box-aws -o IdentitiesOnly=yes -o UserKnownHostsFile=$HOME/.ssh/known_hosts_recipe_box -o HostKeyAlias=recipe-box-ec2 -o StrictHostKeyChecking=yes ec2-user@${aws_instance.app.public_ip}"
}

output "db_endpoint" {
  description = "RDS のホスト名（VPC の中からだけ使える）。Rails の DB_HOST に使う"
  value       = aws_db_instance.main.address
}

output "db_name" {
  description = "公開デモ用の DB の名前"
  value       = local.db_name
}

output "db_app_username" {
  description = "アプリ専用の DB ユーザー名（パスワードは入っていない）"
  value       = local.db_app_username
}

output "parameter_names" {
  description = "パスワードと秘密の鍵を置いた、パラメータストアの名前（値は入っていない）"
  value = {
    db_app_password = aws_ssm_parameter.db_app_password.name
    db_password     = aws_ssm_parameter.db_password.name
    secret_key_base = aws_ssm_parameter.secret_key_base.name
  }
}
