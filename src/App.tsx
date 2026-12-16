import { Router } from './router';
import { Login, ScheduleNew, TimetableClassEdit, TimetableReading, TimetableReview, TimetableUpload } from './screens/Onboarding';
import { ProfileSetup } from './screens/ProfileSetup';
import { AssignmentUpload, Home, InviteJoin, RoomHome, RoomInvite, RoomNew } from './screens/Rooms';
import { PlanConfirm } from './screens/PlanConfirm';
import { MeetingConfirmed, MeetingFind, MeetingProcessing, MeetingRecord, MeetingStart, MeetingVote, Minutes, RecordingUpload } from './screens/Meetings';
import { TaskAssignments, TaskBoard, TaskDetail, TaskNewBlocked } from './screens/Tasks';
import { AgentPrivate, AgentRoom } from './screens/Agent';
import { Readiness, ReportRoute, ReportStart } from './screens/Wrapup';
import { ScreenIndex, SCREEN_LIST } from './screens/ScreenIndex';
import { Screen, Notice, Button, ToastHost } from './components/ui';
import { navigate } from './router';
import { useEffect } from 'react';
import { setSignedOutHandler } from './api/client';

const R = '/rooms/:roomId';
const M = `${R}/meetings/:meetingId`;

const routes = [
  { pattern: '/login', render: () => <Login /> },
  { pattern: '/profile', render: () => <ProfileSetup /> },
  { pattern: '/timetable/upload', render: () => <TimetableUpload /> },
  { pattern: '/timetable/reading', render: () => <TimetableReading /> },
  { pattern: '/timetable/review', render: () => <TimetableReview /> },
  { pattern: '/timetable/class/:classId', render: (p: Record<string, string>) => <TimetableClassEdit classId={p.classId} /> },
  { pattern: '/schedule/new', render: () => <ScheduleNew /> },
  { pattern: '/', render: () => <Home /> },
  { pattern: '/rooms/new', render: () => <RoomNew /> },
  { pattern: `${R}/invite`, render: (p: Record<string, string>) => <RoomInvite roomId={p.roomId} /> },
  { pattern: '/invite/:token', render: (p: Record<string, string>) => <InviteJoin token={p.token} /> },
  { pattern: R, render: (p: Record<string, string>) => <RoomHome roomId={p.roomId} /> },
  { pattern: `${R}/assignment/upload`, render: (p: Record<string, string>) => <AssignmentUpload roomId={p.roomId} /> },
  { pattern: `${R}/plan`, render: (p: Record<string, string>) => <PlanConfirm roomId={p.roomId} /> },
  { pattern: `${R}/meetings/new`, render: (p: Record<string, string>) => <MeetingFind roomId={p.roomId} /> },
  { pattern: `${M}/vote`, render: (p: Record<string, string>) => <MeetingVote roomId={p.roomId} meetingId={p.meetingId} /> },
  { pattern: `${M}/confirmed`, render: (p: Record<string, string>) => <MeetingConfirmed roomId={p.roomId} meetingId={p.meetingId} /> },
  { pattern: `${M}/start`, render: (p: Record<string, string>) => <MeetingStart roomId={p.roomId} meetingId={p.meetingId} /> },
  { pattern: `${M}/upload`, render: (p: Record<string, string>) => <RecordingUpload roomId={p.roomId} meetingId={p.meetingId} /> },
  { pattern: `${M}/record`, render: (p: Record<string, string>) => <MeetingRecord roomId={p.roomId} meetingId={p.meetingId} /> },
  { pattern: `${M}/processing`, render: (p: Record<string, string>) => <MeetingProcessing roomId={p.roomId} meetingId={p.meetingId} /> },
  { pattern: `${M}/minutes`, render: (p: Record<string, string>) => <Minutes roomId={p.roomId} meetingId={p.meetingId} /> },
  { pattern: `${M}/assignments`, render: (p: Record<string, string>) => <TaskAssignments roomId={p.roomId} meetingId={p.meetingId} /> },
  { pattern: `${R}/tasks`, render: (p: Record<string, string>) => <TaskBoard roomId={p.roomId} /> },
  { pattern: `${R}/tasks/new`, render: (p: Record<string, string>) => <TaskNewBlocked roomId={p.roomId} /> },
  { pattern: `${R}/tasks/:taskId`, render: (p: Record<string, string>) => <TaskDetail roomId={p.roomId} taskId={p.taskId} /> },
  { pattern: `${R}/agent`, render: (p: Record<string, string>) => <AgentRoom roomId={p.roomId} /> },
  { pattern: `${R}/agent/private`, render: (p: Record<string, string>) => <AgentPrivate roomId={p.roomId} /> },
  { pattern: `${R}/readiness`, render: (p: Record<string, string>) => <Readiness roomId={p.roomId} /> },
  { pattern: `${R}/report/new`, render: (p: Record<string, string>) => <ReportStart roomId={p.roomId} standalone /> },
  { pattern: `${R}/reports/:reportId`, render: (p: Record<string, string>) => <ReportRoute roomId={p.roomId} reportId={p.reportId} /> },
  { pattern: '/screens', render: () => <ScreenIndex /> },
];

function NotFound() {
  return (
    <Screen title="페이지를 찾지 못했어요" back="/">
      <Notice title="주소가 바뀌었거나 없는 화면이에요" />
      <Button onClick={() => navigate('/')}>홈으로</Button>
    </Screen>
  );
}

export function App() {
  // 로그인이 풀렸으면(refresh도 실패) 로그인 화면으로 보내요. 초대 미리보기(A028)는 로그인 없이 볼 수 있어서 제외해요.
  useEffect(() => {
    setSignedOutHandler(() => {
      const path = window.location.hash.replace(/^#/, '') || '/';
      if (path.startsWith('/login') || path.startsWith('/invite/') || path.startsWith('/screens')) return;
      navigate('/login', { replace: true });
    });
    return () => setSignedOutHandler(null);
  }, []);
  return (
    <>
      <Router routes={routes} notFound={<NotFound />} />
      {/* 비P0 기능 안내(comingSoon)가 뜨는 곳. 앱 전체에서 한 번만 그려요. */}
      <ToastHost />
      {import.meta.env.DEV && (
        <a className="dev-fab" href="#/screens" aria-label={`화면 목록 (${SCREEN_LIST.length}개)`}>
          화면
        </a>
      )}
    </>
  );
}
