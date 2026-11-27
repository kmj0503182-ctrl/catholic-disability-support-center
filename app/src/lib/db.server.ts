import { bindings } from "./bindings.server";
import { guardDb } from "./demo-db.server";

export function db() {
  const { DB } = bindings();
  if (!DB) throw new Error("DB_NOT_READY");
  return guardDb(DB);
}

/** 서울 시간 기준 "YYYY-MM-DD HH:MM" */
export function nowKst(): string {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 16).replace("T", " ");
}

export async function logActivity(
  member: string,
  taskId: number | null,
  action: string,
  detail = "",
) {
  await db()
    .prepare("INSERT INTO activity (at, member, task_id, action, detail) VALUES (?, ?, ?, ?, ?)")
    .bind(nowKst(), member, taskId, action, detail)
    .run();
}
