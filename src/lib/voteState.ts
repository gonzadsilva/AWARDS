import { useData } from '../context/DataContext';
import { useVotes } from '../context/VotesContext';
import type { Category } from './types';
import type { VoteUiState } from '../components/NomineeCard';

/**
 * Se votan las ternas de contenido (clips) y las menciones especiales.
 * Las de datos de la comunidad se anuncian con el dato y la de moderadores es
 * un agradecimiento sin ganador.
 * (El servidor aplica la misma regla en cast_vote, no depende solo de esto.)
 */
export { isVotableCategory, hasWinner } from './categoryKinds';
import { isVotableCategory } from './categoryKinds';

/** Estado de votación de una categoría PARA ESTE VISITANTE (nunca resultados). */
export function useCategoryVoting(category: Category | undefined) {
  const { settings, previewMode } = useData();
  const { myVotes, ready } = useVotes();
  const votable = isVotableCategory(category);
  const isOpen = Boolean(category && votable && settings.voting_open && category.voting_open);
  const myVote = category && votable ? myVotes.get(category.id) ?? null : null;

  const stateFor = (nomineeId: string): VoteUiState => {
    if (!votable) return 'not-votable';
    if (previewMode) return 'preview';
    if (myVote) return myVote === nomineeId ? 'voted-this' : 'voted-other';
    if (!isOpen) return 'closed';
    if (!ready) return 'loading';
    return 'open';
  };

  return { votable, isOpen, myVote, stateFor };
}

/**
 * ¿Terminaron las votaciones? Sí cuando se cierra el interruptor general o
 * cuando todas las categorías votables están cerradas. Recién ahí se muestra
 * la sección de ganadores en la home (y su link en el menú).
 */
export function useVotingFinished() {
  const { settings, categories, loading } = useData();
  if (loading) return false;
  const votable = categories.filter(isVotableCategory);
  return !settings.voting_open || (votable.length > 0 && votable.every((c) => !c.voting_open));
}
