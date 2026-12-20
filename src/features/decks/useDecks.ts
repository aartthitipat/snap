import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../auth/authContext'
import {
  addCard,
  createDeck,
  deleteCard,
  deleteDeck,
  getDeck,
  getDeckRole,
  listDecks,
  moveCard,
  updateCard,
  updateDeckDetails,
} from './decksApi'
import type { Card } from './decksApi'
import type { CardInput, DeckSettings, NewDeck } from './deckSchemas'

export const deckKeys = {
  all: ['decks'] as const,
  list: (userId: string | undefined) => ['decks', 'list', userId] as const,
  detail: (deckId: string) => ['decks', 'detail', deckId] as const,
  role: (deckId: string) => ['decks', 'role', deckId] as const,
}

export function useDeckList() {
  const { user } = useAuth()
  return useQuery({
    queryKey: deckKeys.list(user?.id),
    enabled: isSupabaseConfigured && Boolean(user),
    queryFn: () => listDecks(user?.id ?? ''),
  })
}

export function useDeck(deckId: string | undefined) {
  return useQuery({
    queryKey: deckKeys.detail(deckId ?? ''),
    enabled: isSupabaseConfigured && Boolean(deckId),
    queryFn: () => getDeck(deckId ?? ''),
  })
}

export function useDeckRole(deckId: string | undefined) {
  return useQuery({
    queryKey: deckKeys.role(deckId ?? ''),
    enabled: isSupabaseConfigured && Boolean(deckId),
    queryFn: () => getDeckRole(deckId ?? ''),
  })
}

export function useDeckMutations(deckId?: string) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: deckKeys.all })

  return {
    createDeck: useMutation({ mutationFn: (deck: NewDeck) => createDeck(deck), onSuccess: refresh }),
    updateDetails: useMutation({
      mutationFn: (details: DeckSettings) => updateDeckDetails(deckId ?? '', details),
      onSuccess: refresh,
    }),
    deleteDeck: useMutation({ mutationFn: (id: string) => deleteDeck(id), onSuccess: refresh }),
    addCard: useMutation({
      mutationFn: ({ card, position }: { card: CardInput; position: number }) =>
        addCard(deckId ?? '', card, position),
      onSuccess: refresh,
    }),
    updateCard: useMutation({
      mutationFn: ({ cardId, card }: { cardId: string; card: CardInput }) => updateCard(cardId, card),
      onSuccess: refresh,
    }),
    moveCard: useMutation({
      mutationFn: ({ first, second }: { first: Card; second: Card }) => moveCard(first, second),
      onSuccess: refresh,
    }),
    deleteCard: useMutation({ mutationFn: (cardId: string) => deleteCard(cardId), onSuccess: refresh }),
  }
}
