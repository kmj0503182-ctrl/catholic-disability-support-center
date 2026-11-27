// 둘러보기(체험판) 모드: 빌드할 때 VITE_DEMO_MODE=1 이면 체험판으로 만들어집니다.
// 체험판은 예시 데이터만 보여 주고, 저장·수정·삭제는 막습니다.
export const IS_DEMO = import.meta.env.VITE_DEMO_MODE === "1";
export const DEMO_BLOCK_MESSAGE = "둘러보기 모드에서는 저장되지 않아요. 예시 화면만 볼 수 있어요.";
