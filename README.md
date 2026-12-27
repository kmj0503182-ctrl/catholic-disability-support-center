# 센터 업무 보드

가톨릭대학교 장애학생지원센터 구성원이 **과제, 보고, 확인, 회의록을 한곳에서 공유하는** 내부 업무 보드입니다.
학생이 로그인 없이 요청을 남기는 접수 화면도 함께 있습니다.

- 바로가기: https://catholic-disability-support-center.kmj0503182.workers.dev/ (업무 보드는 팀 비밀번호 필요)
- 둘러보기(예시 데이터, 저장 안 됨): https://catholic-disability-support-center-demo.kmj0503182.workers.dev/

## 주요 기능

**학생 요청 접수**
- 로그인 없이 요청을 남기면 업무 보드에 긴급도 순으로 표시

**업무 보드 (센터 구성원용)**
- 홈: 과제 현황, 마감, 내 과제를 한눈에 보기
- 과제와 확인함: 진행 상태를 옮기고, 확인이나 보완을 요청
- 회의록, 요청함, 시설 조사, 주간 보고, 자료실
- 관리자: 권한 관리, 휴지통 복원, 엑셀 백업

**방학·학기 일정 캘린더** (`/vacation/`)
- 센터 구성원의 근무 일정을 보는 별도 페이지

## 보드 구성

<!-- 자동 생성 시작: scripts/update-readme.mjs -->
<!-- 자동 생성 끝 -->

## 사용 방법

- **학생**: 첫 화면에서 요청 접수를 골라 내용을 남깁니다. 급한 일은 센터에도 직접 연락해 주세요.
- **센터 구성원**: 업무 보드를 골라 이름을 선택하고 팀 비밀번호로 들어갑니다.

## 사용 기술

- 화면·서버: React 19, TypeScript, TanStack Start, Tailwind CSS
- 데이터베이스·배포: Cloudflare D1, Cloudflare Workers, GitHub Actions

## 개발과 배포

```bash
cd app
bun install
bun run dev        # 로컬 미리보기
bun run typecheck  # 올리기 전 오류 확인
```

`main` 브랜치에 푸시하면 GitHub Actions가 Cloudflare Workers에 자동 배포합니다. 처음 준비하는 방법은 [DEPLOY.md](./DEPLOY.md)에 있습니다.

## 만든 사람

김민주 · 가톨릭대학교 사회복지학과 ([GitHub](https://github.com/kmj0503182-ctrl))
장애학생지원센터 직무인턴으로 활동하며 만들었습니다.
