# CompareBySize

**Compare anything by size.**

[comparebysize.com](https://comparebysize.com/)에서 V1.3을 사용할 수 있다. Spaceship에서 DNS를 관리하며 www는 공식 주소로 이동한다.

TV를 바꾸려는 사람이 새 화면의 크기와 거실에서 보이는 모습을 확인하고, 가족과 비교 결과를 공유하는 무료 웹 도구.

**첫 제품은 TV 비교 도구다.** 영어로 출시하고 미국 검색 수요를 우선 검증한다. 해외 사용자를 위해 단위 전환을 지원한다. Google AdSense 광고를 우선 검증하고, 이후 제휴 마케팅을 검토한다. 사용자 편의성을 위해 개발 난이도가 높은 기능도 구현하되, 기본 비교는 저사양 모바일에서도 즉시 동작해야 한다.

## 운영 배포

[GitHub 저장소](https://github.com/jettySon/comparebysize)의 `main`에 push하면 기존 [Vercel 프로젝트](https://vercel.com/compare-by-size/comparebysize)가 프로덕션 빌드를 시작한다. 배포가 성공하면 `comparebysize.com`에 자동으로 반영된다.

배포를 확인할 때는 [Vercel 배포 목록](https://vercel.com/compare-by-size/comparebysize/deployments)에서 `main`의 커밋 ID가 GitHub와 일치하고 해당 배포가 `Production`, `Ready`, `Current`로 표시되는지 확인한다.

`vercel.json`은 설치와 빌드 명령에서 npm이 인식하지 못하는 `npm_config_cache_dir`과 그 대문자 표기만 제거한다. 운영 빌드는 `npm ci --omit=dev` 후 `npm run build`를 실행한다. ESLint와 단위 테스트 실행기 tsx는 개발용으로만 설치한다. Next.js가 빌드 중 앱과 테스트 파일을 함께 타입 검사하므로 Three.js 타입과 Playwright 테스트 타입은 운영 빌드에도 필요하다. 로컬에서 린트와 테스트를 실행하려면 아래와 같이 개발 의존성까지 설치한다.

## 로컬 실행

Node.js 24.14.0, npm 11.9.0에서 검증했다. Next.js App Router, TypeScript strict, Tailwind CSS와 SVG를 사용한다. 샌드박스에서 Turbopack의 내부 포트 바인딩이 차단되어 개발과 빌드에 Webpack을 사용한다.

```sh
npm ci
npx playwright install webkit
npm run dev
```

[개발 서버](http://localhost:3000)를 연다. 프로덕션 검증 전 개발 서버를 종료한다.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start -- -H 127.0.0.1 -p 3132
```

Google Chrome이 설치된 환경에서 다른 터미널로 `npm run browser`를 실행하면 Playwright가 3132 포트의 프로덕션 서버를 Chrome과 WebKit에서 검사한다. WebKit의 iPhone 에뮬레이션은 실제 iOS Safari 검증과 구분한다.

## M4 공개 준비와 로컬 검증

- 대표 주소는 `/`, `/tv/55-vs-65`, `/tv/65-vs-75`, `/tv/75-vs-85`다. 대표 URL과 사이트맵 기준 도메인은 `app/catalog.ts`에서 관리한다.
- 쿼리가 있는 비교는 서버에서 설정을 복원하고 noindex와 대표 URL을 제공한다. 공유 이미지에는 TV 크기와 기준만 사용한다. 공유 카드 생성과 검색 메타데이터에 Next.js 서버 런타임이 필요하다. 별도 데이터베이스는 사용하지 않는다.
- **Save on device**는 현재 비교 하나를 브라우저에 저장한다. **Restore saved**를 직접 선택해야 불러오므로 저장값이 공유 링크를 덮어쓰지 않는다.
- 기본 서버는 광고와 분석을 비활성화한다. 모의 광고 공간 및 이벤트 검사는 3132 서버를 유지한 채 별도 터미널에서 아래 서버를 실행하고 다른 터미널에서 `npm run lab`을 실행한다.

```sh
CBS_LOCAL_LAB=1 npm start -- -H 127.0.0.1 -p 3134
```

실험 서버는 결과표 아래에 100px 공간을 예약하고 값 없는 동작 이름을 브라우저 안에서만 전달한다. 공개 환경에는 이 변수를 설정하지 않는다. 실험 명령은 두 화면 폭에서 레이아웃과 이벤트를 검사한 뒤 기본 서버에서 모바일 네트워크와 CPU 제약을 적용해 3회 측정한다. 실사용 지표는 공개 이후 별도로 확인한다.

## V1.3 · 모바일 Wall AR

스마트폰에서 [공식 사이트](https://comparebysize.com/)를 열고 **Wall AR**을 선택한다. 이 컴퓨터의 로컬 미리보기는 위 3132 포트에서 실행한다. 휴대폰에서 같은 주소의 127.0.0.1은 휴대폰 자신을 가리킨다. 카메라는 사용자가 시작 버튼을 누른 뒤에만 요청하며 마이크를 사용하지 않는다.

1. **Wall AR**을 연다. 55·65·75·85인치와 현재 비교 중인 크기를 선택할 수 있다. 다른 크기는 먼저 **2D compare**에서 입력한다.
2. **Start wall tracking**이 보이면 실행하고 벽을 향해 천천히 좌우로 움직인다. 반투명 TV의 중심을 맞춘 뒤 **Place TV**로 고정한다. 크기를 바꾸거나 **Hide sizes**로 조작부를 숨긴다. 위치는 **Reposition**으로 다시 잡는다. WebXR의 immersive-ar, hit-test, dom-overlay와 WebGL 2가 필요하다. 감지가 어렵다면 **Other modes**로 돌아간다.
3. **Start camera**는 고정 시점용이다. 벽의 같은 높이에 점 두 개를 표시하고 간격을 입력한다. 예를 들어 1m 간격이면 100과 cm를 선택한다. 벽 정면에서 카메라를 켜고 **Freeze**로 영상을 멈춘 뒤 두 점을 누른다. 화면을 다시 누르면 TV 중심이 이동한다. 키보드는 방향키와 Enter를 사용한다. 시점이 바뀌면 **Reset**으로 다시 지정한다. **Live**로 복귀하면 두 점을 지운다.
4. 자동 추적에는 위치 오차가 있을 수 있다. 고정 시점은 휴대폰 이동이나 비스듬한 원근을 추적하지 않는다. 미리보기 치수는 16:9 화면 기준이다. 베젤·브래킷과 설치 여유는 제품 사양과 줄자로 확인한다.

카메라 영상과 표시 좌표를 전송하거나 저장하지 않는다. 종료 시 스트림 또는 XR 세션을 해제한다. 카메라 접근이 불가능하면 **Use a photo instead**에서 기존 TV가 있는 사진을 사용할 수 있다. AR 비교는 기본 비교 목록과 공유 링크를 변경하지 않는다.

프로덕션 서버에서 `npm run browser -- tests/ar.spec.ts`로 AR 흐름만 검사할 수 있다. 합성 영상, 가상 카메라와 모의 XR 센서를 사용한다. 실기기에서는 같은 벽의 실측 너비와 가상 화면을 대조하고 이동·회전·배경 전환 후 추적 및 카메라 종료를 확인한다.

## V1.2 · 디스플레이와 눈 거리 보정

1. **3D room → Sofa view**에서 가상 TV 크기와 **Sofa distance**를 설정하고 **Calibrate my display**를 누른다.
2. **Use a ruler**에서 파란 선 전체를 실제 자로 재고 단위를 선택해 입력한다. 또는 **Use diagonal**에서 브라우저 배율을 100%로 맞춘 뒤 현재 기기 화면의 대각선을 입력한다. 전체 화면 해상도가 정확히 보고되지 않는 환경에서는 자를 권장한다.
3. **Eye-to-display distance**에 눈부터 현재 디스플레이까지 거리를 입력한다. **Apply calibration**을 누른 뒤 미리보기 중앙에 정면으로 시선을 두고 측정한 거리를 유지한다.
4. 화면이 잘리면 확대 버튼을 누르거나 가로 화면, 큰 디스플레이를 이용한다. 확대 보기에서 **Hide controls**로 조작부를 감추고 다시 탭하면 표시된다. **Turn off**로 기본 화각으로 복귀한다.

기기별 보정값은 이 페이지 메모리에서만 유지된다. 공유 URL과 기기 저장값에 넣지 않으며 새로고침 시 사라진다. 확대 배율이나 디스플레이가 바뀌면 다시 확인한다. 이 기능은 TV가 차지하는 시야각을 맞추는 방식이며 실제 입체감, 초점 거리나 색상까지 재현하지 않는다.

## V1.1 · 3D 거실 시뮬레이터

상단 **3D room**에서 **Sofa view**를 선택한다. TV 크기 버튼으로 같은 자리에서 화면을 바꾸고 **Show baseline outline**으로 기존 TV의 테두리를 겹쳐 볼 수 있다. 기존 비교에 없는 크기를 선택하면 최대 4개까지 목록에 추가된다. 직접 입력과 기준 변경은 **2D compare**에서 한다.

- **Sofa view**의 기본 수평 카메라 화각은 64°이며 보정 시 디스플레이에 맞게 변한다. 시청 거리(화면 평면까지 수직 거리), 눈높이, 좌우 위치와 벽걸이 높이를 조정할 수 있다. TV 스탠드는 하단 49cm 예시다. 화면에 표시한 각도는 좌우 화면 끝점이 만드는 수평 각도다.
- **Room view**는 소파와 시야 범위를 위에서 본다. 드래그 또는 회전 버튼, 확대 슬라이더로 확인한다. **Room size & finishes**에서 방 너비·깊이·천장 높이와 세 가지 마감을 바꾼다. 방 전체 너비와 벽면 비교의 설치 가능 폭은 별개다.
- Three.js 0.188.0은 3D 화면 또는 WebXR 지원 기기의 Wall AR을 열 때 불러온다. WebGL 2를 사용할 수 없으면 좌석 기준의 간략한 투영 도식과 2D 비교를 이용할 수 있다. 모델·텍스처는 코드로 생성하며 외부 모델 서버를 호출하지 않는다.
- **Share**와 **Save on device**는 3D 설정도 유지한다. 사진이나 좌표는 포함하지 않는다. Chrome과 WebKit에서의 자동 검증은 위의 `npm run browser`에 포함된다.

## 거실 사진 미리보기

**Preview in your photo**에서 JPEG 또는 PNG를 선택한다. 기존 TV의 대각선을 확인하고 **Mark corners**를 누른 뒤 화면 안쪽의 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래를 순서대로 지정한다. **Preview TVs**에서 비교할 크기를 고르고 **Save image**를 누르면 윤곽과 크기가 포함된 PNG가 저장된다. 사진에 TV가 없다면 아래의 벽면 비교를 이용한다.

- 최대 20 MB, 2,500만 픽셀, 각 변 32~12,000px를 허용한다. HEIC는 먼저 JPEG 또는 PNG로 변환해야 한다.
- 기기 메모리에서만 처리한다. 비교 링크에는 사진과 좌표가 없으며 새로고침하면 사진이 사라진다. 저장 이미지에는 거실이 보이므로 공유 전 확인한다.
- Playwright 사진 테스트는 개발 의존성 Sharp로 정면·사선 PNG와 EXIF 회전 JPEG를 생성한다. 사용자 사진이나 외부 이미지 서비스는 필요 없다.

## 프로젝트 문서

- [개발 지침](AGENTS.md) — 모든 작업에서 따를 원칙과 완료 기준
- [제품 목표](docs/PRODUCT.md) — 사용자 흐름, 출시 범위, 성공 지표
- [실행 계획](docs/PLAN.md) — M1부터 공개 후 실험까지 단계별 인수 조건
- [검색 수요 기록](docs/SEARCH.md) — 후보 20개, 확인된 수치와 한계

M5에 앞서 V1.3의 모바일 벽면 미리보기까지 구현했다. 공개 배포 기록과 남은 실제 기기 검증 항목은 docs/PLAN.md에 있다.
