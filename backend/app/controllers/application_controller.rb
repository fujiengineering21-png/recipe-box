class ApplicationController < ActionController::API
  # Rails は最初、{"name": "…"} のような JSON を、自動で recipe の箱に入れ直す
  # API設計.md に書いた形（{"recipe": {…}}）だけを受け付けるため、この仕組みを止める
  wrap_parameters false

  # 番号として受け付ける形。1以上の数字だけ
  # "12abc" を 12 と読んで、別のものを返さないようにする
  ID_FORMAT = /\A[1-9]\d*\z/

  # 書き込み（POST など）は、JSON で送られたものだけ受け付ける
  # ほかのサイトのページは、裏でフォームを送れる（ブラウザは localhost にも届く）
  # JSON は、別のサイトからはブラウザの事前の確かめで止まる（CORS は設定していない）
  # これで、ほかのサイトを開いただけで登録される（CSRF）のを防ぐ
  # DELETE は本文を送らないので、この確かめをしない。それでも、ほかのサイトからは消せない
  # - HTML のフォームは、DELETE を送れない
  # - ほかのサイトの JavaScript からの DELETE は、ブラウザの事前の確かめで止まる
  # - POST を DELETE に読み替える部品（Rack::MethodOverride）は、API モードの Rails に入っていない
  before_action :require_json_body, unless: -> { request.get? || request.head? || request.delete? }

  # 失敗したときに、どの API でも同じ形で返す（docs/API設計.md 1.3）
  # 下に書いたものほど、先に調べられる
  # 思ってもいないエラー（DB が止まった・コードの誤りなど）は、いちばん上に書く
  # ほかのどれにも当たらなかったときだけ、ここに来る
  rescue_from StandardError, with: :render_internal_error
  rescue_from ActiveRecord::RecordNotFound, with: :render_not_found
  rescue_from ActiveRecord::RecordInvalid, with: :render_validation_failed
  # 確かめたあと、保存までのわずかな間に、選んだカテゴリーやラベルが消された
  # DB の外部キーが断る。500 ではなく、選び直してもらう 422 にする
  rescue_from ActiveRecord::InvalidForeignKey, with: :render_choice_gone
  # JSON が壊れている・決めた形の箱がない（strong parameters で止まった）・行の形が違う
  rescue_from ActionController::ParameterMissing, ActionDispatch::Http::Parameters::ParseError,
              ActionController::BadRequest, with: :render_bad_request

  private

  # 失敗の返し方。4つの箱の形（success・data・error・meta）にそろえる
  # details は、項目ごとの理由（入力の誤りのときだけ）
  def render_error(status:, code:, messages:, details: nil)
    error = { code: code, messages: messages }
    error[:details] = details if details
    render status: status, json: { success: false, data: nil, error: error, meta: nil }
  end

  # 住所の番号。形が違う番号は、探さずに「見つからない」にする（404 を返す）
  def checked_id
    raise ActiveRecord::RecordNotFound unless ID_FORMAT.match?(params[:id].to_s)

    params[:id]
  end

  # 送られたままの JSON。壊れていたら 400
  # params ではなく、こちらで形を確かめたいときに使う
  # （Rails は params を作るときに、並びの中の null を取り除くなど、形を変えるため）
  def raw_json
    JSON.parse(request.raw_post)
  rescue JSON::ParserError
    raise ActionController::BadRequest
  end

  # どの表の、どの番号を探したかは返さない（中の作りを外に見せないため）
  def render_not_found
    render_error(status: :not_found, code: "not_found", messages: [ not_found_message ])
  end

  # 見つからないときの文。カテゴリーとラベルの API は、自分の文に変える
  def not_found_message
    I18n.t("api.errors.not_found")
  end

  # モデルの確かめで止まった（R-08）。何が違うかを日本語で返す
  # details のキーは項目の名前。材料と手順は何行目か（例：ingredients[1].name）
  def render_validation_failed(exception)
    errors = exception.record.errors
    render_error(status: :unprocessable_content, code: "validation_failed",
                 messages: errors.full_messages, details: errors.to_hash(true))
  end

  def render_choice_gone
    render_error(status: :unprocessable_content, code: "validation_failed",
                 messages: [ I18n.t("api.errors.choice_gone") ])
  end

  # 思ってもいないエラー。HTTP 500 を、4つの箱の形で返す
  # 何が起きたか（エラーの種類・文・場所）は、サーバーの記録にだけ残す
  # 返事には入れない（中の作りを外に見せないため。render_not_found と同じ考え）
  def render_internal_error(exception)
    Rails.logger.error("#{exception.class}: #{exception.message}\n#{exception.backtrace&.first(10)&.join("\n")}")
    render_error(status: :internal_server_error, code: "internal_error",
                 messages: [ I18n.t("api.errors.internal_error") ])
  end

  def require_json_body
    return if request.media_type == "application/json"

    render_error(status: :unsupported_media_type, code: "unsupported_media_type",
                 messages: [ I18n.t("api.errors.unsupported_media_type") ])
  end

  # 送られたデータの形が違う。中身の詳しい理由は返さない
  def render_bad_request
    render_error(status: :bad_request, code: "bad_request", messages: [ I18n.t("api.errors.bad_request") ])
  end
end
