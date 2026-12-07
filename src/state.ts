export const DAYS = ['월', '화', '수', '목', '금'] as const;
export const STORAGE_KEY = 'homeroom-dashboard-v1';
/** 마지막 행의 수업 길이(분). 나머지 행은 다음 행 시작 시각까지로 본다. */
export const PERIOD_MIN = 40;

export interface Row {
  label: string;
  time: string;
}
export interface Student {
  no: number;
  name: string;
}
export interface Task {
  id: string;
  name: string;
  done: number[];
}
export interface DashboardState {
  title: string;
  rows: Row[];
  /** timetable[행][요일] */
  timetable: string[][];
  roster: Student[];
  tasks: Task[];
  current: string | null;
}

const DEFAULT_ROWS: Row[] = [
  { label: '조회', time: '08:40' },
  { label: '1교시', time: '09:00' },
  { label: '2교시', time: '09:50' },
  { label: '3교시', time: '10:40' },
  { label: '4교시', time: '11:30' },
  { label: '점심', time: '12:20' },
  { label: '5교시', time: '13:20' },
  { label: '6교시', time: '14:10' },
];

export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function createDefaultState(): DashboardState {
  const firstTask: Task = { id: uid(), name: '가정통신문 회신', done: [] };
  return {
    title: '우리 반 대시보드',
    rows: DEFAULT_ROWS.map((r) => ({ ...r })),
    timetable: DEFAULT_ROWS.map((r) =>
      DAYS.map(() => (r.label === '점심' ? '점심시간' : r.label === '조회' ? '조회' : '')),
    ),
    roster: Array.from({ length: 25 }, (_, i) => ({ no: i + 1, name: `학생${i + 1}` })),
    tasks: [firstTask],
    current: firstTask.id,
  };
}

function isState(v: unknown): v is DashboardState {
  if (!v || typeof v !== 'object') return false;
  const s = v as Partial<DashboardState>;
  return (
    Array.isArray(s.rows) &&
    Array.isArray(s.timetable) &&
    Array.isArray(s.roster) &&
    Array.isArray(s.tasks)
  );
}

/** JSON 문자열(저장소 값이나 백업 파일)을 상태로 바꾼다. 잘못된 값이면 null. */
export function parseState(json: string | null): DashboardState | null {
  if (!json) return null;
  try {
    const v: unknown = JSON.parse(json);
    if (!isState(v)) return null;
    if (!v.current || !v.tasks.some((t) => t.id === v.current)) v.current = v.tasks[0]?.id ?? null;
    return v;
  } catch {
    return null;
  }
}

export function loadState(storage: Pick<Storage, 'getItem'> | undefined): DashboardState {
  let raw: string | null = null;
  try {
    raw = storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    /* 저장소 접근이 막힌 경우 */
  }
  return parseState(raw) ?? createDefaultState();
}

export function saveState(storage: Pick<Storage, 'setItem'> | undefined, state: DashboardState) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* 저장 실패는 무시: 화면은 계속 동작 */
  }
}

/**
 * 명렬표 텍스트를 학생 목록으로 바꾼다.
 * "12 홍길동", "12번 홍길동", "12\t홍길동"(엑셀 복사)을 받고, 번호가 없으면 앞 번호 다음으로 매긴다.
 */
export function parseRoster(text: string): Student[] {
  let last = 0;
  const roster: Student[] = [];
  for (const line of text.split('\n')) {
    const l = line.trim();
    if (!l) continue;
    const m = /^(\d+)[\s.,\t번]*(.+)$/.exec(l);
    if (m) {
      const no = Number(m[1]);
      roster.push({ no, name: m[2].trim() });
      last = Math.max(last, no);
    } else {
      roster.push({ no: ++last, name: l });
    }
  }
  return roster.sort((a, b) => a.no - b.no);
}

export function formatRoster(roster: Student[]): string {
  return roster.map((s) => `${s.no} ${s.name}`).join('\n');
}

/** 새 명렬표를 적용하고, 사라진 번호의 제출 기록은 지운다. */
export function applyRoster(state: DashboardState, roster: Student[]) {
  state.roster = roster;
  const valid = new Set(roster.map((s) => s.no));
  for (const t of state.tasks) t.done = t.done.filter((n) => valid.has(n));
}

export function toggleSubmission(task: Task, no: number) {
  const i = task.done.indexOf(no);
  if (i >= 0) task.done.splice(i, 1);
  else task.done.push(no);
}

export function submissionSummary(task: Task, roster: Student[]) {
  const done = new Set(task.done);
  const submitted = roster.filter((s) => done.has(s.no));
  const missing = roster.filter((s) => !done.has(s.no));
  return { submitted, missing, total: roster.length };
}

export function toMinutes(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** 월=0 … 금=4, 주말은 -1 */
export function weekdayIndex(now: Date): number {
  const d = now.getDay() - 1;
  return d >= 0 && d < 5 ? d : -1;
}

/** 지금 진행 중인 행의 번호. 주말이거나 시간 밖이면 -1. */
export function currentRowIndex(rows: Row[], now: Date): number {
  if (weekdayIndex(now) < 0) return -1;
  const nowMin = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i < rows.length; i++) {
    const start = toMinutes(rows[i].time);
    if (start == null) continue;
    const next = rows[i + 1] ? toMinutes(rows[i + 1].time) : null;
    const end = next ?? start + PERIOD_MIN;
    if (nowMin >= start && nowMin < end) return i;
  }
  return -1;
}
