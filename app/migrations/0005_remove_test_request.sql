-- 사용자 요청: 테스트로 접수된 1건만 삭제 (2026-11-25 '안녕하세요')
DELETE FROM student_requests WHERE id = 1 AND content = '안녕하세요';
