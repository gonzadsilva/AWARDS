import { useData } from '../context/DataContext';
import { useVotes } from '../context/VotesContext';
import type { Category } from './types';
import type { VoteUiState } from '../components/NomineeCard';

/**
 * Solo las categorías de CLIPS se votan. Las de comunidad/estadísticas muestran
 * a sus nominados, pero el ganador lo define el organizador.
 * (El servidor aplica la misma regla en cast_vote, no depende solo de esto.)
 */
export const isVotableCategory = (c: Pick<Category, 'kind'> | undefined | null) => c?.kind === 'clip';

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
