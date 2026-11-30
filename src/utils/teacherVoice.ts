import { SolutionStep } from '../types';

class TeacherVoiceEngine {
  private audioCache = new Map<string, string>();
  private currentAudio: HTMLAudioElement | null = null;
  private abortController: AbortController | null = null;
  private isSequenceCancelled = false;
  private playbackRate = 1.0;

  setRate(rate: number) {
    this.playbackRate = rate;
    if (this.currentAudio) {
      this.currentAudio.playbackRate = rate;
    }
  }

  stop() {
    this.isSequenceCancelled = true;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  private speakWithBrowserFallback(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve();
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'id-ID';
      utterance.rate = this.playbackRate * 0.96;
      utterance.pitch = 1.02;
      const voices = window.speechSynthesis.getVoices();
      const idVoice =
        voices.find((v) => v.name.toLowerCase().includes('indonesia')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('id'));
      if (idVoice) {
        utterance.voice = idVoice;
      }
      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();
      window.speechSynthesis.speak(utterance);
    });
  }

  private async fetchTeacherAudioUrl(text: string, signal: AbortSignal): Promise<string | null> {
    const cachedUrl = this.audioCache.get(text);
    if (cachedUrl) {
      return cachedUrl;
    }

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal,
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as { audioBase64?: string; mimeType?: string };
      if (!data.audioBase64) {
        return null;
      }

      const byteCharacters = atob(data.audioBase64);
      const byteNumbers = new Array<number>(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], {
        type: data.mimeType || 'audio/wav',
      });
      const objectUrl = URL.createObjectURL(blob);
      if (this.audioCache.size > 100) {
        const firstKey = this.audioCache.keys().next().value;
        if (firstKey) {
          const oldUrl = this.audioCache.get(firstKey);
          if (oldUrl) URL.revokeObjectURL(oldUrl);
          this.audioCache.delete(firstKey);
        }
      }
      this.audioCache.set(text, objectUrl);
      return objectUrl;
    } catch {
      return null;
    }
  }

  async speakText(text: string): Promise<void> {
    this.stop();
    this.isSequenceCancelled = false;
    const controller = new AbortController();
    this.abortController = controller;

    const url = await this.fetchTeacherAudioUrl(text, controller.signal);
    if (this.isSequenceCancelled || controller.signal.aborted) {
      return;
    }

    if (!url) {
      await this.speakWithBrowserFallback(text);
      return;
    }

    await new Promise<void>((resolve) => {
      const audio = new Audio(url);
      audio.playbackRate = this.playbackRate;
      this.currentAudio = audio;
      audio.onended = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve();
      };
      audio.onerror = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        void this.speakWithBrowserFallback(text).then(resolve);
      };
      audio.play().catch(() => {
        void this.speakWithBrowserFallback(text).then(resolve);
      });
    });
  }

  async playStepsSequentially(
    introText: string,
    steps: SolutionStep[],
    onStepActive: (stepIndex: number) => void,
    onDone: () => void
  ): Promise<void> {
    this.stop();
    this.isSequenceCancelled = false;

    const playChunk = async (text: string, nextPrefetchText?: string): Promise<boolean> => {
      if (this.isSequenceCancelled) return false;
      const controller = new AbortController();
      this.abortController = controller;
      const url = await this.fetchTeacherAudioUrl(text, controller.signal);
      if (this.isSequenceCancelled || controller.signal.aborted) return false;

      if (nextPrefetchText && !this.isSequenceCancelled) {
        void this.fetchTeacherAudioUrl(nextPrefetchText, controller.signal);
      }

      if (!url) {
        await this.speakWithBrowserFallback(text);
        return !this.isSequenceCancelled;
      }

      await new Promise<void>((resolve) => {
        const audio = new Audio(url);
        audio.playbackRate = this.playbackRate;
        this.currentAudio = audio;
        audio.onended = () => {
          if (this.currentAudio === audio) this.currentAudio = null;
          resolve();
        };
        audio.onerror = () => {
          if (this.currentAudio === audio) this.currentAudio = null;
          void this.speakWithBrowserFallback(text).then(resolve);
        };
        audio.play().catch(() => {
          void this.speakWithBrowserFallback(text).then(resolve);
        });
      });

      return !this.isSequenceCancelled;
    };

    onStepActive(-1);
    const continuedAfterIntro = await playChunk(introText, steps[0]?.voiceText);
    if (!continuedAfterIntro) {
      onDone();
      return;
    }

    for (let i = 0; i < steps.length; i++) {
      if (this.isSequenceCancelled) break;
      onStepActive(i);
      const ok = await playChunk(steps[i].voiceText, steps[i + 1]?.voiceText);
      if (!ok) break;
    }

    onDone();
  }
}

export const teacherVoice = new TeacherVoiceEngine();
