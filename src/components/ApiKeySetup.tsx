import { ExternalLink, KeyRound, ShieldCheck } from 'lucide-react';

export function ApiKeySetup() {
  return (
    <main className="setup-screen">
      <div className="setup-card">
        <div className="setup-icon">
          <KeyRound size={28} strokeWidth={2.2} />
        </div>
        <h1>집으로 · 대중교통 귀가 안내</h1>
        <p className="setup-lead">
          앱을 실행하면 현재 위치에서 등록한 집까지 대중교통 경로를 바로 안내합니다.
          시작하려면 <code>VITE_GOOGLE_MAPS_API_KEY</code> 환경 변수가 필요합니다.
        </p>

        <section className="setup-section">
          <h2>빠르게 시작하기 (Maps Demo Key)</h2>
          <ol className="setup-steps">
            <li>
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1"
                target="_blank"
                rel="noreferrer"
              >
                Maps Demo Key 페이지 <ExternalLink size={13} />
              </a>
              에서 Google 계정으로 로그인합니다.
            </li>
            <li>약관 동의 후 데모 키를 발급받아 복사합니다.</li>
            <li>
              프로젝트 루트에 <code>.env</code> 파일을 만들고 아래처럼 추가한 뒤
              개발 서버를 다시 시작하세요.
            </li>
          </ol>
          <pre className="setup-code">
            VITE_GOOGLE_MAPS_API_KEY=발급받은_API_키
          </pre>
          <p className="setup-note">
            데모 키는 일일 한도가 있는 무료 프로토타이핑용이며, 실제 서비스 운영 시에는{' '}
            <a
              href="https://console.cloud.google.com/google/maps-apis/credentials?utm_campaign=gmp_git_agentskills_v1"
              target="_blank"
              rel="noreferrer"
            >
              Google Cloud Console
            </a>
            에서 정식 키를 발급하고 HTTP Referrer 및 사용 API 제한을 설정하세요.
          </p>
        </section>

        <section className="setup-section setup-apis">
          <h2>
            <ShieldCheck size={16} /> 필요한 Google Cloud API
          </h2>
          <ul>
            <li>Maps JavaScript API</li>
            <li>Places API (New)</li>
            <li>Routes API</li>
          </ul>
        </section>

        <footer className="setup-footer">
          Google Maps Platform 사용 시{' '}
          <a
            href="https://cloud.google.com/maps-platform/terms?utm_campaign=gmp_git_agentskills_v1"
            target="_blank"
            rel="noreferrer"
          >
            서비스 약관
          </a>
          이 적용되며, 프로덕션 환경에서는 요금이 발생할 수 있습니다.
        </footer>
      </div>
    </main>
  );
}
