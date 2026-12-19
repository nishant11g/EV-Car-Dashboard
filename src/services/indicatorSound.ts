/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Ishmin Motors EV Cockpit - Automotive Indicator Relay Sound Synthesizer
 * Produces alternating mechanical "tik" (ON) and "tak" (OFF) turn-signal clicks
 * synchronized with Left Indicator, Right Indicator, and Hazard / Parking flashers.
 */

class IndicatorSoundService {
  private ctx: AudioContext | null = null;
  private unlockBound = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    // Avoid double audio when running standalone Cluster Presentation on Display 1
    if (window.location.search.includes('mode=cluster_standalone')) {
      return null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Will resume on next user interaction
      });
    }

    if (!this.unlockBound) {
      this.unlockBound = true;
      const unlock = () => {
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }

    return this.ctx;
  }

  public prime() {
    this.ensureContext();
  }

  /**
   * Plays one half of the automotive flasher relay cycle:
   *  - isTick = true  -> crisp higher-pitched "tik" (lamp ON / relay engage)
   *  - isTick = false -> slightly lower softer "tak" (lamp OFF / relay release)
   */
  public playRelayClick(isTick: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'running') {
      this.triggerClick(ctx, isTick);
    } else if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (ctx.state === 'running') {
            this.triggerClick(ctx, isTick);
          }
        })
        .catch(() => {
          // ignore autoplay block prior to user gesture
        });
    }
  }

  private triggerClick(ctx: AudioContext, isTick: boolean) {
    const now = ctx.currentTime;

    // 1. Primary mechanical relay body (short pitched woody click)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'triangle';
    if (isTick) {
      bodyOsc.frequency.setValueAtTime(1420, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(520, now + 0.018);
      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(0.32, now + 0.002);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
    } else {
      bodyOsc.frequency.setValueAtTime(980, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(360, now + 0.02);
      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.linearRampToValueAtTime(0.24, now + 0.002);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);
    }
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.03);

    // 2. Crisp contact snap transient (gives the tactile dashboard switch feel)
    const snapOsc = ctx.createOscillator();
    const snapGain = ctx.createGain();
    snapOsc.type = 'sine';
    snapOsc.frequency.setValueAtTime(isTick ? 2950 : 2150, now);
    snapOsc.frequency.exponentialRampToValueAtTime(isTick ? 1100 : 780, now + 0.009);
    snapGain.gain.setValueAtTime(0.0001, now);
    snapGain.gain.linearRampToValueAtTime(isTick ? 0.16 : 0.12, now + 0.0012);
    snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.011);
    snapOsc.connect(snapGain);
    snapGain.connect(ctx.destination);
    snapOsc.start(now);
    snapOsc.stop(now + 0.015);
  }
}

export const indicatorSound = new IndicatorSoundService();
