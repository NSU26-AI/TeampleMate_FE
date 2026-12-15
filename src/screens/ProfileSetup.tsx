import { useId, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, Card, Screen, Toggle } from '../components/ui';
<<<<<<< HEAD
import { errorMessage } from '../api/client';
=======
import { ApiError, errorMessage } from '../api/client';
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
import { extras, useMe, useUpdateMe } from '../data/hooks';
import { NICKNAME_ERROR, NICKNAME_MAX, checkNickname, countChars } from '../lib/nickname';
import { enablePush } from '../lib/push';
import { navigate } from '../router';

const RECOMMENDED = ['자료 조사', 'PPT 제작', '발표', '글쓰기', 'Figma', 'React'];


/**
 * 1-2 프로필 설정 (닉네임·할 줄 아는 것·알림)
 *
 * 닉네임 영역 수정 내용
 * - 이전 시안은 '카카오 기본값' 칩이 입력칸 오른쪽 위에 겹쳐 놓여 있었고,
 *   '2~10자' 규칙은 입력칸 안 작은 글씨에만 있어서 입력 중에는 보이지 않았어요.
 * - 이름표(닉네임)와 규칙(2~10자)을 입력칸 위 한 줄로 빼고,
 *   카카오에서 가져왔다는 안내와 글자 수는 입력칸 아래로 옮겨 서로 겹치지 않게 했어요.
 * - 2~10자를 벗어나면 입력칸 테두리와 안내 문구로 바로 알려 주고, 다음 버튼을 막아요.
 */
export function ProfileSetup() {
  const me = useMe();
<<<<<<< HEAD
  if (!me.data) return <Screen title="프로필 설정" back="/">{null}</Screen>;
=======
  if (!me.data) return <Screen title="프로필 설정" back="/login">{null}</Screen>;
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
  // 카카오 로그인에서 받은 닉네임이 첫 진입 때 기본값이에요 (A006 nickname).
  return <ProfileForm kakaoNickname={extras.kakaoNickname() || me.data.nickname} initialSkills={me.data.skills} initialNotify={me.data.notificationEnabled} />;
}

function ProfileForm({ kakaoNickname, initialSkills, initialNotify }: { kakaoNickname: string; initialSkills: string[]; initialNotify: boolean }) {
  const save = useUpdateMe();
  const [serverError, setServerError] = useState<string | null>(null);
  const nicknameId = useId();
  const helpId = useId();
  const [nickname, setNickname] = useState(kakaoNickname.slice(0, 30));
  const [touched, setTouched] = useState(false);
  const [skills, setSkills] = useState<string[]>(initialSkills);
  const [newSkill, setNewSkill] = useState('');
  const [adding, setAdding] = useState(false);
  const [notifyEnabled, setNotifyEnabled] = useState(initialNotify);

  const check = checkNickname(nickname);
  const showError = !check.ok && (touched || nickname !== kakaoNickname);
  const isKakaoDefault = nickname.trim() === kakaoNickname.trim();
  const count = countChars(nickname.trim());

  const addSkill = (name: string) => {
    const v = name.trim();
    if (!v || skills.includes(v)) return;
    setSkills((s) => [...s, v]);
  };

  const submit = async () => {
    if (!check.ok) return;
    setServerError(null);
    try {
      let notificationEnabled = notifyEnabled;
      if (notifyEnabled) notificationEnabled = await enablePush();
<<<<<<< HEAD
      await save.mutateAsync({ nickname: nickname.trim(), skills, notificationEnabled });
=======
      try {
        await save.mutateAsync({ nickname: nickname.trim(), skills, notificationEnabled });
      } catch (e) {
        // 임시 우회: 프로필 저장 API(A007 PATCH /users/me)를 BE가 아직 구현하지 않으면(404·405) 저장만 건너뛰고
        // 시간표 등록으로 넘어가요. 안 그러면 여기서 막혀 시간표 등록 화면에 닿지 못해요. 이슈 #117이 끝나면 이 분기를 지워요.
        // 그 외 오류(검증 실패·서버 오류 등)는 그대로 화면에 보여줘요.
        if (!(e instanceof ApiError && (e.status === 404 || e.status === 405))) throw e;
        console.warn('A007 프로필 저장 API가 아직 없어 저장을 건너뛰었어요.');
      }
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      navigate('/timetable/upload');
    } catch (e) {
      setServerError(errorMessage(e));
    }
  };

  return (
    <Screen
      title="프로필 설정"
<<<<<<< HEAD
      back="/"
=======
      back="/login"
>>>>>>> b5ef043a5e0ff5080e9ddffe50e584d65e2bf96f
      steps={{ total: 3, current: 1 }}
      footer={
        <Button disabled={!check.ok || save.isPending} onClick={submit}>
          다음 · 시간표 등록
        </Button>
      }
    >
        {/* 닉네임 */}
        <section className="card" aria-labelledby={nicknameId + '-label'}>
          <div className="card__head">
            <label id={nicknameId + '-label'} htmlFor={nicknameId} className="card__title">
              닉네임
            </label>
            <span className="card__aside">팀원에게 보이는 이름 · 2~10자</span>
          </div>
          <input
            id={nicknameId}
            className="field"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={showError}
            aria-describedby={helpId}
            autoComplete="nickname"
            enterKeyHint="done"
          />
          <div className="nickname-help" id={helpId}>
            <p className={`nickname-help__msg${showError || serverError ? ' nickname-help__msg--error' : ''}`}>
              {serverError
                ? serverError
                : showError && !check.ok
                ? NICKNAME_ERROR[check.reason]
                : isKakaoDefault
                  ? '카카오 닉네임을 가져왔어요. 팀원이 알아볼 이름으로 바꿔도 돼요.'
                  : '방 홈, 회의록, 할 일, 리포트에 이 이름으로 보여요.'}
            </p>
            <span className={`nickname-help__count${count > NICKNAME_MAX ? ' nickname-help__count--over' : ''}`}>
              {count}/{NICKNAME_MAX}
            </span>
          </div>
        </section>

        {/* 할 줄 아는 것 */}
        <section className="card">
          <div className="card__head" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 0 }}>
            <h2 className="card__title">할 줄 아는 것 (선택)</h2>
            <p className="card__desc">에이전트가 할 일을 나눌 때 참고해요</p>
          </div>
          <div className="chips">
            {skills.map((s) => (
              <span key={s} className="tag">
                {s}
                <button
                  type="button"
                  className="tag__x"
                  aria-label={`${s} 빼기`}
                  onClick={() => setSkills((list) => list.filter((x) => x !== s))}
                >
                  <Icon name="x" size={12} />
                </button>
              </span>
            ))}
            {adding ? (
              <input
                className="field"
                style={{ height: 34, width: 140, fontSize: 14 }}
                autoFocus
                value={newSkill}
                placeholder="예: Notion"
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    addSkill(newSkill);
                    setNewSkill('');
                    setAdding(false);
                  }
                }}
                onBlur={() => {
                  addSkill(newSkill);
                  setNewSkill('');
                  setAdding(false);
                }}
              />
            ) : (
              <button type="button" className="pill" onClick={() => setAdding(true)}>
                <Icon name="plus" size={12} /> 기술 추가
              </button>
            )}
          </div>
          <p className="muted" style={{ margin: '14px 0 8px' }}>추천</p>
          <div className="chips">
            {RECOMMENDED.filter((r) => !skills.includes(r)).map((r) => (
              <button key={r} type="button" className="pill" onClick={() => addSkill(r)}>
                + {r}
              </button>
            ))}
          </div>
        </section>

        {/* 알림 받기 */}
        <Card className="notify">
          <span className="notify__icon">
            <Icon name="bell" size={18} />
          </span>
          <div className="notify__text">
            <strong>알림 받기</strong>
            <span>에이전트 질문·투표를 푸시로 받아요</span>
          </div>
          <Toggle checked={notifyEnabled} onChange={setNotifyEnabled} label="알림 받기" />
        </Card>
        <p className="muted small" style={{ paddingLeft: 4 }}>
          아이폰은 홈 화면에 추가한 뒤에 알림을 받을 수 있어요 (iOS 16.4 이상).
        </p>
    </Screen>
  );
}
