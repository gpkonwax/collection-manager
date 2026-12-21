import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDealSound, warmUniqueDealImages } from '@/lib/dealResources';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('invisible deal resource optimization', () => {
  it('reuses finished landing sounds at the original volume from the beginning', () => {
    const sounds: any[] = [];
    vi.stubGlobal('Audio', class {
      ended = false;
      paused = true;
      currentTime = 0;
      volume = 1;
      play = vi.fn(() => { this.paused = false; return Promise.resolve(); });
      constructor(public src: string) { sounds.push(this); }
    });
    const { play } = createDealSound('card-land.mp3', 0.5625);
    play();
    sounds[0].ended = true;
    sounds[0].currentTime = 2;
    play();
    expect(sounds).toHaveLength(1);
    expect(sounds[0].play).toHaveBeenCalledTimes(2);
    expect(sounds[0].currentTime).toBe(0);
    expect(sounds[0].volume).toBe(0.5625);
  });

  it('does not interrupt a landing sound that is still playing', () => {
    const sounds: any[] = [];
    vi.stubGlobal('Audio', class {
      ended = false;
      paused = false;
      currentTime = 0;
      volume = 1;
      play = vi.fn(() => Promise.resolve());
      constructor(public src: string) { sounds.push(this); }
    });
    const { play } = createDealSound('card-land.mp3', 0.5625);
    play();
    sounds[0].currentTime = 0.25;
    play();
    expect(sounds).toHaveLength(2);
    expect(sounds[0].currentTime).toBe(0.25);
    expect(sounds[1].play).toHaveBeenCalledOnce();
  });

  describe('priming during the click', () => {
    function stubAudio() {
      const sounds: any[] = [];
      vi.stubGlobal('Audio', class {
        ended = false;
        paused = true;
        muted = false;
        currentTime = 0;
        volume = 1;
        play = vi.fn(() => { this.paused = false; return Promise.resolve(); });
        pause = vi.fn(() => { this.paused = true; });
        constructor(public src: string) { sounds.push(this); }
      });
      return sounds;
    }

    it('unlocks sounds silently and later plays those same sounds audibly', async () => {
      const sounds = stubAudio();
      const sound = createDealSound('card-land.mp3', 0.5625);
      sound.prime(3);
      expect(sounds).toHaveLength(3);
      expect(sounds.every((audio) => audio.muted)).toBe(true);
      await Promise.resolve();
      await Promise.resolve();
      expect(sounds.every((audio) => audio.paused && !audio.muted)).toBe(true);

      const played = sound.play();
      expect(sounds).toHaveLength(3);
      expect(played).toBe(sounds[0]);
      expect(played.muted).toBe(false);
      expect(played.volume).toBe(0.5625);
      expect(played.paused).toBe(false);
    });

    it('never silences or stops a deal that starts before priming settles', async () => {
      const sounds = stubAudio();
      const sound = createDealSound('card-shuffle.mp3', 1);
      sound.prime(1);
      const played = sound.play();
      await Promise.resolve();
      await Promise.resolve();
      expect(sounds).toHaveLength(1);
      expect(played.muted).toBe(false);
      expect(played.paused).toBe(false);
      expect(played.pause).not.toHaveBeenCalled();
    });

    it('leaves a sound that is still playing audibly untouched', async () => {
      const sounds = stubAudio();
      const sound = createDealSound('card-land.mp3', 0.5625);
      sound.play();
      sound.prime(1);
      await Promise.resolve();
      await Promise.resolve();
      expect(sounds[0].muted).toBe(false);
      expect(sounds[0].pause).not.toHaveBeenCalled();
    });
  });

  it('loads repeated artwork once while starting every unique source immediately', async () => {
    const load = vi.fn(async () => true);
    await warmUniqueDealImages(['one', 'one', 'two', null], load, 6000);
    expect(load.mock.calls).toEqual([['one'], ['two']]);
  });

  it('keeps failures best-effort and leaves no completion timeout behind', async () => {
    vi.useFakeTimers();
    await expect(warmUniqueDealImages(['one'], async () => { throw Error('offline'); }, 6000)).resolves.toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('retains the six-second maximum wait without cancelling ongoing image work', async () => {
    vi.useFakeTimers();
    const finished = vi.fn();
    const pending = warmUniqueDealImages(['one'], () => new Promise(() => {}), 6000).then(finished);
    await vi.advanceTimersByTimeAsync(5999);
    expect(finished).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(finished).toHaveBeenCalledOnce();
  });
});