export interface DealSound {
  /** Call inside a click: silently unlocks idle sounds so they may play later without one. */
  prime(count?: number): void;
  /** Play from the start at the configured volume; returns the element so the caller can stop it. */
  play(): HTMLAudioElement;
}

interface SoundSlot {
  audio: HTMLAudioElement;
  /** True once taken for audible playback, so a late priming callback leaves it alone. */
  claimed: boolean;
}

function startPlayback(audio: HTMLAudioElement): Promise<void> {
  try {
    return Promise.resolve(audio.play());
  } catch (error) {
    return Promise.reject(error);
  }
}

/**
 * Browsers may refuse sound that starts long after the last click (a real pack
 * opening waits on the wallet and the chain). Priming plays each idle element
 * muted during the click, which keeps that element allowed to play later.
 * Only idle sounds are reused; an unfinished clip always plays to completion.
 */
export function createDealSound(src: string, volume: number): DealSound {
  const slots: SoundSlot[] = [];
  const isIdle = (audio: HTMLAudioElement) => audio.ended || audio.paused;
  return {
    prime(count = 1) {
      while (slots.length < count) slots.push({ audio: new Audio(src), claimed: false });
      for (const slot of slots) {
        const { audio } = slot;
        if (!isIdle(audio)) continue;
        slot.claimed = false;
        audio.muted = true;
        const settle = (unlocked: boolean) => {
          if (slot.claimed) return;
          if (unlocked) {
            audio.pause();
            audio.currentTime = 0;
          }
          audio.muted = false;
        };
        startPlayback(audio).then(() => settle(true), () => settle(false));
      }
    },
    play() {
      let slot = slots.find((candidate) => !candidate.claimed || isIdle(candidate.audio));
      if (!slot) {
        slot = { audio: new Audio(src), claimed: true };
        slots.push(slot);
      }
      slot.claimed = true;
      const { audio } = slot;
      audio.muted = false;
      audio.volume = volume;
      audio.currentTime = 0;
      startPlayback(audio).catch(() => {});
      return audio;
    },
  };
}

/** Share duplicate work without changing the sources or delaying unique images. */
export async function warmUniqueDealImages(
  urls: Array<string | null | undefined>,
  load: (url: string) => Promise<unknown>,
  maxWaitMs: number,
): Promise<void> {
  const unique = [...new Set(urls.filter((url): url is string => !!url))];
  if (!unique.length) return;
  let timer: ReturnType<typeof setTimeout>;
  try {
    await Promise.race([
      Promise.allSettled(unique.map((url) => load(url))),
      new Promise<void>((resolve) => { timer = setTimeout(resolve, maxWaitMs); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}