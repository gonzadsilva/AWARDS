import { useData } from '../context/DataContext';
import { useVotes } from '../context/VotesContext';
import type { Category } from './types';
import type { VoteUiState } from '../components/NomineeCard';

/** Estado de votación de una categoría PARA ESTE VISITANTE (nunca resultados). */
export function useCategoryVoting(category: Category | undefined) {
  const { settings, previewMode } = useData();
  const { myVotes, ready } = useVotes();
  const isOpen = Boolean(category && settings.voting_open && category.voting_open);
  const myVote = category ? myVotes.get(category.id) ?? null : null;

  const stateFor = (nomineeId: string): VoteUiState => {
    if (previewMode) return 'preview';
    if (myVote) return myVote === nomineeId ? 'voted-this' : 'voted-other';
    if (!isOpen) return 'closed';
    if (!ready) return 'loading';
    return 'open';
  };

  return { isOpen, myVote, stateFor };
}
