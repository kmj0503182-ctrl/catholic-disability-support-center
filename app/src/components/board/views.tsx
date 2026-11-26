import { useMemo, useState } from "react";

import { MEMBERS, TASK_STATUSES } from "../../lib/constants";
import type { Activity, BoardData, Facility, LinkItem, Meeting, ModalState, Req, TabKey, Task } from "./types";
import { StudentRequestPanel } from "./student-requests";
import { DueTag, Empty, PriorityTag, StatusPill, addDays, copyText, diffDays } from "./ui";

const OPEN = (t: Task) => t.status !== "완료" && t.status !== "보류";
const isMine = (t: Task, me: string) => t.owner.includes(me) || t.owner.includes("공동");
const BLOCKED = ["외부 협조 대기", "보완 요청", "보류"];

function isStale(t: Task, now: string): boolean {
  if (!OPEN(t) || t.status === "예정") return false;
  const day = t.updated_at.slice(0, 10);
  if (!day) return false;
  return diffDays(day, now.slice(0, 10)) >= 3;
}

type Open = (m: ModalState) => void;

/* ---------- 과제 카드 ---------- */

export function TaskCard({ t, today, onOpen }: { t: Task; today: string; onOpen: Open }) {
  return (
    <button type="button" className={`card card--${t.priority === "높음" ? "hot" : "base"}`} onClick={() => onOpen({ kind: "task", id: t.id })}>
      <span className="card__top">
        {t.code ? <span className="code">{t.code}</span> : null}
        <StatusPill status={t.status} />
        <PriorityTag priority={t.priority} />
      </span>
      <span className="card__title">{t.title}</span>
      {t.next_step && t.status !== "완료" ? <span className="card__next">다음: {t.next_step}</span> : null}
      <span className="card__meta">
        <span className="who">👤 {t.owner || "미배정"}</span>
        <DueTag due={t.due_date} today={today} done={t.status === "완료"} />
        {t.result_link ? <span className="has-link">📎 결과물</span> : null}
      </span>
    </button>
  );
}

/* ---------- 홈 ---------- */

export function HomeView({
  data,
  today,
  onOpen,
  go,
  reload,
}: {
  data: BoardData;
  today: string;
  onOpen: Open;
  go: (t: TabKey) => void;
  reload: () => Promise<void>;
}) {
  const { tasks, me } = data;
  const count = (s: string) => tasks.filter((t) => t.status === s).length;
  const weekEnd = addDays(today, 7);
  const dueSoon = tasks
    .filter((t) => OPEN(t) && t.due_date && t.due_date <= weekEnd)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const stale = tasks.filter((t) => isStale(t, data.now));
  const mine = tasks.filter((t) => OPEN(t) && isMine(t, me));
  const lastMeeting = data.meetings[0];
  const myRedo = tasks.filter((t) => t.status === "보완 요청" && isMine(t, me));

  return (
    <div className="stack">
      <StudentRequestPanel items={data.studentRequests ?? []} reload={reload} limit={20} />

      <section className="stats" aria-label="과제 현황">
        <button type="button" className="stat stat--doing" onClick={() => go("tasks")}>
          <span className="stat__n">{count("진행 중")}</span>
          <span className="stat__l">▶ 진행 중</span>
        </button>
        <button type="button" className="stat stat--ask" onClick={() => go("review")}>
          <span className="stat__n">{count("확인 요청")}</span>
          <span className="stat__l">✋ 확인 요청</span>
        </button>
        <button type="button" className="stat stat--wait" onClick={() => go("review")}>
          <span className="stat__n">{count("외부 협조 대기")}</span>
          <span className="stat__l">⧗ 외부 협조 대기</span>
        </button>
        <button type="button" className="stat stat--done" onClick={() => go("tasks")}>
          <span className="stat__n">{count("완료")}</span>
          <span className="stat__l">✓ 완료</span>
        </button>
      </section>

      {myRedo.length > 0 ? (
        <section className="panel panel--alert">
          <h2 className="panel__title">↺ 나에게 온 보완 요청 {myRedo.length}건</h2>
          <div className="card-list">
            {myRedo.map((t) => (
              <TaskCard key={t.id} t={t} today={today} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="two-col">
        <section className="panel">
          <h2 className="panel__title">이번 주 마감 · {dueSoon.length}건</h2>
          {dueSoon.length === 0 ? (
            <Empty>7일 안에 마감되는 과제가 없습니다.</Empty>
          ) : (
            <div className="card-list">
              {dueSoon.map((t) => (
                <TaskCard key={t.id} t={t} today={today} onOpen={onOpen} />
              ))}
            </div>
          )}
        </section>
        <section className="panel">
          <h2 className="panel__title">{me} 님의 진행 과제 · {mine.length}건</h2>
          {mine.length === 0 ? (
            <Empty>맡은 진행 과제가 없습니다. 과제 탭에서 담당을 지정해 보세요.</Empty>
          ) : (
            <div className="card-list">
              {mine.map((t) => (
                <TaskCard key={t.id} t={t} today={today} onOpen={onOpen} />
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="two-col">
        <section className="panel">
          <h2 className="panel__title">⚠ 멈춘 과제 · 3일 넘게 변화 없음</h2>
          {stale.length === 0 ? (
            <Empty>멈춘 과제가 없습니다.</Empty>
          ) : (
            <ul className="plain-list">
              {stale.map((t) => (
                <li key={t.id}>
                  <button type="button" className="row-btn" onClick={() => onOpen({ kind: "task", id: t.id })}>
                    <span>{t.title}</span>
                    <span className="muted">
                      {t.owner} · 마지막 {t.updated_at.slice(5, 10).replace("-", ".")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel">
          <h2 className="panel__title">최근 회의 결정사항</h2>
          {!lastMeeting ? (
            <Empty>아직 회의록이 없습니다.</Empty>
          ) : (
            <>
              <p className="muted">{lastMeeting.date} 회의</p>
              <ul className="decision-list">
                {lastMeeting.decisions
                  .split("\n")
                  .map((l) => l.trim())
                  .filter(Boolean)
                  .slice(0, 5)
                  .map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
              </ul>
              <button type="button" className="link-btn" onClick={() => go("meetings")}>
                회의록 전체 보기 →
              </button>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------- 과제 보드 ---------- */

export function TasksView({ data, today, onOpen }: { data: BoardData; today: string; onOpen: Open }) {
  const [kind, setKind] = useState("전체");
  const [who, setWho] = useState("전체");
  const [q, setQ] = useState("");
  const [showDone, setShowDone] = useState(false);

  const list = useMemo(
    () =>
      data.tasks.filter(
        (t) =>
          (kind === "전체" || t.kind === kind) &&
          (who === "전체" || t.owner.includes(who)) &&
          (q === "" || `${t.title} ${t.code} ${t.dept} ${t.next_step}`.includes(q)),
      ),
    [data.tasks, kind, who, q],
  );
  const cols = TASK_STATUSES.filter((s) => showDone || s !== "완료");

  return (
    <div className="stack">
      <div className="filters" role="group" aria-label="과제 거르기">
        <div className="seg" role="radiogroup" aria-label="구분">
          {["전체", "단기", "중장기", "수시"].map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? "seg__on" : ""} onClick={() => setKind(k)}>
              {k}
            </button>
          ))}
        </div>
        <select className="input input--sm" value={who} onChange={(e) => setWho(e.target.value)} aria-label="담당자">
          <option value="전체">담당자 전체</option>
          {[...MEMBERS, "미배정"].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <input className="input input--sm" placeholder="검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="과제 검색" />
        <label className="check">
          <input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> 완료 열 보기
        </label>
      </div>
      <div className="kanban">
        {cols.map((s) => {
          const items = list
            .filter((t) => t.status === s)
            .sort((a, b) => (a.due_date || "9999").localeCompare(b.due_date || "9999"));
          return (
            <section key={s} className="kanban__col" aria-label={`${s} ${items.length}건`}>
              <h2 className="kanban__head">
                <StatusPill status={s} /> <span className="kanban__n">{items.length}</span>
              </h2>
              <div className="card-list">
                {items.length === 0 ? <p className="muted small">없음</p> : null}
                {items.map((t) => (
                  <TaskCard key={t.id} t={t} today={today} onOpen={onOpen} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- 확인함 ---------- */

export function ReviewView({ data, today, onOpen }: { data: BoardData; today: string; onOpen: Open }) {
  const asks = data.tasks
    .filter((t) => t.status === "확인 요청")
    .sort((a, b) => a.requested_at.localeCompare(b.requested_at));
  const redo = data.tasks.filter((t) => t.status === "보완 요청");
  const waiting = data.tasks.filter((t) => t.status === "외부 협조 대기");
  const byDept = new Map<string, Task[]>();
  for (const t of waiting) {
    const keys = (t.dept || "부서 미지정").split(",").map((x) => x.trim()).filter(Boolean);
    for (const k of keys) byDept.set(k, [...(byDept.get(k) ?? []), t]);
  }
  const openReqs = data.requests.filter((r) => r.route === "관계 부서 협의" && r.status !== "완료");
  for (const r of openReqs) {
    const k = r.dept || "부서 미지정";
    if (!byDept.has(k)) byDept.set(k, []);
  }

  return (
    <div className="stack">
      <section className="panel">
        <h2 className="panel__title">✋ 확인을 기다리는 보고 · {asks.length}건</h2>
        <p className="muted small">
          {data.isAdmin
            ? "카드를 열어 결과물을 보고 [확인 완료] 또는 [보완 요청]을 눌러 주세요."
            : "확인 완료와 보완 요청은 관리자(이서영 선생님)가 처리합니다."}
        </p>
        {asks.length === 0 ? (
          <Empty>확인할 보고가 없습니다.</Empty>
        ) : (
          <ul className="review-list">
            {asks.map((t) => (
              <li key={t.id} className="review">
                <div className="review__main">
                  <span className="review__title">{t.title}</span>
                  <span className="review__note">“{t.report_note || "메모 없음"}”</span>
                  <span className="muted small">
                    {t.owner} · {t.requested_at} 요청
                  </span>
                </div>
                <div className="review__side">
                  {t.result_link ? (
                    <a className="ext-link" href={t.result_link} target="_blank" rel="noreferrer">
                      결과물 ↗
                    </a>
                  ) : (
                    <span className="muted small">링크 없음</span>
                  )}
                  <button type="button" className="btn-open" onClick={() => onOpen({ kind: "task", id: t.id })}>
                    열어서 확인
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">⧗ 외부 협조 대기 · 부서별</h2>
        <p className="muted small">같은 부서에 보낼 요청을 한 번에 모아 공문이나 메일로 전달할 때 쓰세요.</p>
        {byDept.size === 0 ? (
          <Empty>외부 협조를 기다리는 과제가 없습니다.</Empty>
        ) : (
          <div className="dept-grid">
            {[...byDept.entries()].map(([dept, items]) => {
              const reqs = openReqs.filter((r) => (r.dept || "부서 미지정") === dept);
              return (
                <div key={dept} className="dept">
                  <h3 className="dept__name">
                    {dept} <span className="kanban__n">{items.length + reqs.length}</span>
                  </h3>
                  <ul className="plain-list">
                    {items.map((t) => (
                      <li key={`t${t.id}`}>
                        <button type="button" className="row-btn" onClick={() => onOpen({ kind: "task", id: t.id })}>
                          <span>{t.title}</span>
                          <DueTag due={t.due_date} today={today} />
                        </button>
                      </li>
                    ))}
                    {reqs.map((r) => (
                      <li key={`r${r.id}`}>
                        <button type="button" className="row-btn" onClick={() => onOpen({ kind: "request", req: r })}>
                          <span>요청: {r.place || r.content.slice(0, 30)}</span>
                          <span className="muted small">{r.status}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="panel">
        <h2 className="panel__title">↺ 보완 중인 과제 · {redo.length}건</h2>
        {redo.length === 0 ? (
          <Empty>보완 요청한 과제가 없습니다.</Empty>
        ) : (
          <div className="card-list">
            {redo.map((t) => (
              <TaskCard key={t.id} t={t} today={today} onOpen={onOpen} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------- 회의록 ---------- */

export function MeetingsView({ meetings, onOpen }: { meetings: Meeting[]; onOpen: Open }) {
  if (meetings.length === 0)
    return <Empty>아직 회의록이 없습니다. 오른쪽 위 [회의록 작성]으로 시작하세요.</Empty>;
  return (
    <div className="stack">
      {meetings.map((m) => (
        <article key={m.id} className="panel meeting">
          <header className="meeting__head">
            <h2 className="panel__title">{m.date} 회의</h2>
            <span className="muted small">참석: {m.attendees || "기록 없음"}</span>
            <button type="button" className="btn-ghost btn-ghost--sm" onClick={() => onOpen({ kind: "meeting", meeting: m })}>
              ✎ 수정
            </button>
          </header>
          {m.agenda ? (
            <>
              <h3 className="sub-title">안건</h3>
              <p className="pre">{m.agenda}</p>
            </>
          ) : null}
          <h3 className="sub-title">결정사항</h3>
          {m.decisions.trim() === "" ? (
            <p className="muted">기록 없음</p>
          ) : (
            <ul className="decision-list">
              {m.decisions
                .split("\n")
                .map((l) => l.trim())
                .filter(Boolean)
                .map((l, i) => (
                  <li key={i} className="decision">
                    <span>{l}</span>
                    <button
                      type="button"
                      className="btn-to-task"
                      onClick={() =>
                        onOpen({
                          kind: "task-form",
                          task: { title: l.replace(/^[-•\d.)\s]+/, "").slice(0, 200), note: `${m.date} 회의 결정사항`, kind: "수시" },
                        })
                      }
                    >
                      + 과제로
                    </button>
                  </li>
                ))}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}

/* ---------- 요청함 ---------- */

export function RequestsView({ requests, onOpen }: { requests: Req[]; onOpen: Open }) {
  const [filter, setFilter] = useState("진행");
  const list = requests.filter((r) => (filter === "진행" ? r.status !== "완료" : filter === "완료" ? r.status === "완료" : true));
  return (
    <div className="stack">
      <div className="filters">
        <div className="seg" role="radiogroup" aria-label="요청 거르기">
          {["진행", "완료", "전체"].map((k) => (
            <button key={k} type="button" role="radio" aria-checked={filter === k} className={filter === k ? "seg__on" : ""} onClick={() => setFilter(k)}>
              {k === "진행" ? "처리 전·중" : k}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 ? (
        <Empty>해당하는 요청이 없습니다.</Empty>
      ) : (
        <ul className="req-list">
          {list.map((r) => (
            <li key={r.id}>
              <button type="button" className={`req req--${r.urgency === "긴급" ? "urgent" : "base"}`} onClick={() => onOpen({ kind: "request", req: r })}>
                <span className="req__top">
                  <StatusPill status={r.status} />
                  {r.urgency === "긴급" ? <span className="prio prio--high">! 긴급</span> : null}
                  <span className="muted small">
                    {r.received_at} · {r.channel}
                  </span>
                </span>
                <span className="req__place">{r.place || "장소 미기재"}</span>
                <span className="req__content">{r.content}</span>
                <span className="muted small">
                  {r.route} · 담당 {r.owner} {r.replied ? "· 학생 안내 완료" : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- 시설 조사 ---------- */

export function FacilitiesView({ facilities, links, onOpen }: { facilities: Facility[]; links: LinkItem[]; onOpen: Open }) {
  const done = facilities.filter((f) => f.status === "조사 완료" || f.status === "검토 완료").length;
  const doing = facilities.filter((f) => f.status === "조사 중").length;
  const todo = facilities.filter((f) => f.status === "미착수").length;
  const ext = facilities.reduce((s, f) => s + (f.external_count ?? 0), 0);
  const imp = facilities.reduce((s, f) => s + (f.improve_count ?? 0), 0);
  const unassigned = facilities.filter((f) => f.surveyor === "미배정" || !f.surveyor).length;
  const appLink = links.find((l) => l.title.includes("시설 조사 웹앱"));
  const sheetLink = links.find((l) => l.title.includes("조사지침서"));
  const pct = facilities.length ? Math.round((done / facilities.length) * 100) : 0;

  return (
    <div className="stack">
      <section className="panel">
        <div className="fac-summary">
          <div>
            <h2 className="panel__title">건물 {facilities.length}곳 조사 진행률 {pct}%</h2>
            <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="조사 완료 비율">
              <span className="bar__fill" style={{ width: `${pct}%` }} />
            </div>
            <p className="muted small">
              완료 {done} · 조사 중 {doing} · 미착수 {todo} · 조사자 미배정 {unassigned}
            </p>
          </div>
          <div className="fac-nums">
            <span>
              개선 필요 <strong>{imp}</strong>
            </span>
            <span>
              외부 협조 필요 <strong>{ext}</strong>
            </span>
          </div>
        </div>
        <div className="action-row">
          {appLink ? (
            <a className="btn-outlink" href={appLink.url} target="_blank" rel="noreferrer">
              시설 조사 앱 열기 ↗
            </a>
          ) : null}
          {sheetLink ? (
            <a className="btn-outlink" href={sheetLink.url} target="_blank" rel="noreferrer">
              조사 시트 열기 ↗
            </a>
          ) : null}
        </div>
        <p className="muted small">조사 내용 자체는 기존 조사 앱과 시트에 그대로 기록하고, 여기에는 건물별 진행 상황과 개수만 적습니다.</p>
      </section>
      <div className="fac-grid">
        {facilities.map((f) => (
          <button key={f.id} type="button" className="fac" onClick={() => onOpen({ kind: "facility", fac: f })}>
            <span className="fac__name">{f.building}</span>
            <StatusPill status={f.status} />
            <span className="small">👤 {f.surveyor}</span>
            <span className="small">
              개선 {f.improve_count ?? "-"} · 외부 협조 {f.external_count ?? "-"}
            </span>
            {f.note ? <span className="fac__note">{f.note}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- 주간 보고 ---------- */

export function WeeklyView({ data, today }: { data: BoardData; today: string }) {
  const from = addDays(today, -6);
  const [copied, setCopied] = useState(false);
  const inWeek = (a: Activity) => a.at.slice(0, 10) >= from;
  const doneIds = new Set(data.activity.filter((a) => inWeek(a) && a.action === "완료" && a.task_id != null).map((a) => a.task_id));
  const doneTasks = data.tasks.filter((t) => doneIds.has(t.id) && t.status === "완료");
  const doing = data.tasks.filter((t) => t.status === "진행 중" || t.status === "확인 요청");
  const blocked = data.tasks.filter((t) => BLOCKED.includes(t.status));
  const nextEnd = addDays(today, 7);
  const upcoming = data.tasks
    .filter((t) => OPEN(t) && t.due_date && t.due_date <= nextEnd)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const newReqs = data.requests.filter((r) => r.created_at.slice(0, 10) >= from);
  const facDone = data.activity.filter((a) => inWeek(a) && a.action.startsWith("시설 조사") && (a.action.includes("완료")));

  const line = (t: Task) => `- ${t.code ? `[${t.code}] ` : ""}${t.title} (${t.owner})`;
  const text = [
    `[장애학생지원센터 주간 업무 보고] ${from} ~ ${today}`,
    "",
    `1. 완료 (${doneTasks.length}건)`,
    ...(doneTasks.length ? doneTasks.map(line) : ["- 없음"]),
    "",
    `2. 진행 중 (${doing.length}건)`,
    ...(doing.length ? doing.map((t) => `${line(t)}${t.next_step ? ` / 다음: ${t.next_step}` : ""}`) : ["- 없음"]),
    "",
    `3. 막힌 일 (${blocked.length}건)`,
    ...(blocked.length ? blocked.map((t) => `${line(t)} / ${t.status}${t.dept ? ` (${t.dept})` : ""}`) : ["- 없음"]),
    "",
    `4. 다음 주 마감 (${upcoming.length}건)`,
    ...(upcoming.length ? upcoming.map((t) => `${line(t)} / ${t.due_date}`) : ["- 없음"]),
    "",
    `5. 학생 요청 접수 ${newReqs.length}건, 시설 조사 완료 처리 ${facDone.length}건`,
  ].join("\n");

  const copy = async () => {
    const ok = await copyText(text);
    setCopied(ok);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const Block = ({ title, items, extra }: { title: string; items: Task[]; extra?: (t: Task) => string }) => (
    <section className="panel">
      <h2 className="panel__title">
        {title} · {items.length}건
      </h2>
      {items.length === 0 ? (
        <Empty>없음</Empty>
      ) : (
        <ul className="plain-list">
          {items.map((t) => (
            <li key={t.id} className="week-item">
              <span>
                {t.code ? <span className="code">{t.code}</span> : null} {t.title}
              </span>
              <span className="muted small">
                {t.owner}
                {extra ? ` · ${extra(t)}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="stack">
      <section className="panel weekly-head">
        <div>
          <h2 className="panel__title">
            주간 보고 {from} ~ {today}
          </h2>
          <p className="muted small">과제 상태와 활동 기록으로 자동 정리됩니다. 회의 때 이 화면을 띄우고 진행하세요.</p>
        </div>
        <button type="button" className="btn-copy" onClick={copy}>
          {copied ? "복사됨 ✓" : "보고 내용 텍스트 복사"}
        </button>
      </section>
      <div className="two-col">
        <Block title="✓ 이번 주 완료" items={doneTasks} />
        <Block title="▶ 진행 중" items={doing} extra={(t) => (t.status === "확인 요청" ? "확인 대기" : t.next_step.slice(0, 40))} />
        <Block title="⚠ 막힌 일" items={blocked} extra={(t) => `${t.status}${t.dept ? ` · ${t.dept}` : ""}`} />
        <Block title="⏰ 다음 주 마감" items={upcoming} extra={(t) => t.due_date} />
      </div>
      <details className="panel">
        <summary className="sub-title">복사될 텍스트 미리 보기</summary>
        <pre className="preview">{text}</pre>
      </details>
    </div>
  );
}

/* ---------- 자료실 ---------- */

export function LinksView({ links, onOpen }: { links: LinkItem[]; onOpen: Open }) {
  const groups = new Map<string, LinkItem[]>();
  for (const l of links) groups.set(l.category, [...(groups.get(l.category) ?? []), l]);
  return (
    <div className="stack">
      {[...groups.entries()].map(([cat, items]) => (
        <section key={cat} className="panel">
          <h2 className="panel__title">{cat}</h2>
          <ul className="link-list">
            {items.map((l) => (
              <li key={l.id}>
                <a href={l.url} target="_blank" rel="noreferrer" className="ext-link">
                  {l.title} ↗
                </a>
                {l.note ? <span className="muted small"> · {l.note}</span> : null}
                <button type="button" className="icon-btn" aria-label={`${l.title} 수정`} onClick={() => onOpen({ kind: "link", link: l })}>
                  ✎
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="panel">
        <h2 className="panel__title">드라이브 정리 규칙</h2>
        <ul className="plain-list rules">
          <li>폴더는 과제 번호(S1~S5, L1~L9) 기준으로 맞추면 과제 카드와 바로 연결됩니다.</li>
          <li>파일 이름 예: [S3]_시설조사_안드레아관_20261125_김민주</li>
          <li>작업한 문서는 과제 카드의 결과물 링크에 꼭 붙여 주세요.</li>
        </ul>
      </section>
    </div>
  );
}
