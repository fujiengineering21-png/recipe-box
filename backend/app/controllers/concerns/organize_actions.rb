# カテゴリーとラベルの API で、同じ動きをまとめたもの（docs/API設計.md 8章・9章）
# 使う側のコントローラーは、次の4つを決める
# - organize_model：Category か Label
# - count_table：件数を数える表（recipes か recipe_labels）
# - organize_params：受け取ってよい項目（strong parameters）
# - organize_hash：返す形
module OrganizeActions
  extend ActiveSupport::Concern

  # 一覧。使っているレシピの件数（recipes_count）も付けて、作った順に返す（S-05）
  def index
    records = counted.order(:id).to_a

    render json: {
      success: true,
      data: records.map { |record| organize_hash(record) },
      error: nil,
      # limit は作れる数の上限。画面で「追加」を押せなくするのに使う（R-04）
      meta: { total: records.size, limit: organize_model::MAX_COUNT }
    }
  end

  def create
    record = organize_model.new(organize_params)
    save_with_name_check!(record)

    render status: :created, json: { success: true, data: organize_hash(counted.find(record.id)), error: nil, meta: nil }
  end

  def update
    record = organize_model.find(checked_id)
    record.assign_attributes(organize_params)
    save_with_name_check!(record)

    render json: { success: true, data: organize_hash(counted.find(record.id)), error: nil, meta: nil }
  end

  # 消す（F-09・F-10）。レシピは消えない
  # カテゴリー：レシピは「未分類」になる。ラベル：結び付きだけが消える
  # どちらも DB の外部キーが行う。レシピの edited_at は変わらない（並び順は動かない）
  def destroy
    record = organize_model.find(checked_id)
    record.destroy!

    render json: { success: true, data: { id: record.id }, error: nil, meta: nil }
  end

  private

  # 件数付きで読む。left_joins：レシピが0件でも行を残す
  def counted
    table = organize_model.table_name
    organize_model.left_joins(count_table)
                  .select("#{table}.*, COUNT(#{count_table}.id) AS recipes_count")
                  .group("#{table}.id")
  end

  # 同じ名前の確かめ（R-13）は、保存の前に DB を見る
  # 2つの画面でほぼ同時に同じ名前を作ると、どちらも確かめを通ってしまう
  # そのときは DB の決まり（同じ名前は1つだけ）が断るので、同じ 422 の形にする
  def save_with_name_check!(record)
    record.save!
  rescue ActiveRecord::RecordNotUnique
    record.errors.add(:name, :taken)
    raise ActiveRecord::RecordInvalid, record
  end
end
