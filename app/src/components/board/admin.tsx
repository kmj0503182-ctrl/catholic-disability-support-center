import { useEffect, useState, type FormEvent } from "react";

import {
  getAdminMembersFn,
  resetTeamPassword,
  setAdminMembersFn,
} from "../../lib/api/auth.functions";
import { emptyTrash, exportAll, purgeItem, restoreItem } from "../../lib/api/board.functions";
import type { TrashItem } from "./types";
import { Empty, Field, errText } from "./ui";
import { downloadXlsx, toRows } from "./xlsx";

const TABLE_LABEL: Record<TrashItem["tbl"], string> = {
  tasks: "과제",
  meetings: "회의록",
  requests: "요청",
  links: "자료 링크",
};

type Row = Record<string, string | number | null>;

export function AdminView({ trash, reload }: { trash: TrashItem[]; reload: () => Promise<void> }) {
  return (
    <div className="stack">
      <section className="panel admin-intro">
        <h2 className="panel__title">관리자 화면</h2>
        <p className="muted small">
          관리자 모드로 들어왔을 때만 보입니다. 확인 완료·보완 요청 처리, 휴지통 관리, 팀 비밀번호 재설정, 관리자 가능한 사람 지정, 전체 백업을 여기서 합니다.
        </p>
      </section>
      <div className="two-col">
        <BackupPanel />
        <TrashPanel trash={trash} reload={reload} />
      </div>
      <div className="two-col">
        <TeamPasswordPanel />
        <AdminMembersPanel />
      </div>
    </div>
  );
}

function BackupPanel() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const run = async () => {
    setBusy(true);
    setMsg("");
    try {
      const d = await exportAll();
      const day = d.exportedAt.slice(0, 10).replace(/-/g, "");
      const del = (r: Row) => ({ ...r, deleted: r.deleted_at ? `삭제됨 ${r.deleted_at}` : "" });
      downloadXlsx(`센터업무보드_백업_${day}.xlsx`, [
        {
          name: "과제",
          rows: toRows((d.tasks as Row[]).map(del), [
            ["id", "번호"], ["code", "과제 번호"], ["kind", "구분"], ["title", "과제명"], ["status", "상태"],
            ["priority", "우선순위"], ["assigner", "지시자"], ["owner", "담당자"], ["dept", "협조 부서"],
            ["start_date", "시작일"], ["due_date", "마감일"], ["next_step", "다음 할 일"], ["result_link", "결과물 링크"],
            ["report_note", "보고 메모"], ["requested_at", "확인 요청일"], ["review_comment", "확인 의견"],
            ["reviewed_by", "확인자"], ["note", "메모"], ["created_at", "등록일"], ["updated_at", "수정일"],
            ["updated_by", "수정자"], ["deleted", "휴지통"],
          ]),
        },
        {
          name: "회의록",
          rows: toRows((d.meetings as Row[]).map(del), [
            ["date", "날짜"], ["attendees", "참석자"], ["agenda", "안건"], ["decisions", "결정사항"],
            ["created_by", "작성자"], ["deleted", "휴지통"],
          ]),
        },
        {
          name: "요청함",
          rows: toRows((d.requests as Row[]).map(del), [
            ["received_at", "접수일"], ["channel", "접수 경로"], ["place", "장소"], ["content", "요청 내용"],
            ["urgency", "긴급도"], ["route", "대응 경로"], ["dept", "관계 부서"], ["owner", "담당자"],
            ["status", "상태"], ["action", "조치 내용"], ["replied", "학생 안내(1=완료)"], ["updated_at", "수정일"],
            ["deleted", "휴지통"],
          ]),
        },
        {
          name: "시설 조사",
          rows: toRows(d.facilities as Row[], [
            ["building", "건물"], ["surveyor", "조사자"], ["status", "상태"], ["improve_count", "개선 필요"],
            ["external_count", "외부 협조 필요"], ["note", "메모"], ["updated_at", "수정일"], ["updated_by", "수정자"],
          ]),
        },
        {
          name: "자료실",
          rows: toRows((d.links as Row[]).map(del), [
            ["category", "분류"], ["title", "제목"], ["url", "주소"], ["note", "메모"], ["deleted", "휴지통"],
          ]),
        },
        {
          name: "활동 기록",
          rows: toRows(d.activity as Row[], [
            ["at", "일시"], ["member", "누가"], ["task_id", "과제 번호"], ["action", "무엇을"], ["detail", "내용"],
          ]),
        },
      ]);
      setMsg("엑셀 파일을 내려받았습니다. 드라이브 백업 폴더에 올려 두세요.");
    } catch (e) {
      setMsg(errText(e).replace("저장하지 못했습니다", "백업 파일을 만들지 못했습니다"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel">
      <h2 className="panel__title">⤓ 전체 데이터 백업</h2>
      <p className="muted small">과제, 회의록, 요청함, 시설 조사, 자료실, 활동 기록을 시트별로 나눈 엑셀 파일 하나로 내려받습니다. 한 달에 한 번 정도 받아 두면 안전합니다.</p>
      <button type="button" className="btn-backup" onClick={run} disabled={busy}>
        {busy ? "만드는 중…" : "엑셀로 내려받기"}
      </button>
      {msg ? <p className="small" role="status">{msg}</p> : null}
    </section>
  );
}

function TrashPanel({ trash, reload }: { trash: TrashItem[]; reload: () => Promise<void> }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
      await reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel">
      <h2 className="panel__title">🗑 휴지통 · {trash.length}건</h2>
      <p className="muted small">팀원이 지운 항목은 여기로 모입니다. 되살리거나 완전히 지울 수 있습니다.</p>
      {trash.length === 0 ? (
        <Empty>휴지통이 비어 있습니다.</Empty>
      ) : (
        <>
          <ul className="trash-list">
            {trash.map((t) => (
              <li key={`${t.tbl}-${t.id}`} className="trash">
                <div className="trash__main">
                  <span className="code code--soft">{TABLE_LABEL[t.tbl]}</span> {t.label}
                  <span className="muted small"> · {t.deleted_by} · {t.deleted_at}</span>
                </div>
                <div className="trash__btns">
                  <button type="button" className="btn-restore" disabled={busy} onClick={() => act(() => restoreItem({ data: { table: t.tbl, id: t.id } }))}>
                    되살리기
                  </button>
                  <button
                    type="button"
                    className="btn-purge"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm(`"${t.label}"을(를) 완전히 지울까요? 되돌릴 수 없습니다.`))
                        void act(() => purgeItem({ data: { table: t.tbl, id: t.id } }));
                    }}
                  >
                    완전 삭제
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="btn-purge btn-purge--all"
            disabled={busy}
            onClick={() => {
              if (window.confirm(`휴지통의 ${trash.length}건을 모두 완전히 지울까요? 되돌릴 수 없습니다. 먼저 엑셀 백업을 받아 두는 것을 권합니다.`))
                void act(() => emptyTrash());
            }}
          >
            휴지통 비우기
          </button>
        </>
      )}
      {err ? <p className="form__error" role="alert">{err}</p> : null}
    </section>
  );
}

function TeamPasswordPanel() {
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg("");
    if (next !== again) {
      setErr("새 비밀번호가 서로 다릅니다.");
      return;
    }
    if (!window.confirm("팀 비밀번호를 바꾸면 다른 팀원은 모두 로그아웃됩니다. 바꿀까요?")) return;
    setBusy(true);
    setErr("");
    try {
      await resetTeamPassword({ data: { next } });
      setNext("");
      setAgain("");
      setMsg("바꿨습니다. 새 비밀번호를 팀원에게 따로 알려 주세요.");
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel">
      <h2 className="panel__title">팀 비밀번호 다시 정하기</h2>
      <p className="muted small">팀원이 비밀번호를 잊었거나 인턴이 바뀔 때 씁니다. 현재 비밀번호는 몰라도 됩니다.</p>
      <form className="form" onSubmit={submit}>
        <Field label="새 팀 비밀번호" hint="4자 이상" required>
          <input className="input" type="password" value={next} onChange={(e) => setNext(e.target.value)} minLength={4} required autoComplete="new-password" />
        </Field>
        <Field label="한 번 더" required>
          <input className="input" type="password" value={again} onChange={(e) => setAgain(e.target.value)} minLength={4} required autoComplete="new-password" />
        </Field>
        {err ? <p className="form__error" role="alert">{err}</p> : null}
        {msg ? <p className="small" role="status">{msg}</p> : null}
        <div className="form__actions">
          <button type="submit" className="btn-save" disabled={busy}>
            팀 비밀번호 바꾸기
          </button>
        </div>
      </form>
    </section>
  );
}

function AdminMembersPanel() {
  const [members, setMembers] = useState<string[] | null>(null);
  const [all, setAll] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void (async () => {
      try {
        const r = await getAdminMembersFn();
        setMembers(r.members);
        setAll(r.all);
      } catch (e) {
        setErr(errText(e));
      }
    })();
  }, []);
  const toggle = (m: string) =>
    setMembers((cur) => (cur ? (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]) : cur));
  const save = async () => {
    if (!members) return;
    if (members.length === 0) {
      setErr("최소 한 명은 관리자여야 합니다.");
      return;
    }
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      await setAdminMembersFn({ data: { members } });
      setMsg("저장했습니다.");
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel">
      <h2 className="panel__title">관리자 가능한 사람</h2>
      <p className="muted small">
        체크된 사람만 들어올 때 ‘관리자 계정으로 실행하시겠습니까?’ 팝업이 뜨고, 예를 누르면 관리자가 됩니다. 담당자가 바뀌거나 민주가 빠지면 체크를 해제하세요.
      </p>
      {members === null ? (
        <p className="muted small">불러오는 중…</p>
      ) : (
        <div className="form">
          {all.map((m) => (
            <label key={m} className="check-row" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <input type="checkbox" checked={members.includes(m)} onChange={() => toggle(m)} />
              {m}
            </label>
          ))}
          {err ? <p className="form__error" role="alert">{err}</p> : null}
          {msg ? <p className="small" role="status">{msg}</p> : null}
          <div className="form__actions">
            <button type="button" className="btn-save" onClick={save} disabled={busy}>
              저장
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
