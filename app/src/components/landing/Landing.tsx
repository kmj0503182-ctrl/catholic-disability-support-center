import { Link } from "@tanstack/react-router";
import { useEffect } from "react";

/**
 * 첫 화면: 학생용 요청 접수와 센터용 업무 보드로 나누는 큰 버튼 두 개.
 * 모바일에서 엄지로 누르기 쉽도록 버튼 높이를 크게 두고 위아래로 배치한다.
 */
export function Landing() {
  // 예전에 카톡으로 공유한 과제 링크(/?task=12)는 보드로 이어 준다.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.search.includes("task=")) {
      window.location.replace(`/board${window.location.search}`);
    }
  }, []);

  return (
    <main className="landing">
      <div className="landing__inner">
        <header className="landing__head">
          <p className="landing__org">가톨릭대학교 장애학생지원센터</p>
          <h1 className="landing__title">
            무엇을
            <br />
            도와드릴까요?
          </h1>
          <p className="landing__lead">
            학생은 로그인 없이 요청 사항을 남기고, 센터 담당자는 업무 보드로 들어갑니다.
          </p>
        </header>

        <nav className="landing__menu" aria-label="이용할 화면 선택">
          <Link to="/request" className="big-btn big-btn--student">
            <span className="big-btn__icon" aria-hidden="true">
              ✍
            </span>
            <span className="big-btn__text">
              <span className="big-btn__label">요청 사항 (학생용)</span>
              <span className="big-btn__sub">로그인 없이 바로 접수 · 음성 입력 가능</span>
            </span>
            <span className="big-btn__arrow" aria-hidden="true">
              ›
            </span>
          </Link>

          <Link to="/board" className="big-btn big-btn--staff">
            <span className="big-btn__icon" aria-hidden="true">
              ▦
            </span>
            <span className="big-btn__text">
              <span className="big-btn__label">업무 (센터용)</span>
              <span className="big-btn__sub">센터 담당자 로그인 · 업무 보드</span>
            </span>
            <span className="big-btn__arrow" aria-hidden="true">
              ›
            </span>
          </Link>
        </nav>

        <p className="landing__note">
          요청 사항은 센터 업무 보드에 바로 올라갑니다. 급한 일은 접수 후 센터로도 연락해 주세요.
        </p>
      </div>
    </main>
  );
}
