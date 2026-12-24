# CompareBySize · 검색 수요와 검증 계획

이전 조사에서 기록한 미국 영어 키워드 20개다. 수치는 서로 다른 시점과 도구의 월간 추정치다. 현재의 실측값이나 유입 예측으로 사용하지 않는다. 미확인은 0이 아니다. 숫자 KD 외 경쟁 평가는 검색 결과에서 본 경쟁사에 대한 정성 판단이다.

| 검색어 | 미국 월 검색량 | 경쟁 | 적용 |
|---|---:|---|---|
| TV size comparison | 2,900 | 높음 | 대표 비교 |
| 55 vs 65 inch TV | 미확인 | 중상 | TV 프리셋 |
| 65 vs 75 inch TV | 1,600 | KD 17 | 기본 비교 |
| 75 vs 85 inch TV | 미확인 | 중상 | TV 프리셋 |
| Monitor size comparison | 1,600 | 높음 | 모니터 |
| 24 vs 27 inch monitor | 미확인 | 높음 | 모니터 |
| 27 vs 32 inch monitor | 미확인 | 높음 | 모니터 |
| 34 ultrawide vs 27 inch | 미확인 | 중상 | 모니터 |
| Laptop screen size comparison | 190 | KD 26 | 노트북 |
| 14 vs 16 inch laptop | 미확인 | 높음 | 노트북 |
| Screen size calculator | 1,900 | 높음 | 공통 계산 |
| Aspect ratio comparison | 미확인 | 높음 | 공통 계산 |
| Dual monitor desk calculator | 미확인 | 중상 | 책상 배치 |
| TV wall size calculator | 미확인 | 중상 | 벽면 보기 |
| Paper size comparison | 미확인 | 중상 | 확장 후보 |
| A4 vs Letter size | 미확인 | 높음 | 확장 후보 |
| A3 vs A4 size | 미확인 | 중상 | 확장 후보 |
| Bed size comparison | 4,400 | 높음 | 확장 후보 |
| Queen vs King size bed | 미확인 | 매우 높음 | 확장 후보 |
| Custom size comparison | 미확인 | 중간 | 직접 입력 |
 
## 이전 조사 출처

- [Semrush DisplayWars](https://www.semrush.com/website/displaywars.com/overview/)에서 TV size comparison을 기록했다. 월별로 데이터가 바뀐다.
- KWsTrends의 관련 검색어 표에서 [65 vs 75 inch TV](https://www.kwstrends.com/keywords/us/75-inch-tv), [Laptop screen size comparison](https://www.kwstrends.com/keywords/us/laptop-comparison), [Screen size calculator](https://www.kwstrends.com/keywords/us/aspect-ratio-calculator)를 기록했다. 링크 제목의 대표 키워드와 구분한다.
- Monitor size comparison과 Bed size comparison은 이전 조사에서 비공식 사본에 의존했다. 두 수치는 우선순위 확정 전에 원자료로 재검증한다.
- 대조할 경쟁 기능은 [ScreenStacka](https://screenstacka.com/)의 TV 비교, [TVSize.app](https://www.tvsize.app/)의 공간 사진, [Place & Proportion](https://placeandproportion.com/tv-calculator/)의 거리 계산, [Desk Setup Builder](https://www.desksetupbuilder.com/tools/dual-monitor-calculator)의 책상 배치다.

## 첫 공개 페이지 구성안

기준 주소는 `https://comparebysize.com`이다. 첫 화면에서도 기본 비교를 바로 사용할 수 있게 한다.

| 경로 | 사용자 질문 |
|---|---|
| / | 어떤 크기를 비교할까? |
| /tv/55-vs-65 | 55인치를 65인치로 바꾸면 양쪽에 얼마나 더 필요할까? |
| /tv/65-vs-75 | 75인치로 바꾸면 면적과 시야각이 얼마나 늘어날까? |
| /tv/75-vs-85 | 지금 벽에 85인치 화면이 들어갈까? |

첫 화면과 개별 비교 페이지의 내용이 중복되면 대표 주소 하나로 통합한다. 사용자가 바꾼 단위·정렬·거리 조합은 별도 색인 페이지로 만들지 않는다.

## M5 · 듀얼 모니터 검색 진입

`/dual-monitor-desk-calculator`는 “Dual monitor desk calculator”를 찾는 사람이 두 모니터를 돌렸을 때 책상 양옆과 키보드 앞 공간이 얼마나 남는지 확인하는 페이지다. 24·27·32인치 조합과 세로 방향, 각도별 링크는 한 도구에서 처리한다. 대표 주소만 사이트맵에 포함하고 설정 쿼리는 noindex로 제공한다. 실제 검색 수요는 집계 후 TV 페이지와 분리해 확인한다.

## M6 · 침대와 매트리스 비교

`/bed-size-comparison`에서 “bed size comparison”, “mattress size chart”, “Queen vs King”을 한 도구로 다룬다. 기본 HTML에 미국 Queen과 King의 변화량, 1인당 공간, 규격표와 출처를 제공한다. 국가와 규격을 바꾼 공유 주소는 noindex로 두고 대표 주소 하나만 사이트맵에 싣는다. TV, 모니터와 구분해 국가별 검색어와 방문 추이를 확인한다.

## M7 · 침실 배치

같은 침대 비교 페이지에서 3D 침실과 평면도를 제공한다. `?view=room`과 방 치수, 시점, 프레임 등을 포함한 공유 주소는 기존 쿼리 정책대로 noindex로 유지한다. 대표 페이지 설명에 침대 주변 여유 공간을 확인하는 용도를 반영했다.

## M8 · 침실 가구와 통로

침대 비교 대표 페이지 설명에 옷장과 협탁, 책상, 방문 개폐와 통로 검사를 반영했다. 가구별 좌표, 경첩 방향이나 통로 폭을 넣은 공유 링크도 noindex로 유지하고 개별 배치를 사이트맵에 넣지 않는다.

## M9 · 거실과 소파 비교

`/living-room-planner`는 소파 크기와 배치, TV 시청 위치를 함께 확인하는 영어 도구다. 초기 HTML에는 평면도와 가구 간격, 화면별 각도, 측정 가정을 포함한다. 쿼리가 없는 대표 주소만 사이트맵에 추가한다. 개인별 설정 링크는 noindex로 유지한다. 검색어와 유입은 TV·침실 페이지와 분리해 확인한다.

## M10 · 가구 반입

`/furniture-fit`은 현관과 문턱 통과, 복도 회전, 엘리베이터 적재, 계단 오르기와 계단참 회전을 확인하는 영어 도구다. 작업자 공간을 포함한 경로도 같은 주소에서 비교한다. 기본 HTML에 구간별 결과, 평면도, 여유 치수표, 자세와 경로의 가정을 렌더링한다. 홈과 거실에서 연결하며 대표 URL 하나만 사이트맵에 추가한다. 개별 치수와 자세를 담은 설정 링크는 noindex로 둔다.

## 의사결정 원칙

65인치와 75인치 비교를 첫 실험으로 두되 검색량 추정만으로 방문자 수를 약속하지 않는다. 20개 키워드를 20개 페이지로 자동 변환하지 않는다. 같은 의도의 변형은 한 도구에서 처리하고 별도 검색 페이지에는 그 조합에 맞는 치수, 공간 예시, 고유한 설명을 제공한다.

공개 후 실제 검색어, 국가, 기기, 노출, 클릭, 평균 순위와 관찰 기간을 기록한다. 검색 결과 노출을 전체 시장 검색량으로 해석하지 않는다. 비교 참여와 미리보기 사용률까지 보고 다음 기능을 선정한다.
