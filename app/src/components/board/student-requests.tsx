import { useState } from "react";

import { setStudentRequestStatus } from "../../lib/api/student.functions";
import type { StudentRequest } from "./types";
import { Empty, errText } from "./ui";

/** 긴급도는 색만으로 알리지 않고 글자 라벨을 함께 붙인다. */
const URGENCY_META: Record<string, { label: string; tone: string }> = {
  상: { label: "[긴급-상]", tone: "high" },
  중: { label: "[보통-중]", tone: "mid" },
  하: { label: "[낮음-하]", tone: "low" },
};

export function StudentRequestPanel({
  items,
  reload,
  limit = 20,
}: {
  items: StudentRequest[];
  reload: () => Promise<void>;
  limit?: number;
}) {
  const [showDone, setShowDone] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [err, setErr] = useState("");

  const open = items.filter((r) => r.status !== "처리 완료");
  const done = items.filter((r) => r.status === "처리 완료");
  const shown = (showDone ? items : open).slice(0, limit);

  const toggle = async (r: StudentRequest) => {
    setBusyId(r.id);
    setErr("");
    try {
      await setStudentRequestStatus({
        data: { id: r.id, status: r.status === "처리 완료" ? "접수" : "처리 완료" },
      });
      await reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="panel panel--sreq" aria-labelledby="student-request-title">
      <div className="panel__head">
        <h2 className="panel__title" id="student-request-title">
          학생 요청 접수 <span className="sreq__count">{open.length}건 대기</span>
        </h2>
        <p className="muted small">
          학생용 화면에서 접수된 요청입니다. 급한 요청부터 위에 보이고, 긴급도는 내용을 보고 자동으로 나뉩니다.
        </p>
      </div>

      {err ? (
        <p className="form__error" role="alert">
          {err}
        </p>
      ) : null}

      {shown.length === 0 ? (
        <Empty>새로 접수된 학생 요청이 없습니다.</Empty>
      ) : (
        <ul className="sreq-list">
          {shown.map((r) => {
            const meta = URGENCY_META[r.urgency] ?? URGENCY_META["중"];
            const isDone = r.status === "처리 완료";
            return (
              <li key={r.id} className={`sreq sreq--${meta.tone}`}>
                <div className="sreq__top">
                  <span className={`sreq__urgency sreq__urgency--${meta.tone}`}>{meta.label}</span>
                  <span className="sreq__who">
                    {r.name} <span className="sreq__no">· {r.student_no}</span>
                  </span>
                  <span className="sreq__when">접수 {r.created_at}</span>
                </div>
                <p className="sreq__content pre">{r.content}</p>
                <div className="sreq__foot">
                  <span className={`pill ${isDone ? "pill--done" : "pill--idle"}`}>
                    <span aria-hidden="true">{isDone ? "✓" : "○"}</span> {r.status}
                  </span>
                  {r.handled_by ? <span className="muted small">{r.handled_by} 확인</span> : null}
                  <button
                    type="button"
                    className="btn-mini"
                    onClick={() => void toggle(r)}
                    disabled={busyId === r.id}
                    aria-label={`${r.name} 학생 요청을 ${isDone ? "접수 상태로 되돌리기" : "처리 완료로 표시"}`}
                  >
                    {busyId === r.id ? "저장 중…" : isDone ? "접수로 되돌리기" : "처리 완료로 표시"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {done.length > 0 ? (
        <button
          type="button"
          className="link-btn"
          aria-expanded={showDone}
          onClick={() => setShowDone((v) => !v)}
        >
          {showDone ? "처리 완료 숨기기" : `처리 완료 ${done.length}건 보기`}
        </button>
      ) : null}

      <p className="muted small sreq__privacy">
        학생 이름·학번이 담긴 화면입니다. 보드 밖으로 공유하지 마세요.
      </p>
    </section>
  );
}
