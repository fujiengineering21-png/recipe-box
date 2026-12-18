// 名前に使えない字（R-09）。Rails（ApplicationRecord.rejects_emoji）と同じ決まり
// 画面（1段目）と Next.js のサーバー（2段目）で、送る前に早めに知らせるために使う
// 本当の守りは Rails（3段目）

// 絵文字（🍣 ☕ ♥ © など）と、絵文字の部品（国旗・1️⃣・肌の色・つなぎの字など）
// new RegExp で書く：tsconfig の target（ES2017）では、\p{…} の書き方を TypeScript が受け付けないため
const EMOJI_CHAR = new RegExp("[\\p{Extended_Pictographic}\\p{Emoji_Component}]", "u");
// 部品のうち、ASCII の字（数字・#・*）は止めない
const LAST_ASCII = 0x7f;
// これより後ろの字が「特別な漢字など」（𩸽・𠮷 など）
const LAST_BASIC = 0xffff;

function codePoints(value: string): number[] {
  return [...value].map((char) => char.codePointAt(0) ?? 0);
}

export function hasEmoji(value: string): boolean {
  return [...value].some((char) => (char.codePointAt(0) ?? 0) > LAST_ASCII && EMOJI_CHAR.test(char));
}

export function hasSpecialKanji(value: string): boolean {
  return codePoints(value).some((point) => point > LAST_BASIC);
}

// 使えない字があれば、その理由の文。なければ null
// label は項目の名前（「料理名」「カテゴリー名」「ラベル名」）
// specialKanji：特別な漢字も止めるか。料理名は止めない（𩸽 などを本当に使うため）
export function findNameCharError(label: string, value: string, specialKanji: boolean): string | null {
  if (hasEmoji(value)) return `${label}に絵文字は使えません`;
  if (specialKanji && hasSpecialKanji(value)) return `${label}に一部の特別な漢字（𩸽 など）は使えません`;
  return null;
}
