class ApplicationRecord < ActiveRecord::Base
  primary_abstract_class

  # 前後の空白を取り、空白だけなら「空」（nil）にする（R-02）
  # Ruby の strip は全角の空白を取らないので、[[:space:]] で取る
  # 空の文字（''）も「空」になる
  STRIP_BLANK = ->(value) { value.gsub(/\A[[:space:]]+|[[:space:]]+\z/, "").presence }

  # 項目の名前を日本語にするとき、行の番号（ingredients[1].name の [1]）を外して探す
  # 外さないと、ja.yml の訳が見つからず「Ingredients[1] name」と英語で出てしまう
  def self.human_attribute_name(attribute, options = {})
    super(attribute.to_s.gsub(/\[\d+\]/, ""), options)
  end

  # 文字の列に、上の決まりを付ける
  def self.strips_blank(*names)
    normalizes(*names, with: STRIP_BLANK)
  end

  # 新しく作るとき、表の行の数が上限に届いていたら断る（R-04）
  def self.limits_total_count(max, message)
    validate on: :create do
      errors.add(:base, message, count: max) if self.class.count >= max
    end
  end
end
