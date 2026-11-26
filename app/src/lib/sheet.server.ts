import { bindings } from "./bindings.server";

export type SheetEvent = {
  type: "student_request" | "student_status";
  at: string;
  requestId: number;
  name: string;
  studentNo: string;
  urgency: string;
  content: string;
  status: string;
  handledBy?: string;
};

/**
 * 구글 앱스 스크립트 웹앱으로 한 줄을 보낸다.
 * 주소(GAS_WEBHOOK_URL)가 설정되지 않았거나 구글이 응답하지 않아도 접수 자체는 그대로 둔다.
 */
export async function logToSheet(event: SheetEvent): Promise<void> {
  const { GAS_WEBHOOK_URL, GAS_WEBHOOK_TOKEN } = bindings();
  if (!GAS_WEBHOOK_URL) return;
  try {
    await fetch(GAS_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: GAS_WEBHOOK_TOKEN ?? "", ...event }),
      signal: AbortSignal.timeout(4000),
      redirect: "follow",
    });
  } catch {
    /* 기록 실패는 조용히 넘긴다. 접수는 이미 저장되어 있다. */
  }
}
