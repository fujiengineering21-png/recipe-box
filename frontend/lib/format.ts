// 「2026-12-15」を「2026年12月15日」にする（試作品と同じ出し方）
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${year}年${Number(month)}月${Number(day)}日`;
}
