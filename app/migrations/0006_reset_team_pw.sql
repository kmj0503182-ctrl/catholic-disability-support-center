-- 팀 비밀번호 분실 복구: 비밀번호를 재설정합니다. 기존 로그인은 모두 해제됩니다.
INSERT INTO settings (key, value) VALUES ('pw_salt', 'it+onlauiW+WOpGrTFgpOA==') ON CONFLICT(key) DO UPDATE SET value = excluded.value;
INSERT INTO settings (key, value) VALUES ('pw_hash', 'v9PGuq+bk67iDLe4xxf477RpDWzVW+BL7hcOkoSK6J8=') ON CONFLICT(key) DO UPDATE SET value = excluded.value;
DELETE FROM sessions;
