import { useState } from 'react';
import { PlusSquare, Share, Smartphone, X } from 'lucide-react';

const DISMISS_KEY = 'go_home_transit_ios_install_dismissed_v1';

function detectIosNotStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' &&
      window.navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;
  return !isStandalone;
}

/**
 * Compact, dismissible guide prompting iPhone Safari users to add the app to
 * their Home Screen for instant one-tap fullscreen launch.
 */
export function IosInstallBanner() {
  const [visible, setVisible] = useState(() => {
    try {
      if (window.localStorage.getItem(DISMISS_KEY) === '1') return false;
    } catch {
      // ignore storage errors
    }
    return detectIosNotStandalone();
  });
  const [expanded, setExpanded] = useState(false);

  if (!visible) return null;

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setVisible(false);
  };

  return (
    <div className="ios-install-card" role="region" aria-label="아이폰 홈 화면 추가 안내">
      <div className="ios-install-row">
        <span className="ios-install-icon">
          <Smartphone size={16} />
        </span>
        <button
          type="button"
          className="ios-install-trigger"
          onClick={() => setExpanded(prev => !prev)}
        >
          <strong>아이폰 앱처럼 홈 화면에 추가</strong>
          <span>{expanded ? '설명 닫기' : '탭 한 번으로 실행하기'}</span>
        </button>
        <button
          type="button"
          className="ios-install-close"
          onClick={handleDismiss}
          aria-label="안내 닫기"
        >
          <X size={15} />
        </button>
      </div>

      {expanded && (
        <ol className="ios-install-steps">
          <li>
            Safari 하단 메뉴의 <Share size={13} className="inline-ico" />{' '}
            <strong>공유</strong> 버튼을 누릅니다.
          </li>
          <li>
            목록에서 <PlusSquare size={13} className="inline-ico" />{' '}
            <strong>홈 화면에 추가</strong>를 선택합니다.
          </li>
          <li>
            오른쪽 위 <strong>추가</strong>를 누르면 바탕화면에{' '}
            <strong>「집으로」</strong> 아이콘이 생깁니다.
          </li>
        </ol>
      )}
    </div>
  );
}
