import React, { useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';

export const LandscapeGuard: React.FC = () => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  const tryLockLandscape = async () => {
    try {
      const docEl = document.documentElement;
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      }
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      if (orient && typeof orient.lock === 'function') {
        await orient.lock('landscape');
      }
    } catch {
      // Orientation lock is browser-restricted outside installed PWA / fullscreen
    }
  };

  return (
    <div className="landscape-guard" role="dialog" aria-modal="true" aria-label="Mode horizontal requis">
      <div className="landscape-guard-card">
        <div className="rotate-phone-anim" aria-hidden="true">
          <Smartphone size={44} strokeWidth={1.8} color="#34d399" />
        </div>
        <h2 className="display-font" style={{ margin: '14px 0 8px', fontSize: 22, color: '#fff' }}>
          Tournez votre écran à l’horizontal
        </h2>
        <p style={{ margin: '0 0 18px', fontSize: 14, lineHeight: 1.5, color: '#cbd5e1' }}>
          <strong>Lilian Missions</strong> se joue en mode paysage dès l’accueil pour profiter de
          toute la gare de Paris-Austerlitz.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" className="btn-primary" onClick={tryLockLandscape}>
            <Maximize2 size={16} />
            Passer en plein écran paysage
          </button>
          <button
            type="button"
            className="landscape-skip-link"
            onClick={() => setDismissed(true)}
          >
            Continuer malgré tout
          </button>
        </div>
      </div>
    </div>
  );
};
