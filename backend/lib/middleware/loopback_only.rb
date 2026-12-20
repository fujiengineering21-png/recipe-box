require "ipaddr"
require "json"

# 自分の PC から来たものだけを受け付ける入口（機能一覧.md F-61・R-40）
# 自分用（personal）の環境で使う。config/environments/personal.rb で入れる
# 公開デモ（production）でも使う。Rails に話しかけるのは、同じサーバーの Next.js だけのため（#48）
#
# 待ち受け先は config/puma.rb で localhost にしているが、
# bin/rails server に -p・-b を付けたり、PORT を入れたりすると、全部の相手から待ち受けてしまう
# そのときも、同じ Wi-Fi のほかの機械から本物のレシピを読み書きできないよう、ここで断る
#
# 見るのは、実際につないできた相手の住所（REMOTE_ADDR）だけ
# X-Forwarded-For などのヘッダーは、送る側が書き換えられるので見ない
class LoopbackOnly
  FORBIDDEN_BODY = {
    success: false,
    data: nil,
    error: { code: "forbidden", messages: [ "自分用のデータは、この PC からだけ使えます" ] },
    meta: nil
  }.to_json.freeze

  def initialize(app)
    @app = app
  end

  def call(env)
    return @app.call(env) if loopback?(env["REMOTE_ADDR"])

    [ 403, { "content-type" => "application/json; charset=utf-8" }, [ FORBIDDEN_BODY ] ]
  end

  private

  def loopback?(address)
    IPAddr.new(address.to_s).loopback?
  rescue IPAddr::InvalidAddressError
    false
  end
end
