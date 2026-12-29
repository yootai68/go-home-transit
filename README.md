# 집으로 · 대중교통 귀가 안내 (iPhone 웹앱 / PWA)

아이폰 홈 화면에 추가해 **앱처럼 탭 한 번으로 실행**하면 현재 GPS 위치에서 등록한 **집**까지 가는 **대중교통(지하철·버스·철도)** 귀가 경로를 즉시 탐색·안내하는 웹앱입니다.

## 주요 기능

- **실행 즉시 귀가 경로 자동 탐색**: 현재 위치 확인 후 저장된 집까지의 대중교통 최적·대안 경로 자동 계산
- **집 주소 등록 & 30일 좌표 자동 갱신**: Places API (New) 자동완성 검색 및 `localStorage` 저장 (`placeId` 기반 갱신)
- **경로 정렬·필터 & 시간 지정**: 최적 / 최소 환승 / 최소 도보, 전체 / 지하철 / 버스 / 철도, 지금 출발 / 출발·도착 시간 지정
- **노선 색상 지도 & 상세 타임라인**: 공식 노선 색상 폴리라인, 도보 점선, 구간 클릭 시 해당 정류장으로 지도 이동
- **실시간 귀가 안내 모드**: 직선 잔여 거리 표시, 현재 구간 강조, 도착 근처(120m 이내) 진동 및 Web Audio 차임벨 알림
- **iPhone PWA 최적화**: 180×180 PNG Apple Touch Icon, Safe Area 여백, 포커스 자동 확대 방지(`16px`), 하단 시트 스와이프, App Shell Service Worker(`public/sw.js`)

## 배포 방법 (HTTPS 필수)

iPhone Safari의 GPS(`navigator.geolocation`)와 Service Worker는 **HTTPS 주소**에서만 동작합니다.

### 옵션 A. Vercel (비공개 저장소 무료 HTTPS 권장)

1. [Vercel](https://vercel.com/new)에서 이 GitHub 저장소(`yootai68/go-home-transit`)를 Import 합니다.
2. **Environment Variables**에 아래 변수를 추가합니다.
   - `VITE_GOOGLE_MAPS_API_KEY` = 발급받은 Google Maps Platform API 키
3. **Deploy**를 클릭합니다. (`vercel.json` 설정 포함)

### 옵션 B. Netlify / Cloudflare Pages

- Build command: `npm run build`
- Publish directory: `dist`
- Environment Variable: `VITE_GOOGLE_MAPS_API_KEY`
- SPA 리다이렉트(`public/_redirects`) 포함

### 옵션 C. GitHub Pages (GitHub Actions 자동 배포)

1. 저장소 **Settings → General → Change visibility**에서 Public으로 전환합니다. *(무료 계정의 GitHub Pages는 Public 저장소에서만 지원됩니다.)*
2. **Settings → Secrets and variables → Actions**에서 `VITE_GOOGLE_MAPS_API_KEY` 시크릿을 추가합니다.
3. **Settings → Pages → Source**를 **GitHub Actions**로 변경합니다.
4. `main` 브랜치에 push하거나 Actions 탭의 **Deploy to GitHub Pages** 워크플로를 수동 실행하면 자동 배포됩니다.

## 아이폰 홈 화면에 추가

1. iPhone **Safari**로 배포된 `https://...` 주소에 접속합니다.
2. 하단 **공유(□↑)** → **「홈 화면에 추가」** → **「추가」**를 탭합니다.
3. 홈 화면의 **「집으로」** 아이콘을 탭하면 주소창 없는 전체화면으로 실행됩니다.

## Google Maps Platform 설정

활성화할 API:
- **Maps JavaScript API**
- **Places API (New)**
- **Routes API**

API 키 발급:
- 무료 프로토타이핑: [Maps Demo Key](https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1)
- 프로덕션: [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentskills_v1) (반드시 HTTP Referrer 및 사용 API 제한 설정)

## 로컬 개발

```bash
cp .env.example .env   # VITE_GOOGLE_MAPS_API_KEY 입력
npm install
npm run dev
```

## CI / CD 워크플로

- `.github/workflows/ci.yml`: `main` push / PR 시 자동 타입 체크(`tsc -b --noEmit`), 린트(`oxlint`), 프로덕션 빌드(`vite build`) 검증
- `.github/workflows/deploy-pages.yml`: GitHub Pages 자동 배포 (`VITE_BASE_PATH=/<repo>/` 자동 적용)

## 참고 사항

- 대한민국 지역에서는 Google Maps 대중교통(`TRANSIT`) 길찾기를 사용합니다.
- Google Maps Platform 사용 시 [서비스 약관](https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentskills_v1)이 적용되며, 프로덕션 환경에서는 Google Cloud 결제 계정에 요금이 발생할 수 있습니다.
