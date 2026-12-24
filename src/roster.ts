import {
  applyRoster,
  formatRoster,
  parseRoster,
  planRoster,
  type DashboardState,
  type RosterPlan,
  type Student,
} from './state';
import { byId } from './dom';

function describe(plan: RosterPlan, roster: Student[]): string {
  const parts: string[] = [];
  if (!roster.length) parts.push('명렬표가 비어 있습니다. 저장하면 학생 명단이 모두 지워집니다.');
  if (plan.dropped.length) {
    const names = plan.dropped.map((s) => `${s.no} ${s.name}`).join(', ');
    parts.push(`새 명단에 없어 제출 기록이 지워질 학생: ${names}`);
  }
  if (plan.renamed.length) {
    const names = plan.renamed.map((r) => `${r.no}번 ${r.before} → ${r.after}`).join(', ');
    parts.push(
      `이름이 바뀐 번호: ${names}\n같은 학생이면 제출 기록을 그대로 두고, 다른 학생이면 지웁니다.`,
    );
  }
  return parts.join('\n\n');
}

/** 명렬표 대화상자. 제출 기록이 지워지거나 주인이 애매하면 저장 전에 한 번 더 묻는다. */
export function bindRoster(state: DashboardState, onSaved: () => void) {
  const dlg = byId<HTMLDialogElement>('rosterDlg');
  const text = byId<HTMLTextAreaElement>('rosterText');
  const check = byId<HTMLDialogElement>('rosterCheckDlg');
  const other = byId<HTMLButtonElement>('rosterOther');
  const keep = byId<HTMLButtonElement>('rosterKeep');

  const open = (d: HTMLDialogElement) => {
    d.returnValue = '';
    d.showModal();
  };
  const apply = (keepRenamed: boolean) => {
    applyRoster(state, parseRoster(text.value), keepRenamed);
    onSaved();
  };

  byId('rosterBtn').addEventListener('click', () => {
    text.value = formatRoster(state.roster);
    open(dlg);
  });
  dlg.addEventListener('close', () => {
    if (dlg.returnValue !== 'save') return;
    const roster = parseRoster(text.value);
    const plan = planRoster(state, roster);
    const message = roster.length || state.roster.length ? describe(plan, roster) : '';
    if (!message) return apply(true);
    byId('rosterCheckText').textContent = message;
    other.hidden = !plan.renamed.length;
    keep.textContent = plan.renamed.length ? '같은 학생 (기록 유지)' : '저장';
    open(check);
  });
  check.addEventListener('close', () => {
    if (check.returnValue === 'keep') apply(true);
    else if (check.returnValue === 'other') apply(false);
    else open(dlg); // 고치던 내용을 그대로 두고 돌아간다
  });
}
