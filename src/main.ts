import './style.css';
import {
  BROKEN_KEY,
  clearStorage,
  createDefaultState,
  loadState,
  parseState,
  rescueBroken,
  saveState,
  uid,
  type DashboardState,
} from './state';
import { byId } from './dom';
import { bindRoster } from './roster';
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
let broken = rescueBroken(storage);
const state: DashboardState = loadState(storage);
const save = () => {
  // 손상된 원본을 옮겨 두지 못했다면, 선생님이 처리할 때까지 덮어쓰지 않는다.
  const saved = !(broken && !broken.kept) && saveState(storage, state);
  byId('saveNotice').hidden = saved;
};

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
bindRoster(state, () => {
  save();
  renderGrid(els, state);
});

/* 백업 */
function download(text: string, suffix = '') {
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `학급대시보드_${new Date().toISOString().slice(0, 10)}${suffix}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
byId('exportBtn').addEventListener('click', () => download(JSON.stringify(state, null, 2)));
const importFile = byId<HTMLInputElement>('importFile');
byId('importBtn').addEventListener('click', () => importFile.click());
importFile.addEventListener('change', async () => {
  const f = importFile.files?.[0];
  if (!f) return;
  const next = parseState(await f.text());
  importFile.value = '';
  if (!next) {
    alert('백업 파일을 읽을 수 없어요. 지금 데이터는 그대로 있습니다.');
    return;
  }
  const summary = `학생 ${next.roster.length}명, 과제 ${next.tasks.length}개`;
  if (!confirm(`백업(${summary})을 불러올까요?\n지금 화면의 데이터는 모두 백업 내용으로 바뀝니다.`))
    return;
  Object.assign(state, next);
  save();
  renderAll();
});

/* 손상된 저장값 */
byId('brokenNotice').hidden = !broken;
byId('brokenSave').addEventListener('click', () => {
  if (broken) download(broken.raw, '_손상');
});
byId('brokenClear').addEventListener('click', () => {
  if (!confirm('손상된 원본을 지울까요? 되돌릴 수 없습니다.')) return;
  // 옮겨 두지 못한 원본은 STORAGE_KEY에 있으며, 아래 save()가 지금 화면으로 덮어쓴다.
  if (broken?.kept) storage?.removeItem(BROKEN_KEY);
  broken = null;
  byId('brokenNotice').hidden = true;
  save();
});

/* 공용 PC */
byId('clearBtn').addEventListener('click', () => {
  if (
    !confirm(
      '이 PC의 브라우저에 저장된 명단, 과제, 시간표를 모두 지울까요?\n필요하면 먼저 "백업 저장"을 눌러 주세요.',
    )
  )
    return;
  clearStorage(storage);
  broken = null;
  byId('brokenNotice').hidden = true;
  byId('saveNotice').hidden = true;
  Object.assign(state, createDefaultState());
  renderAll();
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
