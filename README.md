# lab: 우리 반 대시보드

학급 관리를 위한 웹 대시보드입니다. Vite + TypeScript로 만들고, 데이터는 브라우저(localStorage)에 저장합니다.

- **시간표**: 월~금 × 8행(조회, 1~4교시, 점심, 5~6교시). 칸·교시 이름·시작 시각을 눌러 바로 수정. 오늘 요일과 지금 교시를 강조합니다.
- **제출현황**: 명렬표와 연동. 이름을 누르면 제출/미제출이 바뀌고, 과제별로 관리하며 미제출자 목록을 보여 줍니다. 명렬표를 고치면 제출 기록이 별명을 따라 옮겨지고, 기록이 지워질 때는 먼저 묻습니다.
- **백업**: "백업 저장/불러오기"로 JSON 파일을 주고받아 다른 컴퓨터로 옮깁니다.
- **이 PC에서 지우기**: 공용 PC를 떠나기 전에 그 브라우저에 저장된 데이터를 지웁니다.

## 개발

Node.js 22 이상이 필요합니다.

```bash
npm install       # 처음 한 번
npm run dev       # 개발 서버 (http://localhost:5173)
npm run check     # 타입 검사 + 린트 + 포맷 검사 + 테스트
npm run build     # dist/ 에 배포용 파일 생성
npm run preview   # 빌드 결과 미리 보기
npm run format    # Prettier로 코드 정리
```

| 도구                                        | 용도                                   |
| ------------------------------------------- | -------------------------------------- |
| Vite                                        | 개발 서버, 빌드                        |
| TypeScript (strict)                         | 타입 검사                              |
| ESLint + typescript-eslint                  | 린트                                   |
| Prettier                                    | 코드 포맷                              |
| Vitest + jsdom                              | 단위·화면 테스트 (`tests/`)            |
| GitHub Actions (`.github/workflows/ci.yml`) | PR과 main 푸시마다 위 검사와 빌드 실행 |

## 구조

```
index.html          화면 뼈대
src/state.ts        데이터 모델과 순수 로직 (명렬표 해석, 제출 토글, 현재 교시 계산, 저장)
src/timetable.ts    시간표 그리기와 편집
src/submissions.ts  제출현황 그리기와 클릭 처리
src/roster.ts       명렬표 대화상자와 저장 전 확인
src/main.ts         버튼·대화상자 연결, 시작점
src/style.css       스타일 (라이트/다크)
tests/              Vitest 테스트
supabase/           데이터베이스 스키마(마이그레이션)와 권한 검사
docs/schema.md      스키마 설계와 개인정보 원칙
```

## 주의

명렬표에는 실명 대신 "번호 별명"을 적습니다([개인정보 원칙](docs/schema.md)).

이 저장소는 공개 저장소입니다. 실제 학생 이름이 담긴 백업 파일(`학급대시보드_*.json`)은 `.gitignore`에 넣어 두었으니 커밋하지 마세요.
