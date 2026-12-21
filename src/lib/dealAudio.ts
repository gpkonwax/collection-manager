import shuffleSfx from '@/assets/card-shuffle.mp3';
import landSfx from '@/assets/card-land.mp3';
import { createDealSound } from '@/lib/dealResources';

export const shuffleSound = createDealSound(shuffleSfx, 1);
export const landingSound = createDealSound(landSfx, 0.5625);

// The landing clip outlasts the gap between cards, so up to three overlap.
const LANDING_VOICES = 3;

/**
 * Call synchronously inside the click that leads to a deal (Collect Assets).
 * A real opening starts the deal long after that click, by which time some
 * browsers refuse to start sound; priming keeps the deal sounds allowed.
 */
export function primeDealAudio(): void {
  shuffleSound.prime(1);
  landingSound.prime(LANDING_VOICES);
}
