// 今つないでいる DB の種類を、裏側（Rails）に聞く（docs/API設計.md 12章。機能一覧.md F-61）
// Next.js のサーバーの側で呼ぶ

import { apiBaseUrl, LOAD_TIMEOUT_MS } from "./recipes";

// Rails の環境の名前。development は開発用、personal は自分用（本物のレシピ）
export type ServerEnvironment = "development" | "personal" | "production" | "test";

const ENVIRONMENTS: readonly ServerEnvironment[] = ["development", "personal", "production", "test"];

function isServerEnvironment(value: unknown): value is ServerEnvironment {
  return typeof value === "string" && (ENVIRONMENTS as readonly string[]).includes(value);
}

// 届いた JSON が、決めた形（success と data.environment）かを確かめる
function readEnvironment(body: unknown): ServerEnvironment | null {
  if (typeof body !== "object" || body === null) return null;
  const { success, data } = body as { success?: unknown; data?: unknown };
  if (success !== true || typeof data !== "object" || data === null) return null;
  const environment = (data as { environment?: unknown }).environment;
  return isServerEnvironment(environment) ? environment : null;
}

// 環境の名前を返す。つながらない・時間切れ・形が違うときは null（画面は「DB を確認できません」の印を出す）
// 印は飾りなので、ここで失敗しても画面は止めない。レシピの一覧などが、それぞれ失敗を知らせる
export async function fetchServerEnvironment(): Promise<ServerEnvironment | null> {
  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/status`, {
      cache: "no-store",
      signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return readEnvironment(await response.json());
  } catch {
    return null;
  }
}
