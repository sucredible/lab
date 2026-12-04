import './style.css';
import {
  applyRoster,
  formatRoster,
  loadState,
  parseRoster,
  parseState,
  saveState,
  uid,
  type DashboardState,
} from './state';
import { byId } from './dom';
import { bindTimetable, renderTimetable } from './timetable';
import {
  bindGrid,
  currentTask,
  renderGrid,
  renderTaskOptions,
  type SubmissionEls,
} from './submissions';

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();

// 핸들러들이 같은 객체를 계속 참조하도록, 백업을 불러올 때는 내용만 바꿔 끼운다.
const state: DashboardState = loadState(storage);
const save = () => saveState(storage, state);

const table = byId<HTMLTableElement>('tt');
const title = byId('title');
const els: SubmissionEls = {
  taskSel: byId<HTMLSelectElement>('taskSel'),
  grid: byId('grid'),
  stat: byId('stat'),
  missing: byId('missing'),
};

function renderAll() {
  title.textContent = state.title || '우리 반 대시보드';
  byId('today').textContent = new Date().toLocaleDateString('ko-KR', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  renderTimetable(table, state);
  renderTaskOptions(els, state);
}

bindTimetable(table, state, save);
bindGrid(els, state, save);

/* 과제 */
els.taskSel.addEventListener('change', () => {
  state.current = els.taskSel.value;
  save();
  renderGrid(els, state);
});
byId('addTask').addEventListener('click', () => {
  const name = prompt('과제 이름', '')?.trim();
  if (!name) return;
  const t = { id: uid(), name, done: [] };
  state.tasks.unshift(t);
  state.current = t.id;
  save();
  renderTaskOptions(els, state);
});
byId('renameTask').addEventListener('click', () => {
  const t = currentTask(state);
  if (!t) return;
  const name = prompt('새 이름', t.name)?.trim();
  if (!name) return;
  t.name = name;
  save();
  renderTaskOptions(els, state);
});
byId('delTask').addEventListener('click', () => {
  const t = currentTask(state);
  if (!t || !confirm(`"${t.name}" 과제를 삭제할까요?`)) return;
  state.tasks = state.tasks.filter((x) => x !== t);
  state.current = state.tasks[0]?.id ?? null;
  save();
  renderTaskOptions(els, state);
});

/* 명렬표 */
const dlg = byId<HTMLDialogElement>('rosterDlg');
const rosterText = byId<HTMLTextAreaElement>('rosterText');
byId('rosterBtn').addEventListener('click', () => {
  rosterText.value = formatRoster(state.roster);
  dlg.showModal();
});
dlg.addEventListener('close', () => {
  if (dlg.returnValue !== 'save') return;
  applyRoster(state, parseRoster(rosterText.value));
  save();
  renderGrid(els, state);
});

/* 백업 */
byId('exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `학급대시보드_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});
const importFile = byId<HTMLInputElement>('importFile');
byId('importBtn').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', async () => {
  const f = importFile.files?.[0];
  if (!f) return;
  const next = parseState(await f.text());
  if (next) {
    Object.assign(state, next);
    save();
    renderAll();
  } else {
    alert('백업 파일을 읽을 수 없어요.');
  }
  importFile.value = '';
});

/* 제목 */
title.addEventListener('input', () => {
  state.title = (title.textContent ?? '').trim();
  save();
});
title.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    title.blur();
  }
});

renderAll();
setInterval(() => {
  if (!table.contains(document.activeElement)) renderTimetable(table, state);
}, 60_000);
