// 詳細の画面で使う、レシピの1件の読み込み（サーバーの側だけで使う）
// タブの題名（generateMetadata）と画面の中身の両方が呼ぶので、1回の表示の中では1回だけ取りに行く
// React の cache は、表示1回ごとに分かれる。次に開いたときは、また最新を取りに行く

import { cache } from "react";
import { fetchRecipe } from "./recipes";

export const getRecipeForPage = cache(fetchRecipe);
