# 自分用の環境（機能一覧.md F-61）
# 本物のレシピを入れる DB（config/database.yml の personal）につなぐ
# 起動：RAILS_ENV=personal bin/rails server
#
# 動きは開発用と同じにする。自分の PC だけで使うので、開発用の設定をそのまま読む
# 開発用と違うのは、下に書いた所だけ
require "ipaddr"
require_relative "development"
require_relative "../../lib/middleware/loopback_only"

Rails.application.configure do
  # 受け付ける住所の名前を、自分の PC の名前だけにする
  # 開発用は Rails が自動で決めるが、この環境では決めないため、ここで書く
  # 書かないと、どの名前でも受け付けてしまう
  config.hosts = [ "localhost", IPAddr.new("127.0.0.1"), IPAddr.new("::1") ]

  # 自分の PC 以外から来たものは、403 で断る（lib/middleware/loopback_only.rb）
  # -p・PORT を付けて起動し、全部の相手から待ち受けてしまったときの守り
  # いちばん先に置き、ほかのどの処理よりも前に断る
  config.middleware.insert_before 0, LoopbackOnly

  # 画面の作りを調べるための、ログの細かい情報は出さない
  # ログ（log/personal.log）に、本物のレシピが余分に残らないようにする
  config.active_record.verbose_query_logs = false
  config.active_record.query_log_tags_enabled = false
  config.action_dispatch.verbose_redirect_logs = false
end
