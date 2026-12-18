import type { Metadata } from "next";
import { RecipeForm } from "../../components/RecipeForm";

export const metadata: Metadata = {
  title: "レシピを登録｜Recipe Box（レシピボックス）",
};

// S-03 レシピ入力（登録）（住所：/recipes/new）
// /recipes/[id] より、決まった名前の new が先に選ばれる
export default function NewRecipePage() {
  return (
    <main className="page">
      <RecipeForm mode="create" />
    </main>
  );
}
