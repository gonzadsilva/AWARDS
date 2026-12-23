import { hasWinner } from './categoryKinds';
import type { Category, Nominee, Winner } from './types';

/**
 * Diapositivas del modo presentación, en orden:
 * portada → por cada terna: la terna, sus nominados de a uno y (si ya se publicó) el ganador
 * → agradecimiento a los moderadores → cierre.
 *
 * Cada diapositiva tiene una clave estable (va en la URL, ?s=...) para que al recargar
 * o al actualizarse los datos se siga en el mismo lugar.
 */
export type Slide =
  | { type: 'cover'; key: string }
  | { type: 'terna'; key: string; category: Category; number: number; count: number }
  | { type: 'nominee'; key: string; category: Category; number: number; nominee: Nominee; index: number; count: number }
  | { type: 'winner'; key: string; category: Category; number: number; nominee: Nominee }
  | { type: 'mods'; key: string; category: Category; mods: Nominee[] }
  | { type: 'end'; key: string };

/** Las diapositivas que abren un bloque (se usan para saltar de terna en terna y en el índice). */
export const isSectionStart = (s: Slide) => s.type !== 'nominee' && s.type !== 'winner';

export function buildSlides(
  categories: Category[],
  nomineesByCategory: Map<string, Nominee[]>,
  winners: Winner[],
  nomineeById: Map<string, Nominee>,
): { slides: Slide[]; totalTernas: number } {
  const ternas = categories.filter((c) => c.kind !== 'mods');
  // El servidor solo envía los ganadores publicados; igual se vuelve a chequear.
  const winnerOf = new Map(winners.filter((w) => w.revealed && w.nominee_id).map((w) => [w.category_id, w.nominee_id!]));
  const slides: Slide[] = [{ type: 'cover', key: 'inicio' }];

  ternas.forEach((category, i) => {
    const number = i + 1;
    const list = nomineesByCategory.get(category.id) ?? [];
    slides.push({ type: 'terna', key: category.slug, category, number, count: list.length });
    list.forEach((nominee, j) =>
      slides.push({ type: 'nominee', key: `${category.slug}/${j + 1}`, category, number, nominee, index: j, count: list.length }),
    );
    const winnerId = hasWinner(category) ? winnerOf.get(category.id) : undefined;
    const winner = winnerId ? nomineeById.get(winnerId) : undefined;
    if (winner && winner.category_id === category.id) {
      slides.push({ type: 'winner', key: `${category.slug}/ganador`, category, number, nominee: winner });
    }
  });

  for (const category of categories.filter((c) => c.kind === 'mods')) {
    slides.push({ type: 'mods', key: `gracias-${category.slug}`, category, mods: nomineesByCategory.get(category.id) ?? [] });
  }

  slides.push({ type: 'end', key: 'fin' });
  return { slides, totalTernas: ternas.length };
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
