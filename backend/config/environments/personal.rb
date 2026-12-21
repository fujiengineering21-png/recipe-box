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

  # 鍵（secret_key_base）は、開発用と同じく、手元のファイル（tmp/local_secret.txt）に置く
  # Rails は development と test 以外では、鍵を credentials（master.key で開く）から読む
  # そのままだと、master.key をなくしたときや、新しく取ってきたときに、自分用が起動しない
  # SECRET_KEY_BASE が入っていれば、そちらを使う
  config.secret_key_base = ENV["SECRET_KEY_BASE"].presence || begin
    key_file = Rails.root.join("tmp/local_secret.txt")
    unless key_file.exist?
      key_file.dirname.mkpath
      key_file.binwrite(SecureRandom.hex(64))
    end
    key_file.binread
  end

  # db:migrate のあとに、db/schema.rb を書き換えない
  # schema.rb は、開発用の DB の形を書く場所（GitHub に上げる）
  # 自分用の DB を古い控えから戻したあとに migrate すると、古い形で上書きされてしまうため
  config.active_record.dump_schema_after_migration = false

  # ログ（log/personal.log）に、本物のレシピの中身を残さない
  # - info より細かいログ（SQL の文と、その中の値）は書かない
  # - 送られてきたレシピの中身（料理名・分量・手順・メモ・感想・URL・探した言葉）は [FILTERED] にする
  # - ただし、うまく処理できなかったときのログには、エラーの文として SQL が入ることがある
  config.log_level = :info
  config.filter_parameters += %i[name amount body memo impression url q]

  # 画面の作りを調べるための、ログの細かい情報も出さない
  config.active_record.verbose_query_logs = false
  config.active_record.query_log_tags_enabled = false
  config.action_dispatch.verbose_redirect_logs = false
end
