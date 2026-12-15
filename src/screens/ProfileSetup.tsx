import { useId, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, Card, Screen, Toggle, comingSoon } from '../components/ui';
import { errorMessage } from '../api/client';
import { extras, useMe, useUpdateMe } from '../data/hooks';
import { NICKNAME_ERROR, NICKNAME_MAX, checkNickname, countChars } from '../lib/nickname';
import { navigate } from '../router';
import { OnbMark } from './Onboarding';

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
  if (!me.data) return <Screen title="프로필 설정" back="/">{null}</Screen>;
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
      // 웹 푸시(A086~A087)는 백엔드에 없어서 저장할 때 브라우저 알림 권한을 묻지 않아요(enablePush를 부르지 않음).
      const saved = await save.mutateAsync({ nickname: nickname.trim(), skills, notificationEnabled: notifyEnabled });
      // 프로필을 한 번 저장했다는 표시(첫 로그인 안내가 다시 프로필로 보내지 않게). 사용자별로 구분해요.
      if (saved?.id) localStorage.setItem(`tm.profileDone.${saved.id}`, '1');
      navigate('/timetable/upload');
    } catch (e) {
      setServerError(errorMessage(e));
    }
  };

  return (
    <Screen
      title="프로필 설정"
      back="/"
      steps={{ total: 3, current: 1 }}
      footer={
        <Button disabled={!check.ok || save.isPending} onClick={submit}>
          다음 · 시간표 등록
        </Button>
      }
    >
        <OnbMark id="1-2" />
        {/* 닉네임: 시안은 카드 안에 "작은 라벨 + 굵은 이름"만 있고, 카카오 기본값이면 오른쪽에 칩이 떠요.
            2~10자 규칙은 라벨에 넣었고, 안내·글자 수는 오류가 났을 때만 아래에 보여요(입력 검사는 그대로). */}
        <section className="card pf-nick" aria-labelledby={nicknameId + '-label'}>
          <label id={nicknameId + '-label'} htmlFor={nicknameId} className="pf-nick__label">
            닉네임 (팀원에게 보이는 이름 · 2~10자)
          </label>
          <input
            id={nicknameId}
            className="pf-nick__input"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={showError}
            aria-describedby={showError || serverError ? helpId : undefined}
            autoComplete="nickname"
            enterKeyHint="done"
          />
          {isKakaoDefault && <span className="pf-nick__chip">카카오 기본값</span>}
          {(showError || serverError) && (
            <div className="nickname-help" id={helpId}>
              <p className="nickname-help__msg nickname-help__msg--error">
                {serverError ? serverError : !check.ok ? NICKNAME_ERROR[check.reason] : ''}
              </p>
              <span className={`nickname-help__count${count > NICKNAME_MAX ? ' nickname-help__count--over' : ''}`}>
                {count}/{NICKNAME_MAX}
              </span>
            </div>
          )}
        </section>

        {/* 할 줄 아는 것: 제목·설명은 카드 밖, 카드 안에는 고른 기술 칩만 들어가요. */}
        <section className="pf-skills">
          <h2 className="pf-skills__title">할 줄 아는 것 (선택)</h2>
          <p className="pf-skills__desc">에이전트가 할 일을 나눌 때 참고해요</p>
          <div className="card pf-tags">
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
              <button type="button" className="pf-add" onClick={() => setAdding(true)}>
                기술 추가
              </button>
            )}
          </div>
        </section>
        <p className="pf-reco">추천</p>
        <div className="chips pf-reco-list">
          {RECOMMENDED.filter((r) => !skills.includes(r)).map((r) => (
            <button key={r} type="button" className="pill" onClick={() => addSkill(r)}>
              + {r}
            </button>
          ))}
        </div>

        {/* 알림 받기 */}
        <Card className="notify">
          <span className="notify__icon">
            <Icon name="bell" size={18} />
          </span>
          <div className="notify__text">
            <strong>알림 받기</strong>
            <span>에이전트 질문·투표를 푸시로 알려줘요</span>
          </div>
          {/* 켜려고 하면 안내만 보여주고 켜지지 않아요. 이미 켜져 있던 값은 끌 수 있어요. */}
          <Toggle checked={notifyEnabled} onChange={(v) => (v ? comingSoon() : setNotifyEnabled(false))} label="알림 받기" />
        </Card>
        <p className="pf-note">아이폰은 홈 화면에 추가한 뒤에 알림을 받을 수 있어요</p>
    </Screen>
  );
}
