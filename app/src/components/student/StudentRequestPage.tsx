import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { submitStudentRequest, type StudentSubmitResult } from "../../lib/api/student.functions";

const LIMIT_MESSAGE =
  "현재 브라우저에서는 음성 입력이 제한됩니다. 우측 메뉴에서 '다른 브라우저로 열기'를 이용하거나 직접 입력해 주세요.";

const NOTICE: Record<string, string> = {
  listening: "듣고 있습니다. 말을 마치면 버튼을 한 번 더 눌러 주세요.",
  limit: LIMIT_MESSAGE,
  nospeech: "음성이 잘 들리지 않았습니다. 마이크 가까이에서 다시 말해 주세요.",
  network: "음성 인식 서버에 연결하지 못했습니다. 잠시 뒤 다시 시도하거나 직접 입력해 주세요.",
};

const URGENCY_LABEL: Record<string, string> = {
  상: "[긴급-상]",
  중: "[보통-중]",
  하: "[낮음-하]",
};

/* Web Speech API는 브라우저마다 이름과 타입이 달라 최소한만 직접 선언한다. */
type RecogResult = { isFinal: boolean; length: number; [index: number]: { transcript: string } };
type RecogEvent = {
  resultIndex: number;
  results: { length: number; [index: number]: RecogResult };
};
type Recog = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: RecogEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecogCtor = new () => Recog;

function recognitionCtor(): RecogCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecogCtor;
    webkitSpeechRecognition?: RecogCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function StudentRequestPage() {
  const [name, setName] = useState("");
  const [studentNo, setStudentNo] = useState("");
  const [content, setContent] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState<"" | "listening" | "limit" | "nospeech" | "network">("");
  const [done, setDone] = useState<StudentSubmitResult | null>(null);

  const recRef = useRef<Recog | null>(null);
  const baseRef = useRef("");
  const spokenRef = useRef("");
  const nameRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef(content);
  contentRef.current = content;

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        /* 이미 끝난 인식은 무시한다 */
      }
    };
  }, []);

  useEffect(() => {
    if (done) {
      doneRef.current?.focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [done]);

  const stopMic = () => {
    try {
      recRef.current?.stop();
    } catch {
      /* 무시 */
    }
    recRef.current = null;
    setListening(false);
    setNotice((n) => (n === "listening" ? "" : n));
  };

  const startMic = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setNotice("limit");
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = "ko-KR";
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      baseRef.current = contentRef.current.trim();
      spokenRef.current = "";

      rec.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? "";
          if (result.isFinal) spokenRef.current += text;
          else interim += text;
        }
        const parts = [baseRef.current, spokenRef.current.trim(), interim.trim()].filter(Boolean);
        setContent(parts.join(" ").slice(0, 3000));
      };
      rec.onerror = (event) => {
        const code = event.error;
        if (code === "aborted") return; // 사용자가 직접 멈춘 경우는 안내하지 않는다
        if (code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture") {
          setNotice("limit");
        } else if (code === "no-speech") {
          setNotice("nospeech");
        } else if (code === "network") {
          setNotice("network");
        } else {
          setNotice("limit");
        }
        setListening(false);
        recRef.current = null;
      };
      rec.onend = () => {
        setListening(false);
        recRef.current = null;
      };

      rec.start();
      recRef.current = rec;
      setListening(true);
      setNotice("listening");
      setErr("");
    } catch {
      setNotice("limit");
      setListening(false);
      recRef.current = null;
    }
  };

  const toggleMic = () => {
    if (listening) stopMic();
    else startMic();
  };

  const reset = () => {
    setName("");
    setStudentNo("");
    setContent("");
    setErr("");
    setNotice("");
    setDone(null);
    window.setTimeout(() => nameRef.current?.focus(), 50);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (listening) stopMic();

    const trimmedName = name.trim();
    const trimmedNo = studentNo.trim();
    const trimmedContent = content.trim();

    if (!trimmedName) {
      setErr("이름을 입력해 주세요.");
      nameRef.current?.focus();
      return;
    }
    if (!trimmedNo) {
      setErr("학번을 입력해 주세요.");
      return;
    }
    if (!/^[0-9A-Za-z-]{2,20}$/.test(trimmedNo)) {
      setErr("학번은 숫자나 영문으로 입력해 주세요. (예: 202412345)");
      return;
    }
    if (trimmedContent.length < 5) {
      setErr("요청 내용을 5자 이상 적어 주세요.");
      return;
    }

    setBusy(true);
    setErr("");
    try {
      const result = await submitStudentRequest({
        data: { name: trimmedName, student_no: trimmedNo, content: trimmedContent },
      });
      setDone(result);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setErr(
        msg.includes("TOO_MANY")
          ? "같은 학번으로 짧은 시간에 여러 번 접수했습니다. 잠시 뒤 다시 시도해 주세요."
          : "접수하지 못했습니다. 입력 내용을 확인하고 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="sr-page">
      <div className="sr-shell">
        <header className="sr-head">
          <p className="sr-org">가톨릭대학교 장애학생지원센터</p>
          <h1 className="sr-title">요청 사항 (학생용)</h1>
          <p className="sr-lead">로그인 없이 바로 남길 수 있습니다. 담당자가 확인한 뒤 순차적으로 안내해 드립니다.</p>
          <Link to="/" className="sr-back">
            ← 처음 화면
          </Link>
        </header>

        {done ? (
          <section
            className="sr-done"
            aria-labelledby="sr-done-title"
            aria-live="polite"
            ref={doneRef}
            tabIndex={-1}
          >
            <p className="sr-done__mark" aria-hidden="true">
              ✓
            </p>
            <h2 className="sr-done__title" id="sr-done-title">
              접수 완료
            </h2>
            <p className="sr-done__msg">
              요청이 정상적으로 접수되었습니다. 담당자가 확인 후 순차적으로 안내해 드립니다.
            </p>
            <dl className="sr-done__meta">
              <div>
                <dt>접수 시각</dt>
                <dd>{done.createdAt}</dd>
              </div>
              <div>
                <dt>긴급도</dt>
                <dd>{URGENCY_LABEL[done.urgency] ?? "[보통-중]"} (내용을 보고 자동으로 나뉩니다)</dd>
              </div>
            </dl>
            {done.duplicate ? (
              <p className="sr-done__dup">
                이미 접수된 내용이라 새로 저장하지 않았습니다. 같은 요청은 한 번만 접수됩니다.
              </p>
            ) : null}
            <div className="sr-done__actions">
              <Link to="/" className="btn-enter">
                처음 화면으로
              </Link>
              <button type="button" className="btn-ghost" onClick={reset}>
                새 요청 작성
              </button>
            </div>
          </section>
        ) : (
          <form className="sr-card" onSubmit={submit} noValidate>
            <div className="sr-field">
              <label className="sr-label" htmlFor="sr-name">
                이름 <span className="sr-req">필수</span>
              </label>
              <input
                id="sr-name"
                ref={nameRef}
                className="sr-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={40}
                autoComplete="name"
                aria-required="true"
                placeholder="예: 김민수"
                required
              />
            </div>

            <div className="sr-field">
              <label className="sr-label" htmlFor="sr-no">
                학번 <span className="sr-req">필수</span>
              </label>
              <input
                id="sr-no"
                className="sr-input"
                type="text"
                value={studentNo}
                onChange={(e) => setStudentNo(e.target.value)}
                maxLength={20}
                autoComplete="off"
                aria-required="true"
                placeholder="예: 202412345"
                required
              />
            </div>

            <div className="sr-field">
              <label className="sr-label" htmlFor="sr-content">
                요청 내용 <span className="sr-req">필수</span>
              </label>
              <textarea
                id="sr-content"
                className="sr-textarea"
                value={content}
                onChange={(e) => setContent(e.target.value.slice(0, 3000))}
                rows={6}
                maxLength={3000}
                aria-required="true"
                aria-describedby="sr-speech-status"
                placeholder="예: 내일 1교시 시험인데 대필 지원이 필요합니다. 강의실은 확인 중입니다."
                required
              />
              <div className="sr-mic-row">
                <button
                  type="button"
                  className={`mic-btn ${listening ? "mic-btn--on" : ""}`}
                  onClick={toggleMic}
                  aria-pressed={listening}
                  aria-label={
                    listening ? "음성 인식 중지. 듣고 있습니다." : "음성으로 요청 내용 입력하기"
                  }
                  aria-describedby="sr-speech-status"
                >
                  <span aria-hidden="true">{listening ? "■" : "🎙"}</span>
                  {listening ? "듣고 있습니다... (눌러서 중지)" : "음성으로 말하기"}
                </button>
                <span className="sr-count" aria-hidden="true">
                  {content.length} / 3000자
                </span>
              </div>
              <p
                id="sr-speech-status"
                className={`sr-notice ${notice === "limit" ? "sr-notice--limit" : ""}`}
                aria-live="polite"
              >
                {notice ? NOTICE[notice] : ""}
              </p>
            </div>

            {err ? (
              <p className="sr-error" role="alert">
                {err}
              </p>
            ) : null}

            <button type="submit" className="sr-submit" disabled={busy}>
              {busy ? "접수 중…" : "요청 접수하기"}
            </button>
            <p className="sr-privacy">급한 일은 접수 후 센터로도 연락해 주세요.</p>
          </form>
        )}
      </div>
    </main>
  );
}
