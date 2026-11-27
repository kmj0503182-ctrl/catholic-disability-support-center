import { DEMO_BLOCK_MESSAGE, IS_DEMO } from "../../lib/demo";
import { useEffect, useRef, type ReactNode } from "react";

const STATUS_META: Record<string, { icon: string; tone: string }> = {
  예정: { icon: "○", tone: "idle" },
  "진행 중": { icon: "▶", tone: "doing" },
  "외부 협조 대기": { icon: "⧗", tone: "wait" },
  "확인 요청": { icon: "✋", tone: "ask" },
  "보완 요청": { icon: "↺", tone: "redo" },
  보류: { icon: "‖", tone: "hold" },
  완료: { icon: "✓", tone: "done" },
  미착수: { icon: "○", tone: "idle" },
  "조사 중": { icon: "▶", tone: "doing" },
  "조사 완료": { icon: "✓", tone: "ask" },
  "검토 완료": { icon: "✓", tone: "done" },
  접수: { icon: "○", tone: "idle" },
  "처리 중": { icon: "▶", tone: "doing" },
  "관계 부서 협의 중": { icon: "⧗", tone: "wait" },
};

export function StatusPill({ status }: { status: string }) {
  const m = STATUS_META[status] ?? { icon: "•", tone: "idle" };
  return (
    <span className={`pill pill--${m.tone}`}>
      <span aria-hidden="true">{m.icon}</span> {status}
    </span>
  );
}

export function PriorityTag({ priority }: { priority: string }) {
  if (priority === "보통") return null;
  return (
    <span className={`prio prio--${priority === "높음" ? "high" : "low"}`}>
      {priority === "높음" ? "▲ 높음" : "▽ 낮음"}
    </span>
  );
}

export function todayKst(): string {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function diffDays(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export function DueTag({ due, today, done }: { due: string; today: string; done?: boolean }) {
  if (!due) return <span className="due due--none">마감 없음</span>;
  const n = diffDays(today, due);
  if (done) return <span className="due">마감 {due.slice(5).replace("-", ".")}</span>;
  let label = `D-${n}`;
  let tone = "";
  if (n === 0) {
    label = "오늘 마감";
    tone = "due--soon";
  } else if (n < 0) {
    label = `${-n}일 지남`;
    tone = "due--late";
  } else if (n <= 3) tone = "due--soon";
  return (
    <span className={`due ${tone}`}>
      {label} <span className="due__date">({due.slice(5).replace("-", ".")})</span>
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    ref.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="modal__head">
          <h2 className="modal__title">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  required,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label className="field">
      <span className="field__label">
        {label}
        {required ? <span className="field__req"> 필수</span> : null}
      </span>
      {children}
      {hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function errText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (msg.includes("UNAUTHORIZED")) return "로그인이 풀렸습니다. 다시 들어와 주세요.";
  if (msg.includes("WRONG_ADMIN_PASSWORD")) return "관리자 비밀번호가 맞지 않습니다.";
  if (msg.includes("ADMIN_PASSWORD_REQUIRED")) return "관리자 비밀번호(6자 이상)를 정해 주세요.";
  if (msg.includes("ADMIN_LOGIN_REQUIRED")) return "관리자는 [나가기] 후 관리자 비밀번호로 다시 들어와야 합니다.";
  if (msg.includes("NOT_ADMIN_MEMBER")) return "이 이름은 관리자 가능한 사람이 아닙니다.";
  if (msg.includes("NEED_ONE_ADMIN")) return "관리자 가능한 사람은 최소 한 명이어야 합니다.";
  if (msg.includes("ADMIN_ONLY")) return "확인 완료와 보완 요청은 관리자만 할 수 있습니다.";
  if (msg.includes("WRONG_PASSWORD")) return "팀 비밀번호가 맞지 않습니다.";
  if (msg.includes("LOCKED")) return "비밀번호를 여러 번 틀려 10분 동안 잠겼습니다.";
  if (msg.includes("ALREADY_CONFIGURED")) return "이미 비밀번호가 설정되어 있습니다.";
  if (msg.includes("DB_NOT_READY")) return "저장소가 아직 준비되지 않았습니다.";
  if (msg.includes("TOO_MANY")) return "같은 학번으로 짧은 시간에 여러 번 접수했습니다. 잠시 뒤 다시 시도해 주세요.";
  if (IS_DEMO) return DEMO_BLOCK_MESSAGE;
  return "저장하지 못했습니다. 입력 내용을 확인하고 다시 시도해 주세요.";
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
