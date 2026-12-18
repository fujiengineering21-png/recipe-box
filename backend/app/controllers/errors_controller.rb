# ない住所に来たときの返事（docs/API設計.md 1.3）
# Rails は最初、ない住所に自分の形で 404 を返す
# どの API でも同じ4つの箱の形で返すため、ここで返す（config/routes.rb のいちばん下から来る）
class ErrorsController < ApplicationController
  # ない住所には、どんな送り方でも 404 を返す
  # JSON の確かめ（415）より先に「ない」と伝えるため、確かめを外す
  skip_before_action :require_json_body

  def route_not_found
    render_error(status: :not_found, code: "not_found", messages: [ I18n.t("api.errors.route_not_found") ])
  end
end
