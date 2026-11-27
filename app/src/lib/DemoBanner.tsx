import { IS_DEMO } from "./demo";

/** 체험판 화면 아래에 떠 있는 안내. 실제 앱 주소로 가는 링크를 함께 보여 줍니다. */
export function DemoBanner({ realUrl }: { realUrl: string }) {
  if (!IS_DEMO) return null;
  return (
    <div
      role="status"
      style={{
        position: "fixed",
        left: "50%",
        bottom: 14,
        transform: "translateX(-50%)",
        zIndex: 2147483000,
        display: "flex",
        alignItems: "center",
        gap: 10,
        maxWidth: "calc(100vw - 24px)",
        padding: "8px 14px",
        borderRadius: 999,
        background: "rgba(24, 24, 27, 0.92)",
        color: "#fff",
        fontSize: 13,
        lineHeight: 1.4,
        boxShadow: "0 4px 16px rgba(0,0,0,0.25)",
      }}
    >
      <span>
        <strong>둘러보기 모드</strong> · 예시 데이터예요. 저장되지 않아요.
      </span>
      <a href={realUrl} style={{ color: "#fde68a", textDecoration: "underline", whiteSpace: "nowrap" }}>
        실제 앱
      </a>
    </div>
  );
}
