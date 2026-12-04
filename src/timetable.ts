import { DAYS, currentRowIndex, weekdayIndex, type DashboardState } from './state';
import { esc } from './dom';

export function renderTimetable(table: HTMLTableElement, state: DashboardState, now = new Date()) {
  const day = weekdayIndex(now);
  const nowRow = currentRowIndex(state.rows, now);
  const head = DAYS.map((d, i) => `<th class="${i === day ? 'today' : ''}">${d}</th>`).join('');
  const body = state.rows
    .map((r, ri) => {
      const cells = DAYS.map(
        (_, di) =>
          `<td class="${di === day ? 'today' : ''}"><div contenteditable spellcheck="false" data-r="${ri}" data-d="${di}">${esc(state.timetable[ri]?.[di] ?? '')}</div></td>`,
      ).join('');
      return `<tr class="${ri === nowRow ? 'now' : ''}"><th class="row"><span contenteditable data-r="${ri}" data-k="label">${esc(r.label)}</span><span class="time" contenteditable data-r="${ri}" data-k="time">${esc(r.time)}</span></th>${cells}</tr>`;
    })
    .join('');
  table.innerHTML = `<thead><tr><th class="row"></th>${head}</tr></thead><tbody>${body}</tbody>`;
}

export function bindTimetable(table: HTMLTableElement, state: DashboardState, save: () => void) {
  table.addEventListener('input', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[contenteditable]');
    if (!el) return;
    const r = Number(el.dataset.r);
    const value = (el.textContent ?? '').trim();
    const key = el.dataset.k;
    if (key === 'label' || key === 'time') state.rows[r][key] = value;
    else state.timetable[r][Number(el.dataset.d)] = value;
    save();
  });
  table.addEventListener('focusout', () => {
    setTimeout(() => {
      if (!table.contains(document.activeElement)) renderTimetable(table, state);
    });
  });
  table.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      (e.target as HTMLElement).blur();
    }
  });
}
