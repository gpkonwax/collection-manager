/** Reuse only idle sounds; an unfinished clip must always play to completion. */
export function createLandingSoundPlayer(src: string, volume: number): () => void {
  const sounds: HTMLAudioElement[] = [];
  return () => {
    let sound = sounds.find((audio) => audio.ended || audio.paused);
    if (!sound) {
      sound = new Audio(src);
      sounds.push(sound);
    }
    sound.volume = volume;
    sound.currentTime = 0;
    sound.play().catch(() => {});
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