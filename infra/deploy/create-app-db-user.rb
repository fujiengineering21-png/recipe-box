# EC2 の中で、アプリ用のデータベースユーザー（recipe_box）を作る（初回だけ。何度流しても同じ結果）
#
# 使い方（手元から。管理者のパスワードは、手元でパラメータストアから読み、SSH の標準入力で渡す）：
#   bash infra/deploy/deploy.sh --create-db-user
#   画面・ファイル・コマンドの引数・EC2 の権限には、管理者のパスワードを出さない
#
# EC2 の中では、gem（trilogy）を使うため、載せた版の backend で動かす：
#   bundle exec ruby create-app-db-user.rb   （標準入力に管理者のパスワード）
#
# アプリ用のパスワードは、EC2 の権限でパラメータストアから読む
# できるユーザーは、recipe_box_production だけを使える。つなぐときは暗号化が要る
require "open3"
require "trilogy"

def read_param(name, region)
  out, status = Open3.capture2(
    "aws", "ssm", "get-parameter", "--region", region, "--name", name,
    "--with-decryption", "--query", "Parameter.Value", "--output", "text"
  )
  abort "パラメータを読めませんでした：#{name}" unless status.success?
  out.strip
end

region = ENV.fetch("AWS_REGION")
admin_password = $stdin.read.strip
abort "管理者のパスワードが、標準入力にありません" if admin_password.empty?
app_password = read_param("/recipe-box/db/app-password", region)

client = Trilogy.new(
  host: ENV.fetch("DB_HOST"),
  port: 3306,
  username: "recipe_box_admin",
  password: admin_password,
  ssl_mode: Trilogy::SSL_VERIFY_IDENTITY,
  ssl_ca: ENV.fetch("DB_SSL_CA")
)

user = "'recipe_box'@'%'"
quoted = "'#{client.escape(app_password)}'"
client.query("CREATE USER IF NOT EXISTS #{user} IDENTIFIED BY #{quoted} REQUIRE SSL")
# 2回目以降も、パラメータストアの値に合わせる
client.query("ALTER USER #{user} IDENTIFIED BY #{quoted} REQUIRE SSL")
client.query("GRANT ALL PRIVILEGES ON `recipe_box_production`.* TO #{user}")
client.close
puts "アプリ用のデータベースユーザー recipe_box を用意しました"
