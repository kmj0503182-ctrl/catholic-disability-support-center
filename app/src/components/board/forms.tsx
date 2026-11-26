import { useState, type FormEvent } from "react";

import {
  addTaskComment,
  deleteLink,
  deleteMeeting,
  deleteRequest,
  deleteTask,
  moveTask,
  saveFacility,
  saveLink,
  saveMeeting,
  saveRequest,
  saveTask,
} from "../../lib/api/board.functions";
import { FACILITY_STATUSES, MEMBERS, REQUEST_STATUSES, TASK_STATUSES } from "../../lib/constants";
import type { Activity, Facility, LinkItem, Meeting, Req, Task } from "./types";
import { DueTag, Field, Modal, PriorityTag, StatusPill, copyText, errText, todayKst } from "./ui";

type Done = () => Promise<void> | void;

export function MemberDatalist() {
  return (
    <datalist id="member-list">
      {MEMBERS.map((m) => (
        <option key={m} value={m} />
      ))}
      <option value="미배정" />
      <option value="공동" />
    </datalist>
  );
}

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      return true;
    } catch (e) {
      setError(errText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

/* ---------- 과제 등록·수정 ---------- */

export function TaskForm({
  initial,
  me,
  isAdmin,
  onClose,
  onSaved,
}: {
  initial?: Partial<Task>;
  me: string;
  isAdmin: boolean;
  onClose: () => void;
  onSaved: (id: number) => void;
}) {
  const statusOptions = TASK_STATUSES.filter(
    (s) => isAdmin || (s !== "완료" && s !== "보완 요청") || s === initial?.status,
  );
  const [f, setF] = useState({
    code: initial?.code ?? "",
    kind: (initial?.kind as "단기" | "중장기" | "수시") ?? "수시",
    title: initial?.title ?? "",
    assigner: initial?.assigner ?? me,
    owner: initial?.owner ?? me,
    dept: initial?.dept ?? "",
    status: (initial?.status as (typeof TASK_STATUSES)[number]) ?? "예정",
    priority: (initial?.priority as "높음" | "보통" | "낮음") ?? "보통",
    start_date: initial?.start_date ?? todayKst(),
    due_date: initial?.due_date ?? "",
    next_step: initial?.next_step ?? "",
    result_link: initial?.result_link ?? "",
    note: initial?.note ?? "",
  });
  const [more, setMore] = useState(Boolean(initial?.id));
  const { busy, error, run } = useSubmit();
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }) as typeof p);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    let newId = initial?.id ?? 0;
    const ok = await run(async () => {
      const r = await saveTask({ data: { ...f, id: initial?.id } });
      newId = r.id;
    });
    if (ok) onSaved(newId);
  };

  return (
    <Modal title={initial?.id ? "과제 수정" : "새 과제 등록"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="과제명" required>
          <input
            className="input"
            value={f.title}
            onChange={(e) => set("title")(e.target.value)}
            required
            maxLength={200}
            placeholder="예: 약학관 주차구역 설치 위치 확인"
          />
        </Field>
        <div className="form__row">
          <Field label="담당자" required hint="여러 명이면 쉼표로 구분">
            <input
              className="input"
              list="member-list"
              value={f.owner}
              onChange={(e) => set("owner")(e.target.value)}
              required
            />
          </Field>
          <Field label="마감일" required>
            <input
              className="input"
              type="date"
              value={f.due_date}
              onChange={(e) => set("due_date")(e.target.value)}
              required
            />
          </Field>
        </div>
        {!more ? (
          <button type="button" className="link-btn" onClick={() => setMore(true)}>
            + 세부 항목 더 입력하기 (선택)
          </button>
        ) : (
          <>
            <div className="form__row">
              <Field label="구분">
                <select className="input" value={f.kind} onChange={(e) => set("kind")(e.target.value)}>
                  <option>단기</option>
                  <option>중장기</option>
                  <option>수시</option>
                </select>
              </Field>
              <Field label="과제 번호" hint="예: S3, L2">
                <input className="input" value={f.code} onChange={(e) => set("code")(e.target.value)} maxLength={20} />
              </Field>
            </div>
            <div className="form__row">
              <Field label="상태">
                <select className="input" value={f.status} onChange={(e) => set("status")(e.target.value)}>
                  {statusOptions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
              <Field label="우선순위">
                <select className="input" value={f.priority} onChange={(e) => set("priority")(e.target.value)}>
                  <option>높음</option>
                  <option>보통</option>
                  <option>낮음</option>
                </select>
              </Field>
            </div>
            <div className="form__row">
              <Field label="지시자">
                <input className="input" list="member-list" value={f.assigner} onChange={(e) => set("assigner")(e.target.value)} />
              </Field>
              <Field label="시작일">
                <input className="input" type="date" value={f.start_date} onChange={(e) => set("start_date")(e.target.value)} />
              </Field>
            </div>
            <Field label="협조 부서" hint="예: 시설팀, 도서관">
              <input className="input" value={f.dept} onChange={(e) => set("dept")(e.target.value)} />
            </Field>
            <Field label="다음 할 일">
              <textarea className="input" rows={3} value={f.next_step} onChange={(e) => set("next_step")(e.target.value)} />
            </Field>
            <Field label="결과물 링크" hint="구글 드라이브 문서나 시트 주소">
              <input className="input" type="url" value={f.result_link} onChange={(e) => set("result_link")(e.target.value)} placeholder="https://drive.google.com/..." />
            </Field>
            <Field label="메모">
              <textarea className="input" rows={2} value={f.note} onChange={(e) => set("note")(e.target.value)} />
            </Field>
          </>
        )}
        {error ? <p className="form__error" role="alert">{error}</p> : null}
        <div className="form__actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn-save" disabled={busy}>
            {busy ? "저장 중…" : "저장"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- 과제 상세 ---------- */

export function TaskDetail({
  task,
  activity,
  me,
  isAdmin,
  today,
  onClose,
  onEdit,
  reload,
}: {
  task: Task;
  activity: Activity[];
  me: string;
  isAdmin: boolean;
  today: string;
  onClose: () => void;
  onEdit: () => void;
  reload: Done;
}) {
  const { busy, error, run } = useSubmit();
  const [mode, setMode] = useState<"" | "report" | "redo">("");
  const [note, setNote] = useState("");
  const [link, setLink] = useState(task.result_link);
  const [comment, setComment] = useState("");
  const [memo, setMemo] = useState("");
  const [copied, setCopied] = useState(false);
  const log = activity.filter((a) => a.task_id === task.id);

  const move = async (status: (typeof TASK_STATUSES)[number], extra: { report_note?: string; result_link?: string; review_comment?: string } = {}) => {
    const ok = await run(() => moveTask({ data: { id: task.id, status, ...extra } }));
    if (ok) {
      setMode("");
      setNote("");
      setComment("");
      await reload();
    }
  };

  const share = async () => {
    const ok = await copyText(`${window.location.origin}/board?task=${task.id}`);
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const remove = async () => {
    if (!window.confirm(`"${task.title}" 과제를 휴지통으로 옮길까요? 관리자가 되살릴 수 있습니다.`)) return;
    const ok = await run(() => deleteTask({ data: { id: task.id } }));
    if (ok) {
      onClose();
      await reload();
    }
  };

  const addMemo = async (e: FormEvent) => {
    e.preventDefault();
    if (!memo.trim()) return;
    const ok = await run(() => addTaskComment({ data: { id: task.id, text: memo.trim() } }));
    if (ok) {
      setMemo("");
      await reload();
    }
  };

  return (
    <Modal title={task.title} onClose={onClose}>
      <div className="detail">
        <div className="detail__tags">
          {task.code ? <span className="code">{task.code}</span> : null}
          <StatusPill status={task.status} />
          <PriorityTag priority={task.priority} />
          <DueTag due={task.due_date} today={today} done={task.status === "완료"} />
        </div>
        <dl className="detail__grid">
          <dt>담당자</dt>
          <dd>{task.owner || "미배정"}</dd>
          <dt>지시자</dt>
          <dd>{task.assigner || "기록 없음"}</dd>
          <dt>구분</dt>
          <dd>{task.kind}</dd>
          <dt>협조 부서</dt>
          <dd>{task.dept || "없음"}</dd>
          <dt>다음 할 일</dt>
          <dd className="pre">{task.next_step || "기록 없음"}</dd>
          <dt>결과물</dt>
          <dd>
            {task.result_link ? (
              <a href={task.result_link} target="_blank" rel="noreferrer" className="ext-link">
                결과물 열기 ↗
              </a>
            ) : (
              "아직 없음"
            )}
          </dd>
          {task.report_note ? (
            <>
              <dt>보고 메모</dt>
              <dd className="pre">{task.report_note}</dd>
            </>
          ) : null}
          {task.review_comment ? (
            <>
              <dt>확인 의견</dt>
              <dd className="pre">
                {task.review_comment}
                {task.reviewed_by ? <span className="muted"> · {task.reviewed_by}</span> : null}
              </dd>
            </>
          ) : null}
          {task.note ? (
            <>
              <dt>메모</dt>
              <dd className="pre">{task.note}</dd>
            </>
          ) : null}
          <dt>최근 수정</dt>
          <dd className="muted">
            {task.updated_at} · {task.updated_by}
          </dd>
        </dl>

        <section className="detail__actions" aria-label="상태 바꾸기">
          {task.status === "확인 요청" && !isAdmin ? (
            <p className="notice">관리자(이서영 선생님)의 확인을 기다리는 중입니다.</p>
          ) : task.status === "확인 요청" ? (
            <div className="action-row">
              <button type="button" className="btn-approve" disabled={busy} onClick={() => move("완료", { review_comment: comment })}>
                ✓ 확인 완료
              </button>
              <button type="button" className="btn-redo" disabled={busy} onClick={() => setMode("redo")}>
                ↺ 보완 요청
              </button>
            </div>
          ) : task.status !== "완료" ? (
            <div className="action-row">
              {task.status !== "진행 중" ? (
                <button type="button" className="btn-step" disabled={busy} onClick={() => move("진행 중")}>
                  ▶ 진행 중으로
                </button>
              ) : null}
              <button type="button" className="btn-report" disabled={busy} onClick={() => setMode("report")}>
                ✋ 확인 요청(보고)
              </button>
              {task.status !== "외부 협조 대기" ? (
                <button type="button" className="btn-step" disabled={busy} onClick={() => move("외부 협조 대기")}>
                  ⧗ 외부 협조 대기
                </button>
              ) : null}
              {task.status !== "보류" ? (
                <button type="button" className="btn-step" disabled={busy} onClick={() => move("보류")}>
                  ‖ 보류
                </button>
              ) : null}
            </div>
          ) : (
            <div className="action-row">
              <button type="button" className="btn-step" disabled={busy} onClick={() => move("진행 중")}>
                ▶ 다시 진행
              </button>
            </div>
          )}

          {mode === "report" ? (
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                void move("확인 요청", { report_note: note, result_link: link });
              }}
            >
              <Field label="한 줄 보고" required>
                <input className="input" value={note} onChange={(e) => setNote(e.target.value)} required placeholder="예: 6개 건물 책상 현황 정리 완료, 2곳 시설팀 확인 필요" />
              </Field>
              <Field label="결과물 링크" hint="드라이브 문서 주소를 붙여 주세요">
                <input className="input" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive.google.com/..." />
              </Field>
              <div className="form__actions">
                <button type="button" className="btn-ghost" onClick={() => setMode("")}>
                  취소
                </button>
                <button type="submit" className="btn-save" disabled={busy}>
                  담당자에게 확인 요청
                </button>
              </div>
            </form>
          ) : null}

          {mode === "redo" ? (
            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                void move("보완 요청", { review_comment: comment });
              }}
            >
              <Field label="보완할 내용" required>
                <textarea className="input" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} required />
              </Field>
              <div className="form__actions">
                <button type="button" className="btn-ghost" onClick={() => setMode("")}>
                  취소
                </button>
                <button type="submit" className="btn-redo" disabled={busy}>
                  보완 요청 보내기
                </button>
              </div>
            </form>
          ) : null}
          {error ? <p className="form__error" role="alert">{error}</p> : null}
        </section>

        <section className="detail__log" aria-label="활동 기록">
          <h3 className="sub-title">활동 기록</h3>
          <form className="memo-form" onSubmit={addMemo}>
            <input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder={`${me} 이름으로 메모 남기기`} />
            <button type="submit" className="btn-memo" disabled={busy || !memo.trim()}>
              남기기
            </button>
          </form>
          {log.length === 0 ? (
            <p className="muted">아직 기록이 없습니다.</p>
          ) : (
            <ol className="log">
              {log.map((a) => (
                <li key={a.id}>
                  <span className="log__at">{a.at.slice(5)}</span>
                  <span className="log__who">{a.member}</span>
                  <span className="log__what">
                    {a.action}
                    {a.detail && a.action !== "과제 등록" && a.action !== "내용 수정" ? `: ${a.detail}` : ""}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <div className="detail__foot">
          <button type="button" className="btn-ghost" onClick={onEdit}>
            ✎ 수정
          </button>
          <button type="button" className="btn-ghost" onClick={share}>
            {copied ? "링크 복사됨" : "🔗 카톡 공유용 링크 복사"}
          </button>
          <button type="button" className="btn-danger" onClick={remove}>
            삭제
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ---------- 회의록 ---------- */

export function MeetingForm({
  meeting,
  onClose,
  reload,
}: {
  meeting?: Meeting;
  onClose: () => void;
  reload: Done;
}) {
  const [date, setDate] = useState(meeting?.date ?? todayKst());
  const [att, setAtt] = useState<string[]>(
    meeting?.attendees ? meeting.attendees.split(",").map((x) => x.trim()).filter(Boolean) : [...MEMBERS],
  );
  const [agenda, setAgenda] = useState(meeting?.agenda ?? "");
  const [decisions, setDecisions] = useState(meeting?.decisions ?? "");
  const { busy, error, run } = useSubmit();

  const toggle = (m: string) => setAtt((p) => (p.includes(m) ? p.filter((x) => x !== m) : [...p, m]));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(() =>
      saveMeeting({ data: { id: meeting?.id, date, attendees: att.join(", "), agenda, decisions } }),
    );
    if (ok) {
      await reload();
      onClose();
    }
  };
  const remove = async () => {
    if (!meeting || !window.confirm("이 회의록을 휴지통으로 옮길까요? 관리자가 되살릴 수 있습니다.")) return;
    const ok = await run(() => deleteMeeting({ data: { id: meeting.id } }));
    if (ok) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal title={meeting ? "회의록 수정" : "회의록 작성"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="회의 날짜" required>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        <fieldset className="field">
          <legend className="field__label">참석자</legend>
          <div className="check-row">
            {MEMBERS.map((m) => (
              <label key={m} className="check">
                <input type="checkbox" checked={att.includes(m)} onChange={() => toggle(m)} /> {m}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="안건">
          <textarea className="input" rows={4} value={agenda} onChange={(e) => setAgenda(e.target.value)} />
        </Field>
        <Field label="결정사항" hint="한 줄에 하나씩 적으면 각 줄을 바로 과제로 만들 수 있습니다">
          <textarea className="input" rows={6} value={decisions} onChange={(e) => setDecisions(e.target.value)} />
        </Field>
        {error ? <p className="form__error" role="alert">{error}</p> : null}
        <div className="form__actions">
          {meeting ? (
            <button type="button" className="btn-danger" onClick={remove}>
              삭제
            </button>
          ) : null}
          <button type="button" className="btn-ghost" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn-save" disabled={busy}>
            저장
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- 요청 ---------- */

export function RequestForm({ req, onClose, reload }: { req?: Req; onClose: () => void; reload: Done }) {
  const [f, setF] = useState({
    received_at: req?.received_at ?? todayKst(),
    channel: req?.channel ?? "방문",
    place: req?.place ?? "",
    content: req?.content ?? "",
    urgency: (req?.urgency as "긴급" | "보통" | "낮음") ?? "보통",
    route: (req?.route as "센터 즉시 처리" | "관계 부서 협의") ?? "센터 즉시 처리",
    dept: req?.dept ?? "",
    owner: req?.owner ?? "미배정",
    status: (req?.status as (typeof REQUEST_STATUSES)[number]) ?? "접수",
    action: req?.action ?? "",
    replied: Boolean(req?.replied),
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }) as typeof p);
  const { busy, error, run } = useSubmit();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(() => saveRequest({ data: { ...f, id: req?.id } }));
    if (ok) {
      await reload();
      onClose();
    }
  };
  const remove = async () => {
    if (!req || !window.confirm("이 요청 기록을 휴지통으로 옮길까요? 관리자가 되살릴 수 있습니다.")) return;
    const ok = await run(() => deleteRequest({ data: { id: req.id } }));
    if (ok) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal title={req ? "요청 수정" : "요청 접수"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <p className="notice" role="note">
          학생 이름, 학번, 장애유형처럼 학생을 알아볼 수 있는 정보는 적지 말아 주세요. 장소와 상황, 필요한 지원만 기록합니다.
        </p>
        <div className="form__row">
          <Field label="접수일">
            <input className="input" type="date" value={f.received_at} onChange={(e) => set("received_at")(e.target.value)} />
          </Field>
          <Field label="접수 경로">
            <select className="input" value={f.channel} onChange={(e) => set("channel")(e.target.value)}>
              {["방문", "전화", "메일", "카카오톡", "간담회", "기타"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="장소·건물">
          <input className="input" value={f.place} onChange={(e) => set("place")(e.target.value)} placeholder="예: 다솔관 3층 부출입구" />
        </Field>
        <Field label="요청 내용" required>
          <textarea className="input" rows={3} value={f.content} onChange={(e) => set("content")(e.target.value)} required />
        </Field>
        <div className="form__row">
          <Field label="긴급도">
            <select className="input" value={f.urgency} onChange={(e) => set("urgency")(e.target.value)}>
              <option>긴급</option>
              <option>보통</option>
              <option>낮음</option>
            </select>
          </Field>
          <Field label="대응 경로">
            <select className="input" value={f.route} onChange={(e) => set("route")(e.target.value)}>
              <option>센터 즉시 처리</option>
              <option>관계 부서 협의</option>
            </select>
          </Field>
        </div>
        <div className="form__row">
          <Field label="담당자">
            <input className="input" list="member-list" value={f.owner} onChange={(e) => set("owner")(e.target.value)} />
          </Field>
          <Field label="관계 부서">
            <input className="input" value={f.dept} onChange={(e) => set("dept")(e.target.value)} />
          </Field>
        </div>
        <Field label="처리 상태">
          <select className="input" value={f.status} onChange={(e) => set("status")(e.target.value)}>
            {REQUEST_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="조치 내용">
          <textarea className="input" rows={3} value={f.action} onChange={(e) => set("action")(e.target.value)} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={f.replied} onChange={(e) => setF((p) => ({ ...p, replied: e.target.checked }))} /> 학생에게 결과를 안내했음
        </label>
        {error ? <p className="form__error" role="alert">{error}</p> : null}
        <div className="form__actions">
          {req ? (
            <button type="button" className="btn-danger" onClick={remove}>
              삭제
            </button>
          ) : null}
          <button type="button" className="btn-ghost" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn-save" disabled={busy}>
            저장
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- 시설 조사 ---------- */

export function FacilityForm({ fac, onClose, reload }: { fac?: Facility; onClose: () => void; reload: Done }) {
  const [f, setF] = useState({
    building: fac?.building ?? "",
    surveyor: fac?.surveyor ?? "미배정",
    status: (fac?.status as (typeof FACILITY_STATUSES)[number]) ?? "미착수",
    improve: fac?.improve_count == null ? "" : String(fac.improve_count),
    external: fac?.external_count == null ? "" : String(fac.external_count),
    note: fac?.note ?? "",
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }) as typeof p);
  const { busy, error, run } = useSubmit();
  const num = (v: string) => (v === "" ? null : Math.max(0, Math.floor(Number(v)) || 0));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(() =>
      saveFacility({
        data: {
          id: fac?.id,
          building: f.building,
          surveyor: f.surveyor,
          status: f.status,
          improve_count: num(f.improve),
          external_count: num(f.external),
          note: f.note,
        },
      }),
    );
    if (ok) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal title={fac ? `${fac.building} 조사 현황` : "건물 추가"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="건물명" required>
          <input className="input" value={f.building} onChange={(e) => set("building")(e.target.value)} required />
        </Field>
        <div className="form__row">
          <Field label="조사자">
            <input className="input" list="member-list" value={f.surveyor} onChange={(e) => set("surveyor")(e.target.value)} />
          </Field>
          <Field label="진행 상태">
            <select className="input" value={f.status} onChange={(e) => set("status")(e.target.value)}>
              {FACILITY_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="form__row">
          <Field label="개선 필요 문항 수" hint="조사 시트 기준">
            <input className="input" type="number" min={0} inputMode="numeric" value={f.improve} onChange={(e) => set("improve")(e.target.value)} />
          </Field>
          <Field label="외부 협조 필요 문항 수">
            <input className="input" type="number" min={0} inputMode="numeric" value={f.external} onChange={(e) => set("external")(e.target.value)} />
          </Field>
        </div>
        <Field label="메모" hint="예: 주차구역 실측 필요(시설팀)">
          <textarea className="input" rows={3} value={f.note} onChange={(e) => set("note")(e.target.value)} />
        </Field>
        {error ? <p className="form__error" role="alert">{error}</p> : null}
        <div className="form__actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn-save" disabled={busy}>
            저장
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ---------- 자료 링크 ---------- */

export function LinkForm({ link, onClose, reload }: { link?: LinkItem; onClose: () => void; reload: Done }) {
  const [f, setF] = useState({
    category: link?.category ?? "참고 자료",
    title: link?.title ?? "",
    url: link?.url ?? "",
    note: link?.note ?? "",
  });
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }) as typeof p);
  const { busy, error, run } = useSubmit();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(() => saveLink({ data: { ...f, id: link?.id } }));
    if (ok) {
      await reload();
      onClose();
    }
  };
  const remove = async () => {
    if (!link || !window.confirm("이 링크를 휴지통으로 옮길까요? (드라이브 파일은 그대로 남습니다)")) return;
    const ok = await run(() => deleteLink({ data: { id: link.id } }));
    if (ok) {
      await reload();
      onClose();
    }
  };
  return (
    <Modal title={link ? "링크 수정" : "링크 추가"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="분류" required>
          <input className="input" list="link-cats" value={f.category} onChange={(e) => set("category")(e.target.value)} required />
          <datalist id="link-cats">
            {["과제·계획", "시설 조사", "배리어프리 지도", "폴더", "참고 자료", "회의·보고"].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="제목" required>
          <input className="input" value={f.title} onChange={(e) => set("title")(e.target.value)} required />
        </Field>
        <Field label="주소" required>
          <input className="input" type="url" value={f.url} onChange={(e) => set("url")(e.target.value)} required placeholder="https://" />
        </Field>
        <Field label="메모">
          <input className="input" value={f.note} onChange={(e) => set("note")(e.target.value)} />
        </Field>
        {error ? <p className="form__error" role="alert">{error}</p> : null}
        <div className="form__actions">
          {link ? (
            <button type="button" className="btn-danger" onClick={remove}>
              삭제
            </button>
          ) : null}
          <button type="button" className="btn-ghost" onClick={onClose}>
            취소
          </button>
          <button type="submit" className="btn-save" disabled={busy}>
            저장
          </button>
        </div>
      </form>
    </Modal>
  );
}

