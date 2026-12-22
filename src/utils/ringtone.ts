const RING_MS = 1700;
const SECOND_RING_MS = RING_MS + 600;

class RingtoneGenerator {
  private audioCtx: AudioContext | null = null;
  private isPlaying = false;
  private endTimer?: number;
  private secondRingTimer?: number;

  start(loop = false) {
    if (this.isPlaying) return;
    this.play(loop ? 'continuous' : 'single');
    if (!loop) this.endTimer = window.setTimeout(() => this.stop(), RING_MS + 100);
  }

  ringTwice(onSecondRing: () => void, onComplete: () => void) {
    this.stop();
    this.play('double');
    // Keep the screen sequence running even on devices where audio is unavailable.
    this.secondRingTimer = window.setTimeout(onSecondRing, SECOND_RING_MS);
    this.endTimer = window.setTimeout(() => {
      this.stop();
      onComplete();
    }, SECOND_RING_MS + RING_MS);
  }

  private play(mode: 'continuous' | 'single' | 'double') {
    this.isPlaying = true;
    try {
      const AudioContextClass = window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      this.audioCtx = ctx;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});

      const volume = ctx.createGain();
      volume.connect(ctx.destination);
      const start = ctx.currentTime;
      const scheduleRing = (at: number) => {
        const end = at + RING_MS / 1000;
        volume.gain.setValueAtTime(0, at);
        volume.gain.linearRampToValueAtTime(0.12, at + 0.1);
        if (mode === 'continuous') return;
        volume.gain.setValueAtTime(0.12, end - 0.2);
        volume.gain.exponentialRampToValueAtTime(0.001, end);
        volume.gain.setValueAtTime(0, end);
      };
      scheduleRing(start);
      if (mode === 'double') scheduleRing(start + SECOND_RING_MS / 1000);

      // Both tones share the same envelope and audio clock.
      for (const frequency of [440, 480]) {
        const oscillator = ctx.createOscillator();
        oscillator.frequency.value = frequency;
        oscillator.connect(volume);
        oscillator.start(start);
      }
    } catch (error) {
      console.warn('Ringtone unavailable', error);
    }
  }

  stop() {
    window.clearTimeout(this.secondRingTimer);
    window.clearTimeout(this.endTimer);
    this.secondRingTimer = undefined;
    this.endTimer = undefined;
    this.isPlaying = false;
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      void this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
  }
}

export const ringtone = new RingtoneGenerator();
