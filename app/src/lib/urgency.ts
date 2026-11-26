/**
 * 학생 요청 내용을 읽고 긴급도를 상 / 중 / 하로 나눈다.
 * 상: 당일 지원, 안전·시설 고장, 긴급한 시험·수업 지원
 * 중: 일정 조율, 일반 학습 지원
 * 하: 단순 문의·건의
 * 어떤 신호도 없으면 담당자가 한 번 살펴봐야 하는 요청으로 보고 '중'으로 둔다.
 */
export type Urgency = "상" | "중" | "하";

const HIGH_SIGNALS = [
  "당일",
  "오늘",
  "지금",
  "즉시",
  "바로",
  "급해",
  "급함",
  "급한",
  "급히",
  "긴급",
  "긴박",
  "위험",
  "안전",
  "사고",
  "부상",
  "다쳤",
  "다침",
  "넘어졌",
  "미끄러",
  "화재",
  "대피",
  "고장",
  "파손",
  "작동하지",
  "작동이 안",
  "잠겨",
  "잠김",
  "엘리베이터",
  "경사로",
  "출입문",
  "시험",
  "중간고사",
  "기말고사",
  "퀴즈",
  "발표",
  "제출 마감",
  "마감 임박",
  "결석",
  "지각",
  "출석",
  "수업 시작",
];

const MID_SIGNALS = [
  "내일",
  "모레",
  "이번 주",
  "다음 주",
  "일정",
  "조율",
  "변경",
  "시간표",
  "강의실",
  "이동",
  "버스",
  "차량",
  "셔틀",
  "대필",
  "속기",
  "자막",
  "통역",
  "필기",
  "자료",
  "학습",
  "지원",
  "휠체어",
  "보조기구",
  "도우미",
  "수업",
  "강의",
  "상담",
  "신청",
  "연장",
  "대여",
  "예약",
  "점검",
  "연락",
];

const LOW_SIGNALS = [
  "문의",
  "질문",
  "건의",
  "궁금",
  "의견",
  "제안",
  "알고 싶",
  "확인 부탁",
  "안녕하세요",
  "안녕",
  "감사합니다",
  "감사",
  "고맙",
  "수고",
  "테스트",
  "반갑",
];

export function classifyUrgency(raw: string): Urgency {
  const text = raw.replace(/\s+/g, " ").toLowerCase();
  // "급하지 않습니다"처럼 스스로 낮춘 요청은 상으로 올리지 않는다.
  const softened = /급하지\s*않|급한\s*건\s*아니|천천히|서두르지/.test(text);

  let high = 0;
  let mid = 0;
  let low = 0;
  for (const word of HIGH_SIGNALS) if (text.includes(word)) high += 1;
  for (const word of MID_SIGNALS) if (text.includes(word)) mid += 1;
  for (const word of LOW_SIGNALS) if (text.includes(word)) low += 1;

  if (softened) high = 0;
  if (high > 0) return "상";
  if (mid > 0) return "중";
  if (low > 0) return "하";
  // 신호가 하나도 없는 짧은 글(인사, 시험 삼아 쓴 메모)은 문의로 본다.
  if (softened || text.replace(/\s/g, "").length <= 12) return "하";
  return "중";
}
