/** The pages that can be opened by their address. A room and an analysis board add more to theirs. */
const LINKED_PAGES = ['analysis', 'computer', 'decks', 'credits'] as const;
export type LinkedPage = (typeof LINKED_PAGES)[number];

export const HOME_ADDRESS = './';

export const pageAddress = (page: LinkedPage): string => `./?${page}`;

export const roomAddress = (roomId: string): string => `./?room=${encodeURIComponent(roomId)}`;

/** What the page is to show first. A room comes before everything else. */
export const readAddress = (query: string): { roomId?: string; page?: LinkedPage } => {
  const parameters = new URLSearchParams(query);
  const roomId = parameters.get('room');
  if (roomId) return { roomId };
  const page = LINKED_PAGES.find(name => parameters.has(name));
  return page ? { page } : {};
};
