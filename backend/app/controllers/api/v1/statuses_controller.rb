module Api
  module V1
    # 今つないでいる DB の種類を返す API（docs/API設計.md 12章。機能一覧.md F-61）
    # 画面の上の帯に「開発用」の印を出すかどうかを、表側（Next.js）が決めるために使う
    # DB には触らない。DB が止まっていても答えられる
    class StatusesController < ApplicationController
      def show
        render json: { success: true, data: { environment: Rails.env.to_s }, error: nil, meta: nil }
      end
    end
  end
end
