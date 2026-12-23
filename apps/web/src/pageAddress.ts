import { SETUP_MINUTES, type SetupMinutes } from 'server/protocol';

/** The pages that can be opened by their address. A room and an analysis board add more to theirs. */
const LINKED_PAGES = ['analysis', 'computer', 'decks', 'credits', 'help'] as const;
export type LinkedPage = (typeof LINKED_PAGES)[number];

export const HOME_ADDRESS = './';

export const pageAddress = (page: LinkedPage): string => `./?${page}`;

/** The time to build is only for those who have not joined yet. */
export const roomAddress = (roomId: string, setupMinutes: SetupMinutes = 1): string =>
  `./?room=${encodeURIComponent(roomId)}${setupMinutes === 1 ? '' : `&build=${setupMinutes}`}`;

/** The explanation of the game, with the way back to an invitation. */
export const invitedHelpAddress = (roomId: string, setupMinutes: SetupMinutes): string =>
  `${roomAddress(roomId, setupMinutes)}&help`;

export interface PageAddress {
  roomId?: string;
  /** What the invite link says about the time to build a setup. The server alone decides how long it really is. */
  setupMinutes?: SetupMinutes;
  page?: LinkedPage;
}

/** What the page is to show first. A room comes before everything else, except for the explanation of the game. */
export const readAddress = (query: string): PageAddress => {
  const parameters = new URLSearchParams(query);
  const roomId = parameters.get('room');
  const setupMinutes = SETUP_MINUTES.find(minutes => String(minutes) === parameters.get('build')) ?? 1;
  if (roomId) return { roomId, setupMinutes, ...(parameters.has('help') && { page: 'help' }) };
  const page = LINKED_PAGES.find(name => parameters.has(name));
  return page ? { page } : {};
};
