class ApplicationController < ActionController::API
  # 探したものが DB になかったら、どの API でも同じ形の 404 を返す（docs/API設計.md 1.3）
  rescue_from ActiveRecord::RecordNotFound, with: :render_not_found

  private

  # 失敗の返し方。4つの箱の形（success・data・error・meta）にそろえる
  def render_error(status:, code:, messages:)
    render status: status, json: {
      success: false,
      data: nil,
      error: { code: code, messages: messages },
      meta: nil
    }
  end

  # どの表の、どの番号を探したかは返さない（中の作りを外に見せないため）
  def render_not_found
    render_error(status: :not_found, code: "not_found", messages: [ I18n.t("api.errors.not_found") ])
  end
end
