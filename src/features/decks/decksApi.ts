import { requireSupabase } from '../../lib/requireSupabase'
import { toDeckColor, type DeckColor } from './deckColors'
import type { CardInput, DeckSettings, NewDeck } from './deckSchemas'

export type DeckRole = 'owner' | 'viewer' | 'copier' | 'editor'

export type DeckSummary = {
  id: string
  title: string
  subject: string | null
  description: string | null
  color: DeckColor
  ownerId: string
  updatedAt: string
  cardCount: number
  role: DeckRole
  ownerName: string | null
}

export type Card = {
  id: string
  deckId: string
  front: string
  back: string
  position: number
}

export type Deck = {
  id: string
  title: string
  subject: string | null
  description: string | null
  color: DeckColor
  ownerId: string
  cards: Card[]
}

type DeckRow = {
  id: string
  title: string
  subject: string | null
  description: string | null
  color: string
  owner_id: string
  updated_at: string
  cards: { count: number }[]
}

type CardRow = {
  id: string
  deck_id: string
  front: string
  back: string
  position: number
}

const toCard = (row: CardRow): Card => ({
  id: row.id,
  deckId: row.deck_id,
  front: row.front,
  back: row.back,
  position: row.position,
})

export async function listDecks(userId: string): Promise<DeckSummary[]> {
  const client = requireSupabase()
  const [decks, memberships] = await Promise.all([
    client
      .from('decks')
      .select('id, title, subject, description, color, owner_id, updated_at, cards(count)')
      .order('updated_at', { ascending: false })
      .returns<DeckRow[]>(),
    client
      .from('deck_members')
      .select('deck_id, role')
      .eq('user_id', userId)
      .returns<{ deck_id: string; role: DeckRole }[]>(),
  ])
  if (decks.error) throw decks.error
  if (memberships.error) throw memberships.error

  const roleByDeck = new Map(memberships.data.map((member) => [member.deck_id, member.role]))
  const sharedIds = decks.data.filter((row) => row.owner_id !== userId).map((row) => row.id)
  const ownerNames = new Map<string, string>()
  if (sharedIds.length > 0) {
    const names = await client.rpc('deck_owner_names', { target_decks: sharedIds })
    if (names.error) throw names.error
    for (const row of (names.data ?? []) as { deck_id: string; owner_name: string }[]) {
      ownerNames.set(row.deck_id, row.owner_name)
    }
  }
  return decks.data.map((row) => ({
    id: row.id,
    title: row.title,
    subject: row.subject,
    description: row.description,
    color: toDeckColor(row.color),
    ownerId: row.owner_id,
    updatedAt: row.updated_at,
    cardCount: row.cards[0]?.count ?? 0,
    role: row.owner_id === userId ? 'owner' : (roleByDeck.get(row.id) ?? 'viewer'),
    ownerName: ownerNames.get(row.id) ?? null,
  }))
}

export async function getDeck(deckId: string): Promise<Deck> {
  const { data, error } = await requireSupabase()
    .from('decks')
    .select('id, title, subject, description, color, owner_id, cards(id, deck_id, front, back, position)')
    .eq('id', deckId)
    .order('position', { referencedTable: 'cards', ascending: true })
    .single<{
      id: string
      title: string
      subject: string | null
      description: string | null
      color: string
      owner_id: string
      cards: CardRow[]
    }>()
  if (error) throw error
  return {
    id: data.id,
    title: data.title,
    subject: data.subject,
    description: data.description,
    color: toDeckColor(data.color),
    ownerId: data.owner_id,
    cards: data.cards.map(toCard),
  }
}

export async function createDeck(deck: NewDeck): Promise<string> {
  const { data, error } = await requireSupabase().rpc('create_deck', {
    deck_title: deck.title,
    deck_subject: deck.subject,
    deck_cards: deck.cards,
  })
  if (error) throw error
  return data as string
}

export async function updateDeckDetails(deckId: string, details: DeckSettings) {
  const { error } = await requireSupabase()
    .from('decks')
    .update({
      title: details.title,
      subject: details.subject || null,
      description: details.description || null,
      color: details.color,
    })
    .eq('id', deckId)
  if (error) throw error
}

export async function deleteDeck(deckId: string) {
  const { error } = await requireSupabase().from('decks').delete().eq('id', deckId)
  if (error) throw error
}

export async function addCard(deckId: string, card: CardInput, position: number) {
  const { error } = await requireSupabase()
    .from('cards')
    .insert({ deck_id: deckId, front: card.front, back: card.back, position })
  if (error) throw error
}

export async function updateCard(cardId: string, card: CardInput) {
  const { error } = await requireSupabase()
    .from('cards')
    .update({ front: card.front, back: card.back })
    .eq('id', cardId)
  if (error) throw error
}

export async function moveCard(first: Card, second: Card) {
  const client = requireSupabase()
  const updates = await Promise.all([
    client.from('cards').update({ position: second.position }).eq('id', first.id),
    client.from('cards').update({ position: first.position }).eq('id', second.id),
  ])
  const failed = updates.find((result) => result.error)
  if (failed?.error) throw failed.error
}

export async function deleteCard(cardId: string) {
  const { error } = await requireSupabase().from('cards').delete().eq('id', cardId)
  if (error) throw error
}

export async function getDeckRole(deckId: string): Promise<DeckRole | null> {
  const { data, error } = await requireSupabase().rpc('deck_role', { target_deck: deckId })
  if (error) throw error
  return (data as DeckRole | null) ?? null
}
