import type { Category, CategoryKind } from './types';

/** Textos y reglas de cada tipo de categoría (un solo lugar para todo el sitio y el panel). */
export const KIND_INFO: Record<
  CategoryKind,
  { group: string; groupText: string; short: string; adminHint: string; votable: boolean; winner: boolean }
> = {
  community: {
    group: 'Datos de la comunidad',
    groupText: 'Estas no se votan: se anuncian directo con el dato.',
    short: 'Dato de la comunidad',
    adminHint: 'Sin votación. Se anuncia con el dato (panel de creador / Analytics de Kick o el bot del chat).',
    votable: false,
    winner: true,
  },
  clip: {
    group: 'Ternas de contenido',
    groupText: 'Los clips preseleccionados del año. Dale play y votá: acá decide la comunidad.',
    short: 'Terna de contenido',
    adminHint: 'Vota la comunidad. Preseleccioná 4–5 clips por terna (nunca subas todo el material sin filtrar).',
    votable: true,
    winner: true,
  },
  mention: {
    group: 'Menciones especiales',
    groupText: 'Personas nominadas de la comunidad. La gente vota entre ellas, igual que con los clips.',
    short: 'Mención especial',
    adminHint: 'Vota la comunidad. Nominá 3–5 candidatos.',
    votable: true,
    winner: true,
  },
  mods: {
    group: 'Mención especial: moderadores',
    groupText: 'No se vota ni tiene un único ganador: es un agradecimiento a todo el equipo de moderación.',
    short: 'Agradecimiento',
    adminHint: 'Sin votación ni ganador. Cargá a cada moderador como "nominado" y se muestran todos juntos.',
    votable: false,
    winner: false,
  },
};

export const KIND_ORDER: CategoryKind[] = ['community', 'clip', 'mention', 'mods'];

type K = Pick<Category, 'kind'> | undefined | null;
export const isVotableCategory = (c: K) => !!c && KIND_INFO[c.kind]?.votable === true;
export const hasWinner = (c: K) => !!c && KIND_INFO[c.kind]?.winner !== false;
export const VOTABLE_KINDS: CategoryKind[] = KIND_ORDER.filter((k) => KIND_INFO[k].votable);

/**
 * ¿Terminaron las votaciones? Interruptor general cerrado, o todas las ternas
 * votables (activas) cerradas. Es la misma regla que usa el servidor para
 * calcular los ganadores (y permitir publicarlos).
 */
export function isVotingFinished(settings: { voting_open: boolean }, categories: Category[]) {
  const votable = categories.filter((c) => c.is_active && isVotableCategory(c));
  return !settings.voting_open || (votable.length > 0 && votable.every((c) => !c.voting_open));
}
