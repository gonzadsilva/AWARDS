import { hasWinner } from './categoryKinds';
import type { Category, Nominee, Winner } from './types';

/**
 * Diapositivas del modo presentación, en orden:
 * portada → por cada terna: la terna, sus nominados de a uno, todos los nominados juntos,
 * el podio si lo hay (3° y 2° puesto) y, si ya está definido, la revelación del ganador
 * (la presentación lo publica en la web cuando lo revela) y, si el ganador tiene un clip
 * cargado, su clip (misma pantalla, un paso más).
 * Los datos de la comunidad con un solo nominado no se muestran antes: van directo a la revelación.
 * → agradecimiento a los moderadores → cierre (outro con los créditos).
 *
 * Cada diapositiva tiene una clave estable (va en la URL, ?s=...) para que al recargar
 * o al actualizarse los datos se siga en el mismo lugar.
 */
export type Slide =
  | { type: 'cover'; key: string }
  | { type: 'terna'; key: string; category: Category; number: number; count: number; mystery: boolean }
  | { type: 'nominee'; key: string; category: Category; number: number; nominee: Nominee; index: number; count: number }
  | { type: 'lineup'; key: string; stage: string; category: Category; number: number; nominees: Nominee[]; hasWinner: boolean }
  | { type: 'podium'; key: string; stage: string; category: Category; number: number; step: 3 | 2; second: Nominee | null; third: Nominee | null }
  | {
      type: 'winner';
      key: string;
      stage: string;
      category: Category;
      number: number;
      nominee: Nominee;
      nominees: Nominee[];
      second: Nominee | null;
      third: Nominee | null;
      /** Terna de un solo nominado: no se muestra antes, se revela directo. */
      mystery: boolean;
      /** ¿Ya está publicado en la web? */
      published: boolean;
      /** Paso siguiente a la revelación: el clip del ganador (solo si tiene uno cargado). */
      clip: boolean;
    }
  | { type: 'mods'; key: string; category: Category; mods: Nominee[] }
  | { type: 'end'; key: string };

/** Las diapositivas que abren un bloque (se usan para saltar de terna en terna y en el índice). */
export const isSectionStart = (s: Slide) => s.type === 'cover' || s.type === 'terna' || s.type === 'mods' || s.type === 'end';

/**
 * Clave de animación: "todos los nominados" y "ganador" comparten escenario, así la
 * revelación ocurre sobre la misma pantalla (sin transición entre diapositivas).
 */
export const stageKey = (s: Slide) => ('stage' in s ? s.stage : s.key);

export function buildSlides(
  categories: Category[],
  nomineesByCategory: Map<string, Nominee[]>,
  winners: Winner[],
  nomineeById: Map<string, Nominee>,
): { slides: Slide[]; totalTernas: number } {
  const ternas = categories.filter((c) => c.kind !== 'mods');
  // Ganadores definidos (publicados o no): al admin el servidor le envía todos;
  // al público, solo los publicados.
  const winnerOf = new Map(winners.filter((w) => w.nominee_id).map((w) => [w.category_id, w]));
  const slides: Slide[] = [{ type: 'cover', key: 'inicio' }];

  ternas.forEach((category, i) => {
    const number = i + 1;
    const list = nomineesByCategory.get(category.id) ?? [];
    // Dato de la comunidad con un solo nominado: es el ganador, así que no se muestra antes.
    const mystery = category.kind === 'community' && list.length === 1;
    slides.push({ type: 'terna', key: category.slug, category, number, count: list.length, mystery });

    const w = hasWinner(category) ? winnerOf.get(category.id) : undefined;
    const pick = (id: string | null | undefined) => {
      const n = id ? nomineeById.get(id) : undefined;
      return n && n.category_id === category.id ? n : null;
    };
    const winner = pick(w?.nominee_id);
    const second = winner ? pick(w?.second_id) : null;
    const third = winner ? pick(w?.third_id) : null;
    const stage = `${category.slug}/final`;

    if (!mystery) {
      list.forEach((nominee, j) =>
        slides.push({ type: 'nominee', key: `${category.slug}/${j + 1}`, category, number, nominee, index: j, count: list.length }),
      );
      // Todos juntos: con 2 o más nominados (o siempre que haya un ganador para revelar).
      if (list.length >= 2 || winner) {
        slides.push({ type: 'lineup', key: `${category.slug}/todos`, stage, category, number, nominees: list, hasWinner: !!winner });
      }
    }
    // Podio: primero el 3° puesto, después el 2°, y al final el ganador.
    const podiumStage = `${category.slug}/podio`;
    if (third) slides.push({ type: 'podium', key: `${category.slug}/tercero`, stage: podiumStage, category, number, step: 3, second, third });
    if (second) slides.push({ type: 'podium', key: `${category.slug}/segundo`, stage: podiumStage, category, number, step: 2, second, third });
    if (winner) {
      const base = { type: 'winner', stage, category, number, nominee: winner, nominees: list, second, third, mystery, published: !!w?.revealed } as const;
      slides.push({ ...base, key: `${category.slug}/ganador`, clip: false });
      // El clip del ganador se muestra recién acá, al final de la terna.
      if (winner.video_type && winner.video_url) slides.push({ ...base, key: `${category.slug}/ganador/clip`, clip: true });
    }
  });

  for (const category of categories.filter((c) => c.kind === 'mods')) {
    slides.push({ type: 'mods', key: `gracias-${category.slug}`, category, mods: nomineesByCategory.get(category.id) ?? [] });
  }

  slides.push({ type: 'end', key: 'fin' });
  return { slides, totalTernas: ternas.length };
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
