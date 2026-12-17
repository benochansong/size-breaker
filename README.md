# SIZE BREAKER — GATE 07

Node.js 24와 pnpm 11 기준. 프로젝트 폴더에서 아래 명령을 실행합니다.

```sh
pnpm install --frozen-lockfile
pnpm dev --host 127.0.0.1
```

PC Chrome 또는 Edge에서 터미널에 나온 주소를 열고 Play를 클릭합니다. 기본 언어는 영어이며 시작 및 일시정지 화면에서 한국어, 음소거, 흔들림을 설정할 수 있습니다.

- WASD 이동, 마우스 시점, Space 점프
- 1 MICRO, 2 HUMAN, 3 TITAN. 낮은 천장과 벽 근처에서는 확대가 제한됩니다.
- E 단말기, 좌클릭 주먹, Esc 일시정지, R 임무 초기화

오른쪽 청록 화살표 아래까지 걸어가 1로 줄어듭니다. 정비구를 통과한 뒤 단말기 앞에서 2, E를 누릅니다. 안뜰 중앙으로 이동해 3을 누르고 문을 돌아봅니다. 문에서 6m 이내로 접근해 좌클릭을 0.6초 이상 간격으로 두 번 한 뒤 문 너머 EXIT 원으로 들어갑니다.

## 검증

```sh
pnpm typecheck
pnpm test
pnpm build
```

빌드 결과는 dist에 생성됩니다. 모델, 텍스처, 소리는 로컬에서 생성합니다.
