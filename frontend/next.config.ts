import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next.js 16 の新しいキャッシュの仕組み（create-next-app 16.5.2 の標準のまま）
  // 一覧は開くたびに作り直す（app/components/RecipeList.tsx の connection()）
  cacheComponents: true,
  partialPrefetching: true,
  // next dev が AI 向けの AGENTS.md を自動で作らないようにする
  // AI への指示は、リポジトリの CLAUDE.md だけにまとめるため（イシュー #16）
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
