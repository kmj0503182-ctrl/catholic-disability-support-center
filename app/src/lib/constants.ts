export const MEMBERS = ["이서영", "전소정", "김민주", "이연수"] as const;
export type Member = (typeof MEMBERS)[number];

export const TASK_STATUSES = [
  "예정",
  "진행 중",
  "외부 협조 대기",
  "확인 요청",
  "보완 요청",
  "보류",
  "완료",
] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const REQUEST_STATUSES = ["접수", "처리 중", "관계 부서 협의 중", "완료"] as const;
export const FACILITY_STATUSES = ["미착수", "조사 중", "조사 완료", "검토 완료"] as const;

/** 앱 안의 관리자 (센터 담당자) */
export const ADMIN: Member = "이서영";
/** 로그인 때 관리자 모드로 올릴 수 있는 사람(기본값). 실제 목록은 관리자 화면에서 바꾼다. */
export const DEFAULT_ADMIN_MEMBERS: Member[] = ["이서영", "김민주"];
export const TRASH_TABLES = ["tasks", "meetings", "requests", "links"] as const;
