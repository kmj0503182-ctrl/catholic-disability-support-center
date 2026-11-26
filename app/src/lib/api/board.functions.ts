import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireAdmin, requireMember, requireSession } from "../auth.server";
import { FACILITY_STATUSES, REQUEST_STATUSES, TASK_STATUSES, TRASH_TABLES } from "../constants";
import { db, logActivity, nowKst } from "../db.server";


type Row = Record<string, string | number | null>;

type TrashTable = (typeof TRASH_TABLES)[number];

async function softDelete(table: TrashTable, id: number, me: string) {
  await db()
    .prepare(`UPDATE ${table} SET deleted_at = ?, deleted_by = ? WHERE id = ?`)
    .bind(nowKst(), me, id)
    .run();
}

const s = (max = 2000) => z.string().max(max).default("");

const REVIEW_ONLY = ["완료", "보완 요청"];

export const getBoard = createServerFn({ method: "GET" }).handler(async () => {
  const { member: me, isAdmin } = await requireSession();
  const d = db();
  const [tasks, meetings, requests, facilities, links, activity] = await Promise.all([
    d.prepare("SELECT * FROM tasks WHERE deleted_at = '' ORDER BY id DESC").all(),
    d.prepare("SELECT * FROM meetings WHERE deleted_at = '' ORDER BY date DESC, id DESC").all(),
    d.prepare("SELECT * FROM requests WHERE deleted_at = '' ORDER BY id DESC").all(),
    d.prepare("SELECT * FROM facilities ORDER BY id ASC").all(),
    d.prepare("SELECT * FROM links WHERE deleted_at = '' ORDER BY category, id").all(),
    d.prepare("SELECT * FROM activity ORDER BY id DESC LIMIT 400").all(),
  ]);
  // 학생 접수함(0004 마이그레이션). 아직 표가 없어도 보드가 열리도록 감싼다.
  let studentRequests: Row[] = [];
  try {
    studentRequests = (
      await d
        .prepare(
          `SELECT * FROM student_requests
           ORDER BY CASE status WHEN '접수' THEN 0 ELSE 1 END,
                    CASE urgency WHEN '상' THEN 0 WHEN '중' THEN 1 ELSE 2 END,
                    id DESC
           LIMIT 200`,
        )
        .all()
    ).results as Row[];
  } catch {
    studentRequests = [];
  }

  const trash = isAdmin
    ? (
        await d
          .prepare(
            `SELECT 'tasks' AS tbl, id, title AS label, deleted_at, deleted_by FROM tasks WHERE deleted_at <> ''
             UNION ALL SELECT 'meetings', id, date || ' 회의록', deleted_at, deleted_by FROM meetings WHERE deleted_at <> ''
             UNION ALL SELECT 'requests', id, substr(content, 1, 40), deleted_at, deleted_by FROM requests WHERE deleted_at <> ''
             UNION ALL SELECT 'links', id, title, deleted_at, deleted_by FROM links WHERE deleted_at <> ''
             ORDER BY deleted_at DESC`,
          )
          .all()
      ).results
    : [];
  return {
    me,
    isAdmin,
    trash: trash as Row[],
    studentRequests,
    now: nowKst(),
    tasks: tasks.results as Row[],
    meetings: meetings.results as Row[],
    requests: requests.results as Row[],
    facilities: facilities.results as Row[],
    links: links.results as Row[],
    activity: activity.results as Row[],
  };
});

/* ---------- 과제 ---------- */

const taskInput = z.object({
  id: z.number().int().optional(),
  code: s(20),
  kind: z.enum(["단기", "중장기", "수시"]).default("수시"),
  title: z.string().min(1).max(200),
  assigner: s(40),
  owner: z.string().max(80).default("미배정"),
  dept: s(120),
  status: z.enum(TASK_STATUSES).default("예정"),
  priority: z.enum(["높음", "보통", "낮음"]).default("보통"),
  start_date: s(10),
  due_date: s(10),
  next_step: s(),
  result_link: s(1000),
  note: s(),
});

export const saveTask = createServerFn({ method: "POST" })
  .inputValidator(taskInput)
  .handler(async ({ data }) => {
    const { member: me, isAdmin } = await requireSession();
    const now = nowKst();
    const d = db();
    if (data.id) {
      const prev = await d
        .prepare("SELECT status FROM tasks WHERE id = ?")
        .bind(data.id)
        .first<{ status: string }>();
      if (!prev) throw new Error("NOT_FOUND");
      if (!isAdmin && prev.status !== data.status && REVIEW_ONLY.includes(data.status))
        throw new Error("ADMIN_ONLY");
      await d
        .prepare(
          `UPDATE tasks SET code=?, kind=?, title=?, assigner=?, owner=?, dept=?, status=?, priority=?,
           start_date=?, due_date=?, next_step=?, result_link=?, note=?, updated_at=?, updated_by=? WHERE id=?`,
        )
        .bind(
          data.code, data.kind, data.title, data.assigner, data.owner, data.dept, data.status,
          data.priority, data.start_date, data.due_date, data.next_step, data.result_link,
          data.note, now, me, data.id,
        )
        .run();
      await logActivity(
        me,
        data.id,
        prev.status !== data.status ? `상태 변경: ${data.status}` : "내용 수정",
        data.title,
      );
      return { id: data.id };
    }
    if (!isAdmin && REVIEW_ONLY.includes(data.status)) throw new Error("ADMIN_ONLY");
    const res = await d
      .prepare(
        `INSERT INTO tasks (code, kind, title, assigner, owner, dept, status, priority, start_date, due_date,
         next_step, result_link, note, created_at, updated_at, updated_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        data.code, data.kind, data.title, data.assigner || me, data.owner, data.dept, data.status,
        data.priority, data.start_date, data.due_date, data.next_step, data.result_link, data.note,
        now, now, me,
      )
      .run();
    const id = Number(res.meta.last_row_id);
    await logActivity(me, id, "과제 등록", data.title);
    return { id };
  });

export const moveTask = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.number().int(),
      status: z.enum(TASK_STATUSES),
      report_note: z.string().max(2000).optional(),
      result_link: z.string().max(1000).optional(),
      review_comment: z.string().max(2000).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const { member: me, isAdmin } = await requireSession();
    if (!isAdmin && REVIEW_ONLY.includes(data.status)) throw new Error("ADMIN_ONLY");
    const now = nowKst();
    const d = db();
    const t = await d
      .prepare("SELECT title, result_link FROM tasks WHERE id = ?")
      .bind(data.id)
      .first<{ title: string; result_link: string }>();
    if (!t) throw new Error("NOT_FOUND");

    if (data.status === "확인 요청") {
      await d
        .prepare(
          "UPDATE tasks SET status=?, report_note=?, result_link=?, requested_at=?, updated_at=?, updated_by=? WHERE id=?",
        )
        .bind(
          data.status, data.report_note ?? "", data.result_link || t.result_link, now, now, me, data.id,
        )
        .run();
      await logActivity(me, data.id, "확인 요청", data.report_note ?? "");
    } else if (data.status === "완료" || data.status === "보완 요청") {
      await d
        .prepare(
          "UPDATE tasks SET status=?, review_comment=?, reviewed_by=?, updated_at=?, updated_by=? WHERE id=?",
        )
        .bind(data.status, data.review_comment ?? "", me, now, me, data.id)
        .run();
      await logActivity(me, data.id, data.status, data.review_comment ?? "");
    } else {
      await d
        .prepare("UPDATE tasks SET status=?, updated_at=?, updated_by=? WHERE id=?")
        .bind(data.status, now, me, data.id)
        .run();
      await logActivity(me, data.id, `상태 변경: ${data.status}`, "");
    }
    return { ok: true };
  });

export const addTaskComment = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.number().int(), text: z.string().min(1).max(2000) }))
  .handler(async ({ data }) => {
    const me = await requireMember();
    await db()
      .prepare("UPDATE tasks SET updated_at=?, updated_by=? WHERE id=?")
      .bind(nowKst(), me, data.id)
      .run();
    await logActivity(me, data.id, "메모", data.text);
    return { ok: true };
  });

export const deleteTask = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    const me = await requireMember();
    const t = await db()
      .prepare("SELECT title FROM tasks WHERE id = ?")
      .bind(data.id)
      .first<{ title: string }>();
    await softDelete("tasks", data.id, me);
    await logActivity(me, data.id, "휴지통으로 이동", t?.title ?? "");
    return { ok: true };
  });

/* ---------- 회의록 ---------- */

export const saveMeeting = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.number().int().optional(),
      date: z.string().min(8).max(10),
      attendees: s(200),
      agenda: s(5000),
      decisions: s(5000),
    }),
  )
  .handler(async ({ data }) => {
    const me = await requireMember();
    const d = db();
    if (data.id) {
      await d
        .prepare("UPDATE meetings SET date=?, attendees=?, agenda=?, decisions=? WHERE id=?")
        .bind(data.date, data.attendees, data.agenda, data.decisions, data.id)
        .run();
      await logActivity(me, null, "회의록 수정", data.date);
      return { id: data.id };
    }
    const res = await d
      .prepare(
        "INSERT INTO meetings (date, attendees, agenda, decisions, created_by, created_at) VALUES (?,?,?,?,?,?)",
      )
      .bind(data.date, data.attendees, data.agenda, data.decisions, me, nowKst())
      .run();
    await logActivity(me, null, "회의록 등록", data.date);
    return { id: Number(res.meta.last_row_id) };
  });

export const deleteMeeting = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    const me = await requireMember();
    await softDelete("meetings", data.id, me);
    await logActivity(me, null, "회의록 휴지통 이동", "");
    return { ok: true };
  });

/* ---------- 요청함 ---------- */

export const saveRequest = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.number().int().optional(),
      received_at: s(10),
      channel: s(40),
      place: s(200),
      content: z.string().min(1).max(3000),
      urgency: z.enum(["긴급", "보통", "낮음"]).default("보통"),
      route: z.enum(["센터 즉시 처리", "관계 부서 협의"]).default("센터 즉시 처리"),
      dept: s(120),
      owner: z.string().max(80).default("미배정"),
      status: z.enum(REQUEST_STATUSES).default("접수"),
      action: s(3000),
      replied: z.boolean().default(false),
    }),
  )
  .handler(async ({ data }) => {
    const me = await requireMember();
    const now = nowKst();
    const d = db();
    if (data.id) {
      await d
        .prepare(
          `UPDATE requests SET received_at=?, channel=?, place=?, content=?, urgency=?, route=?, dept=?, owner=?,
           status=?, action=?, replied=?, updated_at=?, updated_by=? WHERE id=?`,
        )
        .bind(
          data.received_at, data.channel, data.place, data.content, data.urgency, data.route,
          data.dept, data.owner, data.status, data.action, data.replied ? 1 : 0, now, me, data.id,
        )
        .run();
      await logActivity(me, null, `요청 ${data.status}`, data.place || data.content.slice(0, 40));
      return { id: data.id };
    }
    const res = await d
      .prepare(
        `INSERT INTO requests (received_at, channel, place, content, urgency, route, dept, owner, status, action,
         replied, created_at, updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .bind(
        data.received_at, data.channel, data.place, data.content, data.urgency, data.route, data.dept,
        data.owner, data.status, data.action, data.replied ? 1 : 0, now, now, me,
      )
      .run();
    await logActivity(me, null, "요청 접수", data.place || data.content.slice(0, 40));
    return { id: Number(res.meta.last_row_id) };
  });

export const deleteRequest = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    const me = await requireMember();
    await softDelete("requests", data.id, me);
    return { ok: true };
  });

/* ---------- 시설 조사 ---------- */

export const saveFacility = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.number().int().optional(),
      building: z.string().min(1).max(80),
      surveyor: z.string().max(80).default("미배정"),
      status: z.enum(FACILITY_STATUSES).default("미착수"),
      improve_count: z.number().int().min(0).nullable().default(null),
      external_count: z.number().int().min(0).nullable().default(null),
      note: s(),
    }),
  )
  .handler(async ({ data }) => {
    const me = await requireMember();
    const now = nowKst();
    const d = db();
    if (data.id) {
      await d
        .prepare(
          "UPDATE facilities SET building=?, surveyor=?, status=?, improve_count=?, external_count=?, note=?, updated_at=?, updated_by=? WHERE id=?",
        )
        .bind(
          data.building, data.surveyor, data.status, data.improve_count, data.external_count,
          data.note, now, me, data.id,
        )
        .run();
    } else {
      await d
        .prepare(
          "INSERT INTO facilities (building, surveyor, status, improve_count, external_count, note, updated_at, updated_by) VALUES (?,?,?,?,?,?,?,?)",
        )
        .bind(
          data.building, data.surveyor, data.status, data.improve_count, data.external_count,
          data.note, now, me,
        )
        .run();
    }
    await logActivity(me, null, `시설 조사 ${data.status}`, data.building);
    return { ok: true };
  });

/* ---------- 자료실 ---------- */

export const saveLink = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      id: z.number().int().optional(),
      category: z.string().min(1).max(40),
      title: z.string().min(1).max(200),
      url: z.string().url().max(1000),
      note: s(300),
    }),
  )
  .handler(async ({ data }) => {
    await requireMember();
    const d = db();
    if (data.id) {
      await d
        .prepare("UPDATE links SET category=?, title=?, url=?, note=? WHERE id=?")
        .bind(data.category, data.title, data.url, data.note, data.id)
        .run();
    } else {
      await d
        .prepare("INSERT INTO links (category, title, url, note) VALUES (?,?,?,?)")
        .bind(data.category, data.title, data.url, data.note)
        .run();
    }
    return { ok: true };
  });

export const deleteLink = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.number().int() }))
  .handler(async ({ data }) => {
    const me = await requireMember();
    await softDelete("links", data.id, me);
    return { ok: true };
  });

/* ---------- 관리자: 휴지통·백업 ---------- */

const trashRef = z.object({ table: z.enum(TRASH_TABLES), id: z.number().int() });

export const restoreItem = createServerFn({ method: "POST" })
  .inputValidator(trashRef)
  .handler(async ({ data }) => {
    const me = await requireAdmin();
    await db()
      .prepare(`UPDATE ${data.table} SET deleted_at = '', deleted_by = '' WHERE id = ?`)
      .bind(data.id)
      .run();
    await logActivity(me, data.table === "tasks" ? data.id : null, "휴지통에서 되살림", data.table);
    return { ok: true };
  });

export const purgeItem = createServerFn({ method: "POST" })
  .inputValidator(trashRef)
  .handler(async ({ data }) => {
    await requireAdmin();
    await db()
      .prepare(`DELETE FROM ${data.table} WHERE id = ? AND deleted_at <> ''`)
      .bind(data.id)
      .run();
    return { ok: true };
  });

export const emptyTrash = createServerFn({ method: "POST" }).handler(async () => {
  const me = await requireAdmin();
  const d = db();
  for (const table of TRASH_TABLES) await d.prepare(`DELETE FROM ${table} WHERE deleted_at <> ''`).run();
  await logActivity(me, null, "휴지통 비움", "");
  return { ok: true };
});

export const exportAll = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const d = db();
  const q = async (sql: string) => (await d.prepare(sql).all()).results as Row[];
  return {
    exportedAt: nowKst(),
    tasks: await q("SELECT * FROM tasks ORDER BY id"),
    meetings: await q("SELECT * FROM meetings ORDER BY date, id"),
    requests: await q("SELECT * FROM requests ORDER BY id"),
    facilities: await q("SELECT * FROM facilities ORDER BY id"),
    links: await q("SELECT * FROM links ORDER BY id"),
    activity: await q("SELECT * FROM activity ORDER BY id"),
  };
});
