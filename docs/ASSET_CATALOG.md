# 에셋 카탈로그

> 각 항목의 "파일 경로" 열에 에셋 파일 경로를 채워주세요.
> spritesheet인 경우 프레임 크기(WxH)와 프레임 수도 적어주세요.
> 예시: `assets/sprites/heroes/knight_idle.png | 192x192 | 6frame`

---

## 1. 영웅 캐릭터 (2종)

| # | 항목 | 타입 | 현재 상태 | 파일 경로 | 프레임 정보 | 비고 |
|:---:|------|:---:|:---:|------|------|------|
| 1.1 | 기사 Idle | spritesheet | TinySwords | | | 대기 모션 루프 |
| 1.2 | 기사 Attack | spritesheet | TinySwords | | | 근접 공격 모션 |
| 1.3 | 기사 Run | spritesheet | 없음 | | | 레인 이동 시 (선택) |
| 1.4 | 기사 Skill | spritesheet | 없음 | | | 스킬 시전 모션 (선택) |
| 1.5 | 궁수 Idle | spritesheet | TinySwords | | | 대기 모션 루프 |
| 1.6 | 궁수 Shoot | spritesheet | TinySwords | | | 발사 모션 |
| 1.7 | 궁수 Run | spritesheet | 없음 | | | 레인 이동 시 (선택) |
| 1.8 | 궁수 Skill | spritesheet | 없음 | | | 스킬 시전 모션 (선택) |

## 2. 적 캐릭터 (9종 + 자식 1종)

| # | 항목 | 타입 | 현재 상태 | 파일 경로 | 프레임 정보 | 비고 |
|:---:|------|:---:|:---:|------|------|------|
| 2.1 | Basic 적 Run | spritesheet | Red Pawn | | | 기본 잡몹 이동 |
| 2.2 | Basic 적 Idle | spritesheet | Red Pawn | | | |
| 2.3 | Rush 적 Run | spritesheet | Red Archer | | | 빠른 적 |
| 2.4 | Rush 적 Idle | spritesheet | Red Archer | | | |
| 2.5 | Tank 적 Run | spritesheet | Red Lancer | | | 무거운 적 |
| 2.6 | Tank 적 Idle | spritesheet | Red Lancer | | | |
| 2.7 | Split 적 Run | spritesheet | Purple Pawn | | | 분열 적 |
| 2.8 | Split 적 Idle | spritesheet | Purple Pawn | | | |
| 2.9 | Shifter (전환자) | spritesheet | Basic 재사용 | | | 파란 잔상 |
| 2.10 | Berserker (광전사) | spritesheet | Tank 재사용 | | | 붉은 전사 |
| 2.11 | Phantom (환영술사) | spritesheet | Split 재사용 | | | 반투명/유령 |
| 2.12 | Reflector (반사체) | spritesheet | Rush 재사용 | | | 방패/거울 |
| 2.13 | Tunneler (터널러) | spritesheet | Tank 재사용 | | | 굴착 느낌 |
| 2.14 | Split 자식 | spritesheet | Basic 재사용 | | | 작은 몹 |

## 3. 투사체/이펙트

| # | 항목 | 타입 | 현재 상태 | 파일 경로 | 프레임 정보 | 비고 |
|:---:|------|:---:|:---:|------|------|------|
| 3.1 | 화살 (궁수 기본) | image | arrow 에셋 | | | 기본 투사체 |
| 3.2 | 검기 (기사 기본) | spritesheet | slash 이펙트 | | | 근접 이펙트 |
| 3.3 | 폭발 | spritesheet | 기존 에셋 | | | 투사체 폭발 |
| 3.4 | 충격파 (impact) | spritesheet | 기존 에셋 | | | 적중 이펙트 |
| 3.5 | 번개 | image/spritesheet | 없음 | | | 체인 라이트닝 |
| 3.6 | 화염 | spritesheet | spark 에셋 | | | 화상 이펙트 |
| 3.7 | 얼음/동결 | image | 없음 | | | 프리즈 이펙트 |
| 3.8 | 레이저 | image | 없음 | | | 궁수 R 스킬 |
| 3.9 | 포탈 | spritesheet | 없음 | | | Tunneler 포탈 |
| 3.10 | 버프 오라 | spritesheet | 없음 | | | W 스킬 버프 |
| 3.11 | 데미지 숫자 폰트 | bitmap font | 텍스트 사용 | | | (선택) |

## 4. 배경/타일

| # | 항목 | 타입 | 현재 상태 | 파일 경로 | 프레임 정보 | 비고 |
|:---:|------|:---:|:---:|------|------|------|
| 4.1 | 바닥 타일셋 | spritesheet | TinySwords 타일 | | | 레인 바닥 |
| 4.2 | 성벽/문 | image | Graphics | | | 게이트 비주얼 |
| 4.3 | 타워 | image | TinySwords Tower | | | 성벽 장식 |
| 4.4 | 구름 | image (3종) | TinySwords Clouds | | | 배경 장식 |
| 4.5 | 나무/덤불 | spritesheet | TinySwords Bushes | | | 배경 장식 |
| 4.6 | 바위 | image (2종) | TinySwords Rocks | | | 배경 장식 |
| 4.7 | 집/건물 | image (3종) | TinySwords Houses | | | UI 영역 배경 |
| 4.8 | 하늘 배경 | image | 단색 사용 | | | 풀 배경 (선택) |

## 5. UI 요소

| # | 항목 | 타입 | 현재 상태 | 파일 경로 | 프레임 정보 | 비고 |
|:---:|------|:---:|:---:|------|------|------|
| 5.1 | 스킬 버튼 (기본) | 9-slice/image | TinySwords | | | Q/W/E/R 배경 |
| 5.2 | 스킬 버튼 (눌림) | 9-slice/image | TinySwords | | | pressed 상태 |
| 5.3 | 스킬 버튼 (비활성) | 9-slice/image | 틴트 처리 | | | 쿨다운 상태 |
| 5.4 | HP 바 (배경) | 9-slice/image | Graphics | | | 체력바 테두리 |
| 5.5 | HP 바 (채움) | 9-slice/image | Graphics | | | 체력바 내부 |
| 5.6 | XP 바 (배경) | 9-slice/image | Graphics | | | 경험치바 |
| 5.7 | XP 바 (채움) | 9-slice/image | Graphics | | | |
| 5.8 | 패널/모달 배경 | 9-slice/image | 반투명 사각형 | | | 레벨업/증강 선택 |
| 5.9 | 일반 버튼 | 9-slice/image | TinySwords | | | 메뉴, 확인 등 |
| 5.10 | 레인 이동 버튼 | image | Graphics | | | 위/아래 화살표 |
| 5.11 | 일시정지 아이콘 | image | 텍스트 | | | |
| 5.12 | 스탯 아이콘 | image | 텍스트 | | | |

## 6. 스킬/증강 아이콘

| # | 항목 | 타입 | 현재 상태 | 파일 경로 | 프레임 정보 | 비고 |
|:---:|------|:---:|:---:|------|------|------|
| 6.1 | 기사 Q 아이콘 | image | 텍스트 "Q" | | | 대지 가르기 |
| 6.2 | 기사 W 아이콘 | image | 텍스트 "W" | | | 폭주 |
| 6.3 | 기사 E 아이콘 | image | 텍스트 "E" | | | 검기 |
| 6.4 | 기사 R 아이콘 | image | 텍스트 "R" | | | 초월의 분노 |
| 6.5 | 궁수 Q 아이콘 | image | 텍스트 "Q" | | | 멀티샷 |
| 6.6 | 궁수 W 아이콘 | image | 텍스트 "W" | | | 속사 |
| 6.7 | 궁수 E 아이콘 | image | 텍스트 "E" | | | 관통 사격 |
| 6.8 | 궁수 R 아이콘 | image | 텍스트 "R" | | | 레이저 바주카 |
| 6.9 | 증강 아이콘 (39종) | image | 없음 | | | 각 증강별 |
| 6.10 | 레벨업 아이콘 (10종) | image | 없음 | | | 스탯 업그레이드별 |

## 7. 오디오

| # | 항목 | 타입 | 현재 상태 | 파일 경로 | 비고 |
|:---:|------|:---:|:---:|------|------|
| 7.1 | BGM (메인) | mp3/ogg | bgm.mp3 | | 게임 중 배경음 |
| 7.2 | BGM (메뉴) | mp3/ogg | 없음 | | 메뉴 배경음 (선택) |
| 7.3 | 기본 공격 | mp3/ogg | 없음 | | 칼/활 소리 |
| 7.4 | 스킬 시전 | mp3/ogg | 없음 | | 효과음 |
| 7.5 | 적 피격 | mp3/ogg | 없음 | | 맞는 소리 |
| 7.6 | 적 사망 | mp3/ogg | 없음 | | 처치 효과음 |
| 7.7 | 레벨업 | mp3/ogg | 없음 | | 팡파레 |
| 7.8 | 증강 선택 | mp3/ogg | 없음 | | 획득 효과음 |
| 7.9 | 게임오버 | mp3/ogg | 없음 | | 패배 효과음 |
| 7.10 | UI 클릭 | mp3/ogg | 없음 | | 버튼 터치 |

---

**총 79개 항목** | 필수 ~45개 | 선택 ~34개

> 파일을 `public/assets/` 하위에 넣고, 위 표의 "파일 경로" 열을 채워주시면
> BootScene 로드 + 코드 적용을 자동으로 처리하겠습니다.
