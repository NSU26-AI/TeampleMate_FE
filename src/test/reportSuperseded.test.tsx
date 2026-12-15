// 7-2 리포트가 새 버전으로 대체(SUPERSEDED)됐을 때의 동작 테스트(실서버 모드).
// BE 사실(직접 확인): ReportConfirmService.get 은 상태 필터 없이 조회해서 옛 버전도 200 으로 내려오고,
// 옛 버전에서 설명 저장·확인(A083·A084)을 하면 requireChangeable 이 409 INVALID_STATE 로 거절해요.
// 그래서 FE 가 미리 안내하고 버튼을 막고, 옛 id 를 "기억"하지 않아야 방 홈 띠가 새 리포트로 이어져요.
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/client', async (importOriginal) => ({ ...(await importOriginal<typeof import('../api/client')>()), USE_MOCK: false }));

import { api } from '../api/endpoints';
import type * as T from '../api/types';
import { rememberReportId, recalledReportId } from '../lib/reportMemory';
import { ReportRoute } from '../screens/Wrapup';
import { renderScreen } from './render';

const member = {
  memberId: '11', nickname: '민영', initialTaskIds: [], receivedTaskIds: [], completedOnTimeTaskIds: [], completedLateTaskIds: [],
  handedOverTaskIds: [], attendedMeetings: 1, totalMeetings: 1, explanation: null, confirmed: false,
} as unknown as T.ReportMember;
const report = (id: string, status: string): T.Report => ({
  id, version: 1, contentHash: 'h', status, courseName: '과목', teamName: '팀', periodStart: '2026-09-01', periodEnd: '2026-12-15',
  snapshotAt: '2026-12-16T00:00:00Z', members: [member], pdfFileId: null,
});

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  vi.spyOn(api, 'members').mockResolvedValue([{ id: '11', nickname: '민영', status: 'ACTIVE', role: 'OWNER' } as T.Member]);
});

describe('7-2 대체된(SUPERSEDED) 리포트', () => {
  it('새 버전 안내를 보이고 내 항목 확인 버튼을 막아요', async () => {
    vi.spyOn(api, 'report').mockResolvedValue(report('5', 'SUPERSEDED'));
    renderScreen(<ReportRoute roomId="1" reportId="5" />);
    expect(await screen.findByText(/새 버전이 만들어졌어요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '내 항목 확인하기' })).toBeDisabled();
  });

  it('현재 버전이면 안내 없이 확인할 수 있고 id 를 기억해요', async () => {
    vi.spyOn(api, 'report').mockResolvedValue(report('7', 'CURRENT'));
    renderScreen(<ReportRoute roomId="1" reportId="7" />);
    const btn = await screen.findByRole('button', { name: '내 항목 확인하기' });
    expect(btn).toBeEnabled();
    expect(screen.queryByText(/새 버전이 만들어졌어요/)).toBeNull();
    await waitFor(() => expect(recalledReportId('1')).toBe('7'));
  });

  it('옛 버전을 열어도 기억해 둔 새 id 를 덮어쓰지 않아요', async () => {
    rememberReportId('1', '8');
    vi.spyOn(api, 'report').mockResolvedValue(report('5', 'SUPERSEDED'));
    renderScreen(<ReportRoute roomId="1" reportId="5" />);
    await screen.findByText(/새 버전이 만들어졌어요/);
    expect(recalledReportId('1')).toBe('8');
  });

  it('기억해 둔 id 자체가 대체된 버전이면 기억을 지워요(방 홈 띠가 낡은 리포트로 가지 않게)', async () => {
    rememberReportId('1', '5');
    vi.spyOn(api, 'report').mockResolvedValue(report('5', 'SUPERSEDED'));
    renderScreen(<ReportRoute roomId="1" reportId="5" />);
    await screen.findByText(/새 버전이 만들어졌어요/);
    await waitFor(() => expect(recalledReportId('1')).toBeNull());
  });
});
