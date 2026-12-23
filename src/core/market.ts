import { INGREDIENTS, type Ingredient } from './data/ingredients';
import { clamp, rng } from './rng';

export interface Offer { ingredient: Ingredient; price: number; change: number; sale: boolean }

export const PRICE_LOW = 0.75;
export const PRICE_HIGH = 1.3;

/**
 * Today's market. Prices drift on two slow waves plus a little daily noise and always stay between
 * 75% and 130% of normal; two items a day are on sale. Same day and bakery, same prices.
 */
export function marketOffers(seed: number, day: number): Offer[] {
  const stock = INGREDIENTS.filter((i) => !i.rare || i.rare.includes(day % 7));
  const r = rng(`${seed}:sale:${day}`);
  const sales = new Set([stock[Math.floor(r() * stock.length)]!.id, stock[Math.floor(r() * stock.length)]!.id]);
  return stock.map((i) => {
    const phase = rng(`${seed}:${i.id}`)() * Math.PI * 2;
    const noise = rng(`${seed}:${i.id}:${day}`)() - 0.5;
    const wave = 1 + 0.09 * Math.sin(day / 3 + phase) + 0.05 * Math.sin(day / 7.3 + phase * 2) + noise * 0.1;
    const sale = sales.has(i.id);
    const factor = clamp(wave * (sale ? 0.8 : 1), PRICE_LOW, PRICE_HIGH);
    return { ingredient: i, price: Math.max(1, Math.round(i.price * factor)), change: factor - 1, sale };
  });
}

/** Buying five or more packs of one thing takes 10% off that line. */
export const lineTotal = (price: number, packs: number) => Math.max(1, Math.round(price * packs * (packs >= 5 ? 0.9 : 1)));
