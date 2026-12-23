# CompareBySize

**Compare anything by size.**

공식 도메인 `comparebysize.com`은 Spaceship에서 구매 완료했다. DNS 연결과 공개 배포는 아직 확인하지 않았다.

TV를 바꾸려는 사람이 새 화면의 크기와 거실에서 보이는 모습을 확인하고, 가족과 비교 결과를 공유하는 무료 웹 도구.

**첫 제품은 TV 비교 도구다.** 영어로 출시하고 미국 검색 수요를 우선 검증한다. 해외 사용자를 위해 단위 전환을 지원한다. Google AdSense 광고를 우선 검증하고, 이후 제휴 마케팅을 검토한다. 사용자 편의성을 위해 개발 난이도가 높은 기능도 구현하되, 기본 비교는 저사양 모바일에서도 즉시 동작해야 한다.

## 로컬 실행

Node.js 24.14.0, npm 11.9.0에서 검증했다. Next.js App Router, TypeScript strict, Tailwind CSS와 SVG를 사용한다. 샌드박스에서 Turbopack의 내부 포트 바인딩이 차단되어 개발과 빌드에 Webpack을 사용한다.

```sh
npm ci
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

Google Chrome이 설치된 환경에서 다른 터미널로 `npm run browser`를 실행하면 Playwright가 3132 포트의 프로덕션 서버를 검사한다.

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

M3 거실 사진 미리보기까지 로컬 검증 완료. 다음 단계는 M4 공개 준비다.
