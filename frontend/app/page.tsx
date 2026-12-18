import { redirect } from "next/navigation";

// いちばん上の住所（/）を開いたら、レシピ一覧（/recipes）へ移る
// 画面設計.md 1.1 で、一覧の住所を /recipes と決めているため
export default function Home() {
  redirect("/recipes");
}
