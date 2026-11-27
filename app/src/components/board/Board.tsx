import { useCallback, useEffect, useState, type FormEvent } from "react";

import {
  elevateToAdmin,
  getAuthState,
  login,
  logout,
  precheckLogin,
  setupPassword,
  switchMember,
} from "../../lib/api/auth.functions";
import { getBoard } from "../../lib/api/board.functions";
import { MEMBERS, type Member } from "../../lib/constants";
import { AdminView } from "./admin";
import {
  FacilityForm,
  LinkForm,
  MeetingForm,
  MemberDatalist,
  RequestForm,
  TaskDetail,
  TaskForm,
} from "./forms";
import type { BoardData, ModalState, TabKey } from "./types";
import { Field, errText, todayKst } from "./ui";
import {
  FacilitiesView,
  HomeView,
  LinksView,
  MeetingsView,
  RequestsView,
  ReviewView,
  TasksView,
  WeeklyView,
} from "./views";

type Auth = {
  dbReady: boolean;
  configured: boolean;
  adminConfigured: boolean;
  member: string | null;
  isAdmin: boolean;
};

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "home", label: "홈", icon: "⌂" },
  { key: "tasks", label: "과제", icon: "▦" },
  { key: "review", label: "확인함", icon: "✋" },
  { key: "meetings", label: "회의록", icon: "✎" },
  { key: "requests", label: "요청함", icon: "✉" },
  { key: "facilities", label: "시설 조사", icon: "⌖" },
  { key: "weekly", label: "주간 보고", icon: "☰" },
  { key: "links", label: "자료실", icon: "⧉" },
];

export function BoardApp() {
  const [auth, setAuth] = useState<Auth | null>(null);
  const [loadErr, setLoadErr] = useState("");

  const refreshAuth = useCallback(async () => {
    try {
      setAuth(await getAuthState());
      setLoadErr("");
    } catch {
      setLoadErr("연결하지 못했습니다. 잠시 뒤 새로고침해 주세요.");
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  if (loadErr) return <CenterMsg>{loadErr}</CenterMsg>;
  if (!auth) return <CenterMsg>불러오는 중…</CenterMsg>;
  if (!auth.dbReady) return <CenterMsg>저장소를 준비하고 있습니다. 잠시 뒤 새로고침해 주세요.</CenterMsg>;
  if (!auth.member)
    return <Gate configured={auth.configured} onDone={refreshAuth} />;
  return <Workspace onSignedOut={refreshAuth} />;
}

function CenterMsg({ children }: { children: React.ReactNode }) {
  return (
    <main className="center-msg">
      <p>{children}</p>
    </main>
  );
}

/* ---------- 입장 화면 ---------- */

function Gate({
  configured,
  onDone,
}: {
  configured: boolean;
  onDone: () => Promise<void>;
}) {
  const [member, setMember] = useState<Member | "">("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!member) {
      setErr("이름을 골라 주세요.");
      return;
    }
    if (!configured && pw !== pw2) {
      setErr("팀 비밀번호가 서로 다릅니다.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      if (configured) {
        const chk = await precheckLogin({ data: { member, password: pw } });
        const asAdmin = chk.adminEligible
          ? window.confirm("관리자 계정으로 실행하시겠습니까?")
          : false;
        await login({ data: { member, password: pw, asAdmin } });
      } else {
        await setupPassword({ data: { member, password: pw } });
      }
      await onDone();
    } catch (e2) {
      setErr(errText(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="gate">
      <div className="gate__card">
        <p className="gate__org">가톨릭대학교 장애학생지원센터</p>
        <h1 className="gate__title">센터 업무 보드</h1>
        <p className="gate__lead">
          {configured
            ? "이름을 고르고 팀 비밀번호를 입력하세요."
            : "처음 사용하는 보드입니다. 팀이 함께 쓸 비밀번호를 정해 주세요."}
        </p>
        <form className="form" onSubmit={submit}>
          <fieldset className="field">
            <legend className="field__label">누구인가요?</legend>
            <div className="who-grid">
              {MEMBERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`who-btn ${member === m ? "who-btn--on" : ""}`}
                  aria-pressed={member === m}
                  onClick={() => setMember(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </fieldset>
          <Field label={configured ? "팀 비밀번호" : "새 팀 비밀번호"} hint={configured ? undefined : "4자 이상, 팀원 4명에게만 따로 알려 주세요"}>
            <input
              className="input"
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
              minLength={configured ? 1 : 4}
              autoComplete={configured ? "current-password" : "new-password"}
            />
          </Field>
          {!configured ? (
            <Field label="비밀번호 한 번 더">
              <input className="input" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} required minLength={4} autoComplete="new-password" />
            </Field>
          ) : null}
          {err ? <p className="form__error" role="alert">{err}</p> : null}
          <button type="submit" className="btn-enter" disabled={busy}>
            {busy ? "확인 중…" : configured ? "들어가기" : "비밀번호 정하고 시작하기"}
          </button>
        </form>
        <a
          className="btn-enter"
          href="https://catholic-disability-support-center-demo.kmj0503182.workers.dev/board"
          style={{ display: "block", marginTop: 10, textAlign: "center", background: "transparent", color: "inherit", border: "1px solid currentColor", textDecoration: "none" }}
        >
          로그인 없이 둘러보기 (예시 데이터)
        </a>
      </div>
    </main>
  );
}

/* ---------- 작업 공간 ---------- */

function Workspace({ onSignedOut }: { onSignedOut: () => Promise<void> }) {
  const [data, setData] = useState<BoardData | null>(null);
  const [tab, setTab] = useState<TabKey>("home");
  const [modal, setModal] = useState<ModalState>(null);
  const [err, setErr] = useState("");
  const [today] = useState(todayKst);
  const [menu, setMenu] = useState(false);

  const reload = useCallback(async () => {
    try {
      const d = (await getBoard()) as unknown as BoardData;
      setData(d);
      setErr("");
    } catch (e) {
      const msg = errText(e);
      if (msg.includes("로그인")) await onSignedOut();
      else setErr(msg.replace("저장하지 못했습니다", "불러오지 못했습니다"));
    }
  }, [onSignedOut]);

  useEffect(() => {
    void reload().then(() => {
      const id = Number(new URLSearchParams(window.location.search).get("task"));
      if (id) setModal({ kind: "task", id });
    });
  }, [reload]);

  // 학생 요청이 새로 들어오면 열어 둔 보드에도 1분 안에 나타나게 한다.
  useEffect(() => {
    const timer = window.setInterval(() => {
      void reload();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [reload]);

  const close = useCallback(() => {
    setModal(null);
    if (window.location.search.includes("task=")) window.history.replaceState(null, "", "/board");
  }, []);

  const doSwitch = async (m: Member) => {
    setMenu(false);
    try {
      const res = await switchMember({ data: { member: m } });
      if (res?.adminEligible && window.confirm("관리자 계정으로 실행하시겠습니까?")) {
        await elevateToAdmin();
      }
      await reload();
    } catch (e) {
      setErr(errText(e));
    }
  };
  const doLogout = async () => {
    await logout();
    await onSignedOut();
  };

  if (!data) return <CenterMsg>{err || "보드를 불러오는 중…"}</CenterMsg>;

  const askCount = data.tasks.filter((t) => t.status === "확인 요청").length;
  const tabs = data.isAdmin ? [...TABS, { key: "admin" as TabKey, label: "관리자", icon: "⚙" }] : TABS;
  const openTask = modal?.kind === "task" ? data.tasks.find((t) => t.id === modal.id) : undefined;
  const newLabel: Partial<Record<TabKey, string>> = {
    home: "+ 새 과제",
    tasks: "+ 새 과제",
    review: "+ 새 과제",
    meetings: "+ 회의록 작성",
    requests: "+ 요청 접수",
    facilities: "+ 건물 추가",
    links: "+ 링크 추가",
  };
  const onNew = () => {
    if (tab === "meetings") setModal({ kind: "meeting" });
    else if (tab === "requests") setModal({ kind: "request" });
    else if (tab === "facilities") setModal({ kind: "facility" });
    else if (tab === "links") setModal({ kind: "link" });
    else setModal({ kind: "task-form" });
  };

  return (
    <div className="shell">
      <MemberDatalist />
      <header className="topbar">
        <div className="topbar__brand">
          <img src="/assets/logo-mark.png" alt="" className="topbar__logo" width={32} height={32} />
          <div>
            <p className="topbar__org">장애학생지원센터</p>
            <p className="topbar__name">센터 업무 보드</p>
          </div>
        </div>
        <div className="topbar__me">
          <button type="button" className="me-btn" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            👤 {data.me}
            {data.isAdmin ? <span className="admin-badge">관리자</span> : null} ▾
          </button>
          {menu ? (
            <div className="menu" role="menu">
              <p className="menu__label">다른 사람으로 바꾸기</p>
              {MEMBERS.filter((m) => m !== data.me).map((m) => (
                <button key={m} type="button" role="menuitem" className="menu__item" onClick={() => doSwitch(m)}>
                  {m}
                </button>
              ))}
              <p className="menu__label">관리자 가능한 사람은 이름을 고르면 '관리자 계정으로 실행' 팝업이 뜹니다.</p>
              <hr />
              <button type="button" role="menuitem" className="menu__item" onClick={doLogout}>
                나가기
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <nav className="tabs" aria-label="화면 이동">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            className={`tab ${t.key === "admin" ? "tab--admin" : ""} ${tab === t.key ? "tab--on" : ""}`}
            aria-current={tab === t.key ? "page" : undefined}
            onClick={() => setTab(t.key)}
          >
            <span aria-hidden="true">{t.icon}</span> {t.label}
            {t.key === "review" && askCount > 0 ? <span className="badge" aria-label={`${askCount}건`}>{askCount}</span> : null}
          </button>
        ))}
      </nav>

      <main className="main">
        <div className="main__head">
          <h1 className="main__title">{tabs.find((t) => t.key === tab)?.label}</h1>
          {newLabel[tab] ? (
            <button type="button" className="btn-new" onClick={onNew}>
              {newLabel[tab]}
            </button>
          ) : null}
        </div>
        {err ? <p className="form__error" role="alert">{err}</p> : null}
        {tab === "home" ? <HomeView data={data} today={today} onOpen={setModal} go={setTab} reload={reload} /> : null}
        {tab === "tasks" ? <TasksView data={data} today={today} onOpen={setModal} /> : null}
        {tab === "review" ? <ReviewView data={data} today={today} onOpen={setModal} /> : null}
        {tab === "meetings" ? <MeetingsView meetings={data.meetings} onOpen={setModal} /> : null}
        {tab === "requests" ? <RequestsView requests={data.requests} onOpen={setModal} /> : null}
        {tab === "facilities" ? <FacilitiesView facilities={data.facilities} links={data.links} onOpen={setModal} /> : null}
        {tab === "weekly" ? <WeeklyView data={data} today={today} /> : null}
        {tab === "links" ? <LinksView links={data.links} onOpen={setModal} /> : null}
        {tab === "admin" && data.isAdmin ? <AdminView trash={data.trash} reload={reload} /> : null}
      </main>

      <footer className="foot">
        카톡에는 과제 카드의 [링크 복사]만 보내 주세요. 기록은 이 보드에 남깁니다.
      </footer>

      {modal?.kind === "task-form" ? (
        <TaskForm
          initial={modal.task}
          me={data.me}
          isAdmin={data.isAdmin}
          onClose={close}
          onSaved={async (id) => {
            await reload();
            setModal({ kind: "task", id });
          }}
        />
      ) : null}
      {modal?.kind === "task" && openTask ? (
        <TaskDetail
          task={openTask}
          activity={data.activity}
          me={data.me}
          isAdmin={data.isAdmin}
          today={today}
          onClose={close}
          onEdit={() => setModal({ kind: "task-form", task: openTask })}
          reload={reload}
        />
      ) : null}
      {modal?.kind === "meeting" ? <MeetingForm meeting={modal.meeting} onClose={close} reload={reload} /> : null}
      {modal?.kind === "request" ? <RequestForm req={modal.req} onClose={close} reload={reload} /> : null}
      {modal?.kind === "facility" ? <FacilityForm fac={modal.fac} onClose={close} reload={reload} /> : null}
      {modal?.kind === "link" ? <LinkForm link={modal.link} onClose={close} reload={reload} /> : null}
    </div>
  );
}
