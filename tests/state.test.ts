import { describe, expect, it } from 'vitest';
import {
  applyRoster,
  createDefaultState,
  currentRowIndex,
  loadState,
  parseRoster,
  parseState,
  saveState,
  STORAGE_KEY,
  submissionSummary,
  toggleSubmission,
} from '../src/state';

describe('parseRoster', () => {
  it('reads "번호 이름", "번호번 이름" and Excel tab-separated lines', () => {
    expect(parseRoster('2 김철수\n1번 이영희\n3\t박민수\n')).toEqual([
      { no: 1, name: '이영희' },
      { no: 2, name: '김철수' },
      { no: 3, name: '박민수' },
    ]);
  });

  it('numbers lines without a number after the previous one', () => {
    expect(parseRoster('홍길동\n\n성춘향\n10 이몽룡\n방자')).toEqual([
      { no: 1, name: '홍길동' },
      { no: 2, name: '성춘향' },
      { no: 10, name: '이몽룡' },
      { no: 11, name: '방자' },
    ]);
  });
});

describe('submissions', () => {
  it('toggles a student between submitted and missing', () => {
    const task = { id: 't', name: '과제', done: [] as number[] };
    toggleSubmission(task, 3);
    toggleSubmission(task, 5);
    toggleSubmission(task, 5);
    expect(task.done).toEqual([3]);
  });

  it('summarises submitted and missing students from the roster', () => {
    const roster = parseRoster('1 가\n2 나\n3 다');
    const { submitted, missing, total } = submissionSummary(
      { id: 't', name: '', done: [2] },
      roster,
    );
    expect(submitted.map((s) => s.name)).toEqual(['나']);
    expect(missing.map((s) => s.name)).toEqual(['가', '다']);
    expect(total).toBe(3);
  });

  it('drops submissions of students removed from the roster', () => {
    const state = createDefaultState();
    state.tasks[0].done = [1, 2, 25];
    applyRoster(state, parseRoster('1 가\n2 나'));
    expect(state.tasks[0].done).toEqual([1, 2]);
  });
});

describe('currentRowIndex', () => {
  const rows = createDefaultState().rows;
  // 2026-12-04는 금요일
  const at = (h: number, m: number) => new Date(2026, 11, 4, h, m);

  it('finds the period in progress', () => {
    expect(currentRowIndex(rows, at(8, 45))).toBe(0); // 조회
    expect(currentRowIndex(rows, at(9, 49))).toBe(1); // 1교시
    expect(currentRowIndex(rows, at(12, 30))).toBe(5); // 점심
    expect(currentRowIndex(rows, at(14, 49))).toBe(7); // 6교시
  });

  it('returns -1 outside school hours and on weekends', () => {
    expect(currentRowIndex(rows, at(7, 0))).toBe(-1);
    expect(currentRowIndex(rows, at(14, 50))).toBe(-1);
    expect(currentRowIndex(rows, new Date(2026, 11, 5, 10, 0))).toBe(-1); // 토요일
  });
});

describe('storage', () => {
  it('round-trips state through storage', () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    };
    const state = createDefaultState();
    state.timetable[1][0] = '국어';
    saveState(storage, state);
    expect(mem.has(STORAGE_KEY)).toBe(true);
    expect(loadState(storage).timetable[1][0]).toBe('국어');
  });

  it('falls back to defaults for broken or missing data', () => {
    expect(parseState('{not json')).toBeNull();
    expect(parseState('{"rows":[]}')).toBeNull();
    expect(loadState(undefined).rows).toHaveLength(8);
  });
});
