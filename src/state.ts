export const DAYS = ['월', '화', '수', '목', '금'] as const;
export const STORAGE_KEY = 'homeroom-dashboard-v1';
/** 읽을 수 없게 된 저장값의 원본을 옮겨 두는 곳 */
export const BROKEN_KEY = `${STORAGE_KEY}-broken`;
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

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function listOf<T>(v: unknown, read: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null;
  const out: T[] = [];
  for (const item of v) {
    const parsed = read(item);
    if (parsed === null) return null;
    out.push(parsed);
  }
  return out;
}

const readText = (v: unknown) => (typeof v === 'string' ? v : null);
const readNumber = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function readRow(v: unknown): Row | null {
  if (!isObject(v) || typeof v.label !== 'string' || typeof v.time !== 'string') return null;
  return { label: v.label, time: v.time };
}

function readStudent(v: unknown): Student | null {
  if (!isObject(v) || typeof v.name !== 'string') return null;
  const no = readNumber(v.no);
  return no === null ? null : { no, name: v.name };
}

function readTask(v: unknown): Task | null {
  if (!isObject(v) || typeof v.id !== 'string' || typeof v.name !== 'string') return null;
  const done = listOf(v.done ?? [], readNumber);
  return done && { id: v.id, name: v.name, done };
}

/** 모든 값의 형식을 확인하고 아는 항목만 옮긴다. 일부만 버리면 모르게 사라지므로 하나라도 틀리면 null. */
function readState(v: unknown): DashboardState | null {
  if (!isObject(v)) return null;
  const rows = listOf(v.rows, readRow);
  const cells = listOf(v.timetable, (row) => listOf(row, readText));
  const roster = listOf(v.roster, readStudent);
  const tasks = listOf(v.tasks, readTask);
  if (!rows || !cells || !roster || !tasks) return null;
  return {
    title: readText(v.title) ?? '',
    rows,
    timetable: rows.map((_, r) => DAYS.map((_, d) => cells[r]?.[d] ?? '')),
    roster,
    tasks,
    current: tasks.find((t) => t.id === v.current)?.id ?? tasks[0]?.id ?? null,
  };
}

/** JSON 문자열(저장소 값이나 백업 파일)을 상태로 바꾼다. 잘못된 값이면 null. */
export function parseState(json: string | null): DashboardState | null {
  if (!json) return null;
  try {
    return readState(JSON.parse(json));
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

/** 저장에 성공했는지 돌려준다. 실패해도 화면은 계속 동작한다. */
export function saveState(
  storage: Pick<Storage, 'setItem'> | undefined,
  state: DashboardState,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * 저장값이 손상됐으면 덮어쓰기 전에 원본을 따로 옮겨 둔다.
 * `kept`가 false면 옮기지 못한 것이므로, 원본을 지키려면 저장하지 말아야 한다.
 */
export function rescueBroken(
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined,
): { raw: string; kept: boolean } | null {
  try {
    const raw = storage?.getItem(STORAGE_KEY) ?? null;
    const earlier = storage?.getItem(BROKEN_KEY) ?? null;
    if (!raw || parseState(raw)) return earlier ? { raw: earlier, kept: true } : null;
    if (earlier && earlier !== raw) return { raw, kept: false };
    try {
      storage?.setItem(BROKEN_KEY, raw);
      return { raw, kept: true };
    } catch {
      return { raw, kept: false };
    }
  } catch {
    return null;
  }
}

/** 이 브라우저에 저장된 대시보드 데이터를 모두 지운다. */
export function clearStorage(storage: Pick<Storage, 'removeItem'> | undefined) {
  storage?.removeItem(STORAGE_KEY);
  storage?.removeItem(BROKEN_KEY);
}

/**
 * 명렬표 텍스트를 학생 목록으로 바꾼다.
 * "12 별", "12번 별", "12\t별"(엑셀 복사)을 받고, 번호가 없으면 앞 번호 다음으로 매긴다.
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

export interface RosterPlan {
  /** 새 번호 → 이전 번호. 이름이 같은 학생을 찾아 기록을 따라가게 한다. */
  from: Map<number, number>;
  /** 번호는 같은데 이름이 달라졌고 제출 기록이 있는 학생. 같은 사람인지는 선생님만 안다. */
  renamed: { no: number; before: string; after: string }[];
  /** 새 명단에서 찾을 수 없어 제출 기록이 지워질 학생 */
  dropped: Student[];
}

export function planRoster(state: DashboardState, roster: Student[]): RosterPlan {
  const from = new Map<number, number>();
  let before = [...state.roster];
  let after = [...roster];
  const link = (a: Student, b: Student) => {
    from.set(a.no, b.no);
    after = after.filter((s) => s !== a);
    before = before.filter((s) => s !== b);
  };

  // 1) 번호와 이름이 모두 같은 학생
  for (const a of [...after]) {
    const b = before.find((s) => s.no === a.no && s.name === a.name);
    if (b) link(a, b);
  }
  // 2) 번호만 바뀐 학생. 같은 이름이 여럿이면 누구인지 알 수 없으므로 잇지 않는다.
  for (const a of [...after]) {
    const same = before.filter((s) => s.name === a.name);
    if (same.length === 1 && after.filter((s) => s.name === a.name).length === 1) link(a, same[0]);
  }
  // 3) 이름만 바뀐 학생
  const hasRecord = (s: Student) => state.tasks.some((t) => t.done.includes(s.no));
  const renamed: RosterPlan['renamed'] = [];
  for (const a of [...after]) {
    const b = before.find((s) => s.no === a.no);
    if (!b || from.has(a.no)) continue;
    link(a, b);
    if (hasRecord(b)) renamed.push({ no: a.no, before: b.name, after: a.name });
  }
  return { from, renamed, dropped: before.filter(hasRecord) };
}

/**
 * 새 명렬표를 적용하고 제출 기록을 학생을 따라 옮긴다. 명단에서 빠진 학생의 기록은 지운다.
 * 이름만 바뀐 번호는 `keepRenamed`가 true면 같은 학생으로 보고 기록을 남긴다.
 */
export function applyRoster(state: DashboardState, roster: Student[], keepRenamed = true) {
  const { from, renamed } = planRoster(state, roster);
  if (!keepRenamed) for (const r of renamed) from.delete(r.no);
  for (const t of state.tasks) {
    const done = new Set(t.done);
    t.done = [...from].filter(([, old]) => done.has(old)).map(([no]) => no);
  }
  state.roster = roster;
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
