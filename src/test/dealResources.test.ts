import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLandingSoundPlayer, warmUniqueDealImages } from '@/lib/dealResources';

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
    const play = createLandingSoundPlayer('card-land.mp3', 0.5625);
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
    const play = createLandingSoundPlayer('card-land.mp3', 0.5625);
    play();
    sounds[0].currentTime = 0.25;
    play();
    expect(sounds).toHaveLength(2);
    expect(sounds[0].currentTime).toBe(0.25);
    expect(sounds[1].play).toHaveBeenCalledOnce();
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