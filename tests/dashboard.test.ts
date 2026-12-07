import { beforeEach, describe, expect, it } from 'vitest';
import { createDefaultState } from '../src/state';
import { bindGrid, renderGrid, type SubmissionEls } from '../src/submissions';
import { renderTimetable } from '../src/timetable';

describe('submission grid', () => {
  let els: SubmissionEls;
  beforeEach(() => {
    document.body.innerHTML =
      '<select id="s"></select><div id="g"></div><div id="st"></div><div id="m"></div>';
    els = {
      taskSel: document.getElementById('s') as HTMLSelectElement,
      grid: document.getElementById('g')!,
      stat: document.getElementById('st')!,
      missing: document.getElementById('m')!,
    };
  });

  it('marks a student submitted when their name is clicked', () => {
    const state = createDefaultState();
    let saves = 0;
    renderGrid(els, state);
    bindGrid(els, state, () => saves++);

    els.grid.querySelector<HTMLElement>('[data-no="3"]')!.click();

    expect(state.tasks[0].done).toEqual([3]);
    expect(els.grid.querySelector('[data-no="3"]')!.classList.contains('done')).toBe(true);
    expect(els.stat.textContent).toContain('제출 1 / 25');
    expect(els.missing.textContent).not.toContain('학생3,');
    expect(saves).toBe(1);
  });
});

describe('timetable', () => {
  it('renders 8 rows by 5 weekdays and highlights the current period', () => {
    const table = document.createElement('table');
    renderTimetable(table, createDefaultState(), new Date(2026, 11, 4, 10, 0)); // 금 2교시
    expect(table.querySelectorAll('tbody tr')).toHaveLength(8);
    expect(table.querySelectorAll('tbody tr:first-child td')).toHaveLength(5);
    expect(table.querySelector('tr.now th')!.textContent).toContain('2교시');
    expect(table.querySelector('thead th.today')!.textContent).toBe('금');
  });
});
