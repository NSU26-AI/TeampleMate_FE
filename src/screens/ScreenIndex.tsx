// 개발·시연용 화면 목록. 피그마 원본 번호(1-1 ~ 7-2)와 주소를 이어 줘요.
import { Card, Screen } from '../components/ui';
import { Link } from '../router';

export const SCREEN_LIST: [string, string, string][] = [
  ['1-1', '카카오 로그인', '/login'],
  ['1-2', '프로필 설정 (닉네임·알림)', '/profile'],
  ['2-1', '시간표 업로드', '/timetable/upload'],
  ['2-2', '시간표 읽는 중', '/timetable/reading'],
  ['2-3', '시간표 확인·수정', '/timetable/review'],
  ['2-4', '수업 칸 수정', '/timetable/class/c9'],
  ['2-5', '수업 외 일정 (알바·시험)', '/schedule/new'],
  ['3-1', '홈 (내 방 목록)', '/'],
  ['3-2', '방 만들기', '/rooms/new'],
  ['3-3', '팀원 초대', '/rooms/r1/invite'],
  ['3-4', '초대 링크로 입장', '/invite/7KX2-QM'],
  ['3-5', '방 홈', '/rooms/r1'],
  ['3-6', '과제 안내문 업로드', '/rooms/r1/assignment/upload'],
  ['3-7', '계획 확인·수정', '/rooms/r1/plan'],
  ['4-1', '공통 빈 시간·회의 길이', '/rooms/r1/meetings/new'],
  ['4-2', '회의 후보 투표', '/rooms/r1/meetings/m1/vote'],
  ['4-3', '회의 확정·안건', '/rooms/r1/meetings/m1/confirmed'],
  ['5-1', '회의 준비·동의·출석', '/rooms/r1/meetings/m1/start'],
  ['5-2', '녹음 파일 올리기', '/rooms/r1/meetings/m1/upload'],
  ['5-3', '회의 녹음 (앱)', '/rooms/r1/meetings/m1/record'],
  ['5-4', '회의 정리 중', '/rooms/r1/meetings/m1/processing'],
  ['5-5', '회의록 (화자 확인·악마의 변호인)', '/rooms/r1/meetings/m1/minutes'],
  ['6-1', '할 일 배분안', '/rooms/r1/meetings/m1/assignments'],
  ['6-2', '할 일 보드', '/rooms/r1/tasks'],
  ['6-3', '할 일 상세 (체크리스트)', '/rooms/r1/tasks/t1'],
  ['6-4', '할 일 직접 추가', '/rooms/r1/tasks/new'],
  ['6-5', '에이전트 대화창 (판단 기록은 6-5b 바텀시트)', '/rooms/r1/agent'],
  ['6-6', '에이전트 1:1 대화', '/rooms/r1/agent/private'],
  ['7-1', '제출 전 점검', '/rooms/r1/readiness'],
  ['7-2', '기여 기록 리포트', '/rooms/r1/reports/rp1'],
];

export function ScreenIndex() {
  return (
    <Screen title="화면 목록" back="/">
      <Card>
        <ul className="list list--divided">
          {SCREEN_LIST.map(([no, name, path]) => (
            <li key={no}>
              <Link to={path} className="row screen-link">
                <span className="num strong screen-link__no">{no}</span>
                <span className="grow">{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </Screen>
  );
}
