/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit v0.3 - Seamless Fiery Run Boot Splash Overlay
 * Matches the emteria.OS bootanimation.zip and Android 16 SplashScreen pixel-for-pixel
 * on pure black (#000000), dissolving automatically once IVI & Cluster finish loading.
 */

import React, { useEffect, useState } from 'react';

interface BootSplashOverlayProps {
  isReady: boolean;
  onComplete?: () => void;
  maxWaitMs?: number;
}

export const BootSplashOverlay: React.FC<BootSplashOverlayProps> = ({
  isReady,
  onComplete,
  maxWaitMs = 6000,
}) => {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('visible');
  const [failsafeReady, setFailsafeReady] = useState<boolean>(false);

  // Failsafe ceiling so a disconnected secondary display can never trap the cockpit on the logo
  useEffect(() => {
    const failsafeTimer = window.setTimeout(() => {
      setFailsafeReady(true);
    }, maxWaitMs);
    return () => window.clearTimeout(failsafeTimer);
  }, [maxWaitMs]);

  // Dissolve automatically as soon as IVI + Cluster report ready (or failsafe triggers)
  useEffect(() => {
    if ((!isReady && !failsafeReady) || phase !== 'visible') {
      return;
    }

    const fadeStartTimer = window.setTimeout(() => {
      setPhase('fading');
    }, 120);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
      onComplete?.();
    }, 570);

    return () => {
      window.clearTimeout(fadeStartTimer);
      window.clearTimeout(doneTimer);
    };
  }, [isReady, failsafeReady, phase, onComplete]);

  if (phase === 'done') return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] bg-black flex items-center justify-center select-none transition-opacity duration-450 ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <img
        src="/assets/aistudio/Ishmin_Firey_run_25dce96d.png"
        alt="Ishmin Motors"
        className="w-[72%] max-w-[740px] max-h-[72%] object-contain"
      />
    </div>
  );
};
