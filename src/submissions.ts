import { submissionSummary, toggleSubmission, type DashboardState } from './state';
import { esc } from './dom';

export interface SubmissionEls {
  taskSel: HTMLSelectElement;
  grid: HTMLElement;
  stat: HTMLElement;
  missing: HTMLElement;
}

export function currentTask(state: DashboardState) {
  return state.tasks.find((t) => t.id === state.current);
}

export function renderTaskOptions(els: SubmissionEls, state: DashboardState) {
  els.taskSel.innerHTML = state.tasks
    .map(
      (t) =>
        `<option value="${esc(t.id)}" ${t.id === state.current ? 'selected' : ''}>${esc(t.name)}</option>`,
    )
    .join('');
  renderGrid(els, state);
}

export function renderGrid(els: SubmissionEls, state: DashboardState) {
  const task = currentTask(state);
  const empty = (msg: string) => {
    els.grid.innerHTML = `<div class="empty">${msg}</div>`;
    els.stat.innerHTML = '';
    els.missing.innerHTML = '';
  };
  if (!task) return empty('"+ 과제"를 눌러 과제를 추가하세요.');
  if (!state.roster.length) return empty('"명렬표"를 눌러 학생 명단을 입력하세요.');

  const done = new Set(task.done);
  els.grid.innerHTML = state.roster
    .map(
      (s) =>
        `<div class="st ${done.has(s.no) ? 'done' : ''}" role="button" tabindex="0" aria-pressed="${done.has(s.no)}" data-no="${esc(s.no)}"><small>${esc(s.no)}번</small>${esc(s.name)}</div>`,
    )
    .join('');
  const { submitted, missing, total } = submissionSummary(task, state.roster);
  const pct = total ? (submitted.length / total) * 100 : 0;
  els.stat.innerHTML = `<span>제출 <b>${submitted.length}</b> / ${total}</span><span class="meter"><i style="width:${pct}%"></i></span><span>미제출 <b class="no">${missing.length}</b></span>`;
  els.missing.innerHTML = missing.length
    ? `<b>미제출:</b> ${missing.map((s) => `${esc(s.no)} ${esc(s.name)}`).join(', ')}`
    : '모두 제출했어요.';
}

export function bindGrid(els: SubmissionEls, state: DashboardState, save: () => void) {
  const toggle = (el: HTMLElement) => {
    const task = currentTask(state);
    if (!task) return;
    const no = Number(el.dataset.no);
    toggleSubmission(task, no);
    save();
    renderGrid(els, state);
    return no;
  };
  els.grid.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.st');
    if (el) toggle(el);
  });
  els.grid.addEventListener('keydown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.st');
    if (!el || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    const no = toggle(el);
    els.grid.querySelector<HTMLElement>(`.st[data-no="${no}"]`)?.focus();
  });
}
