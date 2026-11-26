import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireMember } from "../auth.server";
import { db, logActivity, nowKst } from "../db.server";
import { logToSheet } from "../sheet.server";
import { classifyUrgency } from "../urgency";

/** 지금으로부터 N분 전 시각 (KST, "YYYY-MM-DD HH:MM"). 문자열 비교로 중복을 막는다 */
function kstMinutesAgo(minutes: number): string {
  const d = new Date(Date.now() + 9 * 3600 * 1000 - minutes * 60 * 1000);
  return d.toISOString().slice(0, 16).replace("T", " ");
}

const studentRequestInput = z.object({
  name: z.string().trim().min(1, "이름을 입력해 주세요.").max(40, "이름이 너무 깁니다."),
  student_no: z
    .string()
    .trim()
    .min(1, "학번을 입력해 주세요.")
    .max(20, "학번이 너무 깁니다.")
    .regex(/^[0-9A-Za-z-]{2,20}$/, "학번은 숫자와 영문으로 입력해 주세요."),
  content: z
    .string()
    .trim()
    .min(5, "요청 내용을 5자 이상 적어 주세요.")
    .max(3000, "요청 내용은 3000자까지 적을 수 있습니다."),
});

export type StudentSubmitResult = {
  id: number;
  createdAt: string;
  urgency: string;
  duplicate: boolean;
};

/** 학생용: 로그인 없이 요청을 접수한다. 같은 내용의 연속 제출은 저장하지 않는다. */
export const submitStudentRequest = createServerFn({ method: "POST" })
  .inputValidator(studentRequestInput)
  .handler(async ({ data }): Promise<StudentSubmitResult> => {
    const d = db();
    const cutoff = kstMinutesAgo(10);

    const recent = await d
      .prepare("SELECT COUNT(*) AS n FROM student_requests WHERE student_no = ? AND created_at >= ?")
      .bind(data.student_no, cutoff)
      .first<{ n: number }>();
    if ((recent?.n ?? 0) >= 5) throw new Error("TOO_MANY");

    const dup = await d
      .prepare(
        `SELECT id, created_at, urgency FROM student_requests
         WHERE name = ? AND student_no = ? AND content = ? AND created_at >= ?
         ORDER BY id DESC LIMIT 1`,
      )
      .bind(data.name, data.student_no, data.content, cutoff)
      .first<{ id: number; created_at: string; urgency: string }>();
    if (dup) {
      return { id: dup.id, createdAt: dup.created_at, urgency: dup.urgency, duplicate: true };
    }

    const urgency = classifyUrgency(data.content);
    const now = nowKst();
    const res = await d
      .prepare(
        `INSERT INTO student_requests (name, student_no, content, urgency, status, created_at)
         VALUES (?, ?, ?, ?, '접수', ?)`,
      )
      .bind(data.name, data.student_no, data.content, urgency, now)
      .run();
    await logActivity("학생 요청", null, "학생 요청 접수", `${data.name} · ${data.student_no}`);
    const id = Number(res.meta.last_row_id);
    await logToSheet({
      type: "student_request",
      at: now,
      requestId: id,
      name: data.name,
      studentNo: data.student_no,
      urgency,
      content: data.content,
      status: "접수",
    });
    return { id, createdAt: now, urgency, duplicate: false };
  });

/** 센터용: 접수한 학생 요청을 처리 완료로 표시하거나 되돌린다. */
export const setStudentRequestStatus = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.number().int(), status: z.enum(["접수", "처리 완료"]) }))
  .handler(async ({ data }) => {
    const me = await requireMember();
    const now = nowKst();
    const done = data.status === "처리 완료";
    const row = await db()
      .prepare("SELECT name, student_no, urgency, content FROM student_requests WHERE id = ?")
      .bind(data.id)
      .first<{ name: string; student_no: string; urgency: string; content: string }>();
    await db()
      .prepare("UPDATE student_requests SET status = ?, handled_at = ?, handled_by = ? WHERE id = ?")
      .bind(data.status, done ? now : "", done ? me : "", data.id)
      .run();
    await logActivity(me, null, `학생 요청 ${data.status}`, "");
    if (row) {
      await logToSheet({
        type: "student_status",
        at: now,
        requestId: data.id,
        name: row.name,
        studentNo: row.student_no,
        urgency: row.urgency,
        content: row.content,
        status: data.status,
        handledBy: done ? me : "",
      });
    }
    return { ok: true };
  });
