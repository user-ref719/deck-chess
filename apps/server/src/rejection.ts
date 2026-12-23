/** Fixed texts: an error never repeats what a client sent, so it cannot give a setup away. */
export const ERROR_TEXTS = {
  invalidMessage: 'The server did not understand this message.',
  invalidName: 'A name has 1 to 30 characters.',
  invalidTimeControl: 'This time control is not available.',
  invalidSetupTime: 'The time to build a setup is 1, 2 or 5 minutes.',
  invalidSetup: 'This is not a valid setup.',
  invalidSeriesLength: 'A series has 4, 6 or 8 games.',
  tooManyMessages: 'Too many messages at once.',
  serverFull: 'All rooms are in use. Please try again later.',
  roomNotFound: 'This room does not exist or has been closed.',
  roomFull: 'This room already has two players.',
  wrongPlayerToken: 'This seat belongs to another player.',
  alreadyInRoom: 'You are already in a room.',
  notInRoom: 'You are not in a room.',
  notInSetupPhase: 'Setups cannot be submitted now.',
  setupAlreadySubmitted: 'Your setup has already been submitted.',
  kingFileUsed: 'Your king has already started on this file in this series.',
  gameNotRunning: 'No game is running.',
  clockNotStarted: 'The game has not started yet.',
  notYourTurn: 'It is not your turn.',
  illegalMove: 'This move is not legal.',
  drawAlreadyOffered: 'You have already offered a draw.',
  noDrawOffer: 'There is no draw offer to accept.',
  noDrawToClaim: 'No draw can be claimed.',
  opponentNotAway: 'The opponent has not been away long enough.',
  gameNotFinished: 'The game is not over yet.',
  noRematchOffer: 'There is no rematch offer to accept.',
  noNextGame: 'There is no next game to wait for.',
  seriesNotRunning: 'No series is running.',
  seriesNotFinished: 'The series is not over yet.',
  internalError: 'Something went wrong on the server.',
} as const;

export type ErrorCode = keyof typeof ERROR_TEXTS;

/** Something a client asked for that the server refuses; anything else that is thrown is a bug. */
export class Rejection extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode) {
    super(ERROR_TEXTS[code]);
    this.code = code;
  }
}
