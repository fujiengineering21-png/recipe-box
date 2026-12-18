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

  # 名前に使えない字（R-09）
  # 絵文字：Extended_Pictographic（🍣 ☕ ♥ © など）と、絵文字の部品
  #   （国旗・1️⃣・肌の色・つなぎの字など）。部品のうち、ASCII の数字・#・* は止めない
  EMOJI = /[[\p{Extended_Pictographic}\p{Emoji_Component}]&&[^\p{ASCII}]]/
  # 特別な漢字など、U+10000 より後ろの字（𩸽・𠮷 など）
  # MySQL の照合順序（utf8mb4_general_ci）は、これらをどれも同じ字と見なすため
  # 同じ名前の確かめ（R-13）が、別の名前を「同じ」と断ってしまう
  SUPPLEMENTARY_CHAR = /[\u{10000}-\u{10FFFF}]/

  # 名前に絵文字を入れない（R-09）。special_kanji: true なら、特別な漢字も止める
  # 料理名は特別な漢字を止めない（𩸽 などを本当に使うため）。カテゴリー名・ラベル名は止める
  def self.rejects_emoji(*names, special_kanji: false)
    validate do
      names.each do |name|
        value = public_send(name)
        next unless value.is_a?(String)

        if EMOJI.match?(value)
          errors.add(name, :emoji)
        elsif special_kanji && SUPPLEMENTARY_CHAR.match?(value)
          errors.add(name, :special_kanji)
        end
      end
    end
  end

  # 新しく作るとき、表の行の数が上限に届いていたら断る（R-04）
  def self.limits_total_count(max, message)
    validate on: :create do
      errors.add(:base, message, count: max) if self.class.count >= max
    end
  end
end
