-- 학생용 요청 접수함 (추가 전용). 센터 업무 보드 상단에 표시된다.
CREATE TABLE IF NOT EXISTS student_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  student_no TEXT NOT NULL,
  content TEXT NOT NULL,
  urgency TEXT NOT NULL DEFAULT '중',
  status TEXT NOT NULL DEFAULT '접수',
  created_at TEXT NOT NULL DEFAULT '',
  handled_at TEXT NOT NULL DEFAULT '',
  handled_by TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_student_requests_status ON student_requests (status, urgency, id);
