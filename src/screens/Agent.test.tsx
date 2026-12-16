// 6-5·6-5b·6-6 화면 테스트. 시연 모드(USE_MOCK)로 그리되, 실제 BE 응답 모양(MessageKind=VOTE, TraceResponse 등)을
// 훅 덮어쓰기(overrides)로 흉내 내서 "live에서 깨지던 부분"이 고쳐졌는지 확인해요.
import { fireEvent, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as T from '../api/types';
import { ApiError } from '../api/client';
import { db } from '../mocks/db';
import { renderScreen } from '../test/render';

// vi.mock은 파일 맨 위로 끌어올려지므로, 테스트마다 바꾸는 값은 vi.hoisted로 같이 끌어올려요.
const o = vi.hoisted(() => ({
  members: undefined as T.Member[] | undefined,
  messages: undefined as T.Message[] | undefined,
  privateMessages: undefined as T.Message[] | undefined,
  complaints: undefined as T.Complaint[] | undefined,
  trace: undefined as T.Trace | undefined,
  castFails: false,
  demo: undefined as { fails?: boolean; result?: T.DemoResult } | undefined,
  demoNext: undefined as { result: T.DemoNextResult } | undefined,
  // 데모 방이 아닌 경우를 흉내 내는 스위치
  notDemo: false,
  approvalIds: [] as Array<string | null>,
  // 팔로업 답장 테스트: 보낸 요청 기록, 이 ID로 답하면 403(내게 온 질문이 아님)
  sent: [] as Array<{ text: string; replyToMessageId?: string }>,
  forbiddenReplyIds: [] as string[],
}));

vi.mock('../data/hooks', async (importOriginal) => {
  const real = await importOriginal<typeof import('../data/hooks')>();
  // 진짜 훅은 항상 먼저 불러요(훅 호출 순서 유지). 덮어쓸 값이 있을 때만 data를 바꿔요.
  const withData = <R extends { data: unknown }>(r: R, d: unknown) => (d === undefined ? r : { ...r, data: d });
  return {
    ...real,
    useRoom: (id: string) => {
      const r = real.useRoom(id);
      return o.notDemo && r.data ? { ...r, data: { ...r.data, isDemo: false } } : r;
    },
    useDemoNext: (id: string) => {
      const r = real.useDemoNext(id);
      if (!o.demoNext) return r;
      return { ...r, mutate: (_v: unknown, opts?: { onSuccess?: (x: T.DemoNextResult) => void }) => opts?.onSuccess?.(o.demoNext!.result) };
    },
    useMembers: (id: string) => withData(real.useMembers(id), o.members),
    useMessages: (id: string) => withData(real.useMessages(id), o.messages),
    usePrivateMessages: (id: string) => withData(real.usePrivateMessages(id), o.privateMessages),
    useMyComplaints: (id: string) => withData(real.useMyComplaints(id), o.complaints),
    useTrace: (id: string, m: string | null) => withData(real.useTrace(id, m), o.trace),
    useApproval: (id: string, a: string | null) => {
      o.approvalIds.push(a);
      return real.useApproval(id, a);
    },
    useSendMessage: (id: string) => {
      const r = real.useSendMessage(id);
      if (o.forbiddenReplyIds.length === 0) return r;
      return {
        ...r,
        mutateAsync: async (b: { text: string; replyToMessageId?: string }) => {
          o.sent.push(b);
          if (b.replyToMessageId && o.forbiddenReplyIds.includes(b.replyToMessageId)) throw new ApiError(403, { code: 'FORBIDDEN', message: '내 질문이 아니에요.' });
          return {} as never;
        },
      };
    },
    useCastBallot: (id: string) => {
      const r = real.useCastBallot(id);
      if (!o.castFails) return r;
      return { ...r, mutate: (_v: unknown, opts?: { onError?: (e: Error) => void }) => opts?.onError?.(new ApiError(409, { code: 'VOTE_CLOSED', message: '이미 마감된 투표예요.' })) };
    },
    useDemoAdvance: (id: string) => {
      const r = real.useDemoAdvance(id);
      if (!o.demo) return r;
      return {
        ...r,
        mutate: (_d: number, opts?: { onSuccess?: (x: T.DemoResult) => void; onError?: (e: Error) => void }) =>
          o.demo!.fails ? opts?.onError?.(new ApiError(403, { code: 'FORBIDDEN', message: '방장만 할 수 있어요.' })) : opts?.onSuccess?.(o.demo!.result!),
      };
    },
  };
});

// 모킹 뒤에 불러와야 덮어쓴 훅이 쓰여요.
const { AgentPrivate, AgentRoom } = await import('./Agent');

const baseMsg = (over: Partial<T.Message>): T.Message => ({
  id: 'x', roomId: 'r1', sequence: '1', senderKind: 'AGENT', senderMemberId: null, kind: 'VOTE', body: '본문', createdAt: '2026-11-26T10:16:00+09:00',
  voteId: null, assignmentOfferId: null, approvalId: null, traceAvailable: false, ...over,
});

beforeEach(() => {
  o.members = o.messages = o.privateMessages = o.complaints = o.trace = o.demo = o.demoNext = undefined;
  o.notDemo = false;
  o.castFails = false;
  o.approvalIds = [];
  o.sent = [];
  o.forbiddenReplyIds = [];
  window.location.hash = '#/start';
});

describe('6-5 투표 카드 칩 (BE 메시지 kind는 VOTE뿐)', () => {
  beforeEach(() => {
    o.messages = [
      baseMsg({ id: 'a', sequence: '1', kind: 'VOTE', voteId: 'v1', body: '재배분 투표를 열었어요.' }),
      baseMsg({ id: 'b', sequence: '2', kind: 'VOTE', voteId: 'v2', body: '규칙을 정해 볼까요?', createdAt: '2026-11-27T21:00:00+09:00' }),
    ];
  });

  it('재배분 투표 카드에는 "재배분 투표" 칩이, 규칙 투표 카드에는 "규칙 제안"과 "검토 에이전트 통과" 칩이 떠요', async () => {
    renderScreen(<AgentRoom roomId="r1" />);
    expect(await screen.findByText('재배분 투표')).toBeInTheDocument();
    expect(screen.getByText('규칙 제안')).toBeInTheDocument();
    // 검토 통과 칩은 규칙 카드에만 한 번.
    expect(screen.getAllByText('검토 에이전트 통과')).toHaveLength(1);
  });

  it('규칙 제안 카드에는 익명성 안내가 항상 떠요(live에서도 고정 문구)', async () => {
    renderScreen(<AgentRoom roomId="r1" />);
    expect(await screen.findByText('팀 전체 데이터로 만든 제안이에요. 작성자는 표시되지 않아요.')).toBeInTheDocument();
  });

  it('마감이 오늘이 아니면 날짜를 같이 보여요', async () => {
    // mock의 "지금"은 11/26이에요. v1은 11/26 23:59(오늘), v2는 규칙이라 마감 문구가 없고, 아래에서 재배분 투표의 마감을 내일로 바꿔요.
    const v1 = db.votes[0];
    const saved = v1.closesAt;
    v1.closesAt = '2026-11-28T18:41:00+09:00';
    try {
      renderScreen(<AgentRoom roomId="r1" />);
      expect(await screen.findByText(/11\/28 \(토\) 18:41 마감/)).toBeInTheDocument();
    } finally {
      v1.closesAt = saved;
    }
  });
});

describe('6-5 투표 실패 알림', () => {
  it('투표가 실패하면 이유를 화면에 알려요(조용히 사라지지 않아요)', async () => {
    o.castFails = true;
    renderScreen(<AgentRoom roomId="r1" />);
    const opt = await screen.findByRole('button', { name: /마감을 12\/1\(화\)로 미루기/ });
    fireEvent.click(opt);
    expect(await screen.findByText('이미 마감된 투표예요.')).toBeInTheDocument();
  });
});

describe('6-5 데모 시간 이동 버튼', () => {
  it('데모 방의 방장에게만 보여요 (A089는 방장만 가능)', async () => {
    renderScreen(<AgentRoom roomId="r1" />); // mock의 나(m1)는 OWNER
    expect(await screen.findByRole('button', { name: /3일 뒤로/ })).toBeInTheDocument();
  });

  it('방장이 아니면 안 보여요', async () => {
    o.members = db.members.r1.map((m) => ({ ...m, role: m.id === 'm1' ? 'MEMBER' : 'OWNER' }) as T.Member);
    renderScreen(<AgentRoom roomId="r1" />);
    await screen.findByText(/팀원 3/);
    expect(screen.queryByRole('button', { name: /3일 뒤로/ })).not.toBeInTheDocument();
  });

  it('성공하면 이동한 시각과 실행된 트리거 수를 알려요', async () => {
    o.demo = { result: { roomNow: '2026-11-29T10:20:00+09:00', triggerCount: 2, runIds: ['1', '2'] } };
    renderScreen(<AgentRoom roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /3일 뒤로/ }));
    expect(await screen.findByText(/11\/29 \(일\) 10:20/)).toBeInTheDocument();
    expect(screen.getByText(/2건/)).toBeInTheDocument();
  });

  it('실패하면 이유를 알려요', async () => {
    o.demo = { fails: true };
    renderScreen(<AgentRoom roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /3일 뒤로/ }));
    expect(await screen.findByText('방장만 할 수 있어요.')).toBeInTheDocument();
  });
});

describe('6-5 데모 "다음 상황으로" 버튼', () => {
  const result = (eventKind: T.DemoNextResult['eventKind']): { result: T.DemoNextResult } => ({
    result: { roomNow: '2026-11-29T10:20:00+09:00', triggerCount: 3, runIds: ['1'], eventKind },
  });

  it('데모 방의 방장에게 보이고, 누르면 이동한 상황과 시각, 실행 건수를 알려요', async () => {
    o.demoNext = result('VOTE_CLOSE');
    renderScreen(<AgentRoom roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /다음 상황으로/ }));
    expect(await screen.findByText(/투표 마감 시각\(.*11\/29 \(일\) 10:20\)으로 이동했어요/)).toBeInTheDocument();
    expect(screen.getByText(/에이전트가 3건 실행됐어요/)).toBeInTheDocument();
  });

  it.each([
    ['TASK_DUE_SOON', /할 일 마감 이틀 전\(/],
    ['TASK_OVERDUE', /할 일 마감 시각\(/],
    ['TASK_RISKY', /에이전트가 위험한 할 일을 확인할 시각\(/],
    ['SCHEDULED_CHECK', /정기 점검 시각\(/],
  ] as const)('%s는 상황에 맞는 문구로 알려요', async (kind, text) => {
    o.demoNext = result(kind);
    renderScreen(<AgentRoom roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /다음 상황으로/ }));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('방장이 아니면 안 보여요', async () => {
    o.members = db.members.r1.map((m) => ({ ...m, role: m.id === 'm1' ? 'MEMBER' : 'OWNER' }) as T.Member);
    renderScreen(<AgentRoom roomId="r1" />);
    await screen.findByText(/팀원 3/);
    expect(screen.queryByRole('button', { name: /다음 상황으로/ })).not.toBeInTheDocument();
  });

  it('데모 방이 아니면 안 보여요', async () => {
    o.notDemo = true;
    renderScreen(<AgentRoom roomId="r1" />);
    await screen.findByText(/팀원 3/);
    expect(screen.queryByRole('button', { name: /다음 상황으로/ })).not.toBeInTheDocument();
  });

  it('건너뛸 예정이 없으면(eventKind null) 안내만 보여요', async () => {
    o.demoNext = result(null);
    renderScreen(<AgentRoom roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /다음 상황으로/ }));
    expect(await screen.findByText('지금은 건너뛸 예정된 상황이 없어요.')).toBeInTheDocument();
    expect(screen.queryByText('옮기지 못했어요')).not.toBeInTheDocument();
  });
});

describe('6-5 → 6-6 진입점', () => {
  it('"1:1 대화" 버튼이 에이전트 1:1 화면(/rooms/:id/agent/private)으로 가요', async () => {
    renderScreen(<AgentRoom roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /1:1 대화/ }));
    expect(window.location.hash).toBe('#/rooms/r1/agent/private');
  });
});

describe('6-5 판단 기록 링크', () => {
  it('traceAvailable이 false인 메시지(규칙 투표 등)에는 "판단 기록" 링크가 없어요', async () => {
    o.messages = [baseMsg({ id: 'b', kind: 'VOTE', voteId: 'v2', traceAvailable: false })];
    renderScreen(<AgentRoom roomId="r1" />);
    await screen.findByText('규칙 제안');
    expect(screen.queryByRole('button', { name: /판단 기록/ })).not.toBeInTheDocument();
  });
});

describe('6-5b 판단 기록 시트', () => {
  const trace: T.Trace = {
    trigger: 'REPLY',
    steps: [
      { sequence: 1, tool: 'get_task_status', reasonSummary: '반려된 일이 있는지 봤어요', resultSummary: '성공' },
      { sequence: 2, tool: 'send_message', reasonSummary: '팔로업을 보내려 했어요', resultSummary: '거절: FOLLOWUP_LIMIT' },
    ],
    finalAction: '추가 행동 없음',
    review: { passed: false, reasonCategory: 'TARGETING' },
  };
  const open = async () => {
    o.messages = [baseMsg({ id: 'f', kind: 'FOLLOWUP', body: '민영님, 진행은 어때요?', traceAvailable: true, createdAt: '2026-11-27T21:00:00+09:00' })];
    o.trace = trace;
    renderScreen(<AgentRoom roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /판단 기록/ }));
    return await screen.findByText('get_task_status');
  };

  it('거절된 단계만 실패로 표시해요(reasonSummary 글자가 "반려"여도 성공이면 실패 아님)', async () => {
    const first = (await open()).closest('li')!;
    const second = screen.getByText('send_message').closest('li')!;
    expect(first.className).not.toMatch(/warn/);
    expect(second.className).toMatch(/warn/);
    expect(within(second).getByText(/거절: FOLLOWUP_LIMIT/)).toBeInTheDocument();
  });

  it('부제에 trigger 한국어 라벨과 메시지 시각이, 끝에 최종 행동이 보여요', async () => {
    await open();
    expect(screen.getByText('팀원 답장 · 11/27 21:00 · 에이전트가 거친 순서예요')).toBeInTheDocument();
    expect(screen.getByText(/최종 행동/)).toBeInTheDocument();
    expect(screen.getByText(/추가 행동 없음/)).toBeInTheDocument();
  });

  it('검토 결과가 있으면 통과/실패와 이유를 보여요', async () => {
    await open();
    expect(screen.getByText(/검토 에이전트/)).toBeInTheDocument();
    expect(screen.getByText(/특정 팀원을 지목해요/)).toBeInTheDocument();
  });

  it('검토 결과가 없으면(review=null) 검토 줄을 만들지 않아요', async () => {
    o.messages = [baseMsg({ id: 'f', kind: 'FOLLOWUP', body: '민영님…', traceAvailable: true })];
    o.trace = { ...trace, review: null };
    renderScreen(<AgentRoom roomId="r1" />);
    fireEvent.click(await screen.findByRole('button', { name: /판단 기록/ }));
    await screen.findByText('get_task_status');
    expect(screen.queryByText(/특정 팀원을 지목해요/)).not.toBeInTheDocument();
    expect(screen.queryByText(/검토 결과/)).not.toBeInTheDocument();
  });
});

describe('6-6 내 고충 상태 (A074)', () => {
  it('상태 칩과 설명을 보여주고, 원문은 어디에도 없어요', async () => {
    o.complaints = [{ id: 'c1', category: 'UNVERIFIABLE', status: 'UNVERIFIED', mySummary: null, approvalId: null, resultVoteId: null, nextCheckAt: null }];
    renderScreen(<AgentPrivate roomId="r1" />);
    expect(await screen.findByText('확인 불가')).toBeInTheDocument();
    expect(screen.getByText(/팀에는 꺼내지 않아요/)).toBeInTheDocument();
    expect(screen.getByText('데이터로 확인 불가')).toBeInTheDocument();
  });

  it('고충이 없으면 상태 영역을 만들지 않아요', async () => {
    o.complaints = [];
    renderScreen(<AgentPrivate roomId="r1" />);
    await screen.findByText(/나와 에이전트만 볼 수 있어요/);
    expect(screen.queryByText('내 고충 상태')).not.toBeInTheDocument();
  });
});

describe('6-6 게시 전 확인 카드', () => {
  const card = (id: string, approvalId: string, seq: string) => baseMsg({ id, sequence: seq, kind: 'APPROVAL_CARD', approvalId, body: `확인 ${approvalId}` });

  it('A074에 approvalId가 있으면 그것을, 없으면 가장 최근 확인 카드를 써요(가장 오래된 것 아님)', async () => {
    o.privateMessages = [card('p1', 'old', '1'), card('p2', 'new', '2')];
    o.complaints = [];
    renderScreen(<AgentPrivate roomId="r1" />);
    await screen.findByText('이렇게 팀에 올릴게요. 괜찮아요?');
    expect(o.approvalIds.at(-1)).toBe('new');
  });

  it('A074의 approvalId가 우선이에요', async () => {
    o.privateMessages = [card('p1', 'old', '1'), card('p2', 'new', '2')];
    o.complaints = [{ id: 'c1', category: 'ATTENDANCE', status: 'AWAITING_APPROVAL', mySummary: null, approvalId: 'fromComplaint', resultVoteId: null, nextCheckAt: null }];
    renderScreen(<AgentPrivate roomId="r1" />);
    await screen.findByText('내 고충 상태');
    expect(o.approvalIds.at(-1)).toBe('fromComplaint');
  });

  it('게시 시각은 방 설정 시각(complaintBatchTime)이고, 응답 기한은 따로 알려요', async () => {
    renderScreen(<AgentPrivate roomId="r1" />); // mock: 지금 11/26 10:20, 처리 시각 21:00, 응답 기한 11/27 21:00
    expect(await screen.findByText(/승인하면 오늘 21:00에 이름 없이/)).toBeInTheDocument();
    expect(screen.getByText(/11\/27 \(금\) 21:00까지 답해 주세요/)).toBeInTheDocument();
  });
});

describe('6-6 판단 기록 링크', () => {
  it('traceAvailable이 true인 1:1 메시지에만 링크가 있어요', async () => {
    o.privateMessages = [
      baseMsg({ id: 'p1', sequence: '1', kind: 'PRIVATE_REPLY', body: '링크 있음', traceAvailable: true }),
      baseMsg({ id: 'p2', sequence: '2', kind: 'PRIVATE_REPLY', body: '링크 없음', traceAvailable: false }),
    ];
    renderScreen(<AgentPrivate roomId="r1" />);
    await screen.findByText('링크 있음');
    expect(screen.getAllByRole('button', { name: /판단 기록/ })).toHaveLength(1);
  });
});


describe('6-5 팔로업 답장 연결', () => {
  // BE는 메시지에 "누구에게 간 질문인지"를 주지 않고, 대상이 아닌 사람이 답하면 403(저장 안 함)이에요.
  // 닉네임 접두로 추정하던 방식은 질문 문장에 이름이 없으면 연결이 빠져 답장 분류가 시작되지 않았어요.
  it('최근 질문부터 붙여 보내고, 403이면 다음 질문으로 넘어가요', async () => {
    o.messages = [
      baseMsg({ id: 'q1', sequence: '1', kind: 'FOLLOWUP', body: '피드백용 A4 용지 지참 할 일의 진행 상황이 어떤지 확인 부탁드립니다.' }),
      baseMsg({ id: 'q2', sequence: '2', kind: 'FOLLOWUP', body: "할 일 '표지'의 진행 상태가 어떠신가요?" }),
    ];
    o.forbiddenReplyIds = ['q2']; // 새 질문(q2)은 다른 사람 것, q1이 내 것
    renderScreen(<AgentRoom roomId="r1" />);
    const input = await screen.findByPlaceholderText('팀플메이트에게 답하기');
    fireEvent.change(input, { target: { value: '다 만들었어요' } });
    fireEvent.click(screen.getByRole('button', { name: '보내기' }));
    await vi.waitFor(() => expect(o.sent.length).toBe(2));
    expect(o.sent[0]).toEqual({ text: '다 만들었어요', replyToMessageId: 'q2' });
    expect(o.sent[1]).toEqual({ text: '다 만들었어요', replyToMessageId: 'q1' });
  });

  it('내게 온 질문이 하나도 없으면 답장 연결 없이 대화로 보내요', async () => {
    o.messages = [baseMsg({ id: 'q1', sequence: '1', kind: 'FOLLOWUP', body: '질문' })];
    o.forbiddenReplyIds = ['q1'];
    renderScreen(<AgentRoom roomId="r1" />);
    const input = await screen.findByPlaceholderText('팀플메이트에게 답하기');
    fireEvent.change(input, { target: { value: '안녕하세요' } });
    fireEvent.click(screen.getByRole('button', { name: '보내기' }));
    await vi.waitFor(() => expect(o.sent.length).toBe(2));
    expect(o.sent[1]).toEqual({ text: '안녕하세요' });
  });
});
