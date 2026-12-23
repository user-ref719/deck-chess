import { isValidSetupCode, SERIES_LENGTHS, type SeriesLength } from 'rules';
import { type ClientMessage, SETUP_MINUTES, type SetupMinutes, type TimeControl } from './protocol.ts';
import { type ErrorCode, Rejection } from './rejection.ts';

type Fields = Readonly<Record<string, unknown>>;

type Parsers = { [Type in ClientMessage['type']]: (fields: Fields) => ClientMessage };

const MAX_NAME_LENGTH = 30;
const FORBIDDEN_IN_NAMES = /[\p{Cc}\p{Cs}\p{Bidi_Control}]/u;
const INITIAL_SECONDS = { min: 15, max: 3 * 60 * 60 };
const INCREMENT_SECONDS = { min: 0, max: 3 * 60 };

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown, code: ErrorCode = 'invalidMessage'): string => {
  if (typeof value !== 'string') throw new Rejection(code);
  return value;
};

const optional = <T>(value: unknown, parse: (value: unknown) => T): T | undefined =>
  value === undefined || value === null ? undefined : parse(value);

const playerName = (value: unknown): string => {
  const name = text(value, 'invalidName').trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH || FORBIDDEN_IN_NAMES.test(name)) {
    throw new Rejection('invalidName');
  }
  return name;
};

const setupCode = (value: unknown): string => {
  const code = text(value, 'invalidSetup');
  if (!isValidSetupCode(code)) throw new Rejection('invalidSetup');
  return code;
};

const wholeNumber = (value: unknown, { min, max }: { min: number; max: number }): number => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Rejection('invalidTimeControl');
  }
  return value;
};

const timeControl = (value: unknown): TimeControl => {
  if (!isFields(value)) throw new Rejection('invalidTimeControl');
  return {
    initialSeconds: wholeNumber(value.initialSeconds, INITIAL_SECONDS),
    incrementSeconds: wholeNumber(value.incrementSeconds, INCREMENT_SECONDS),
  };
};

/** Null must be sent on purpose: it means free play. */
const seriesLength = (value: unknown): SeriesLength | null => {
  if (value === null) return null;
  const length = SERIES_LENGTHS.find(allowed => allowed === value);
  if (!length) throw new Rejection('invalidSeriesLength');
  return length;
};

const setupMinutes = (value: unknown): SetupMinutes => {
  const minutes = SETUP_MINUTES.find(allowed => allowed === value);
  if (!minutes) throw new Rejection('invalidSetupTime');
  return minutes;
};

const PARSERS: Parsers = {
  'room:create': fields => ({
    type: 'room:create',
    seriesLength: seriesLength(fields.seriesLength),
    timeControl: timeControl(fields.timeControl),
    // A page that was opened before this choice existed does not send it.
    setupMinutes: optional(fields.setupMinutes, setupMinutes) ?? 1,
    playerName: playerName(fields.playerName),
    defaultSetup: optional(fields.defaultSetup, setupCode),
  }),
  'room:join': fields => ({
    type: 'room:join',
    roomId: text(fields.roomId),
    playerName: playerName(fields.playerName),
    defaultSetup: optional(fields.defaultSetup, setupCode),
  }),
  'room:reconnect': fields => ({
    type: 'room:reconnect',
    roomId: text(fields.roomId),
    playerToken: text(fields.playerToken),
  }),
  'setup:default': fields => ({ type: 'setup:default', setup: optional(fields.setup, setupCode) }),
  'setup:submit': fields => ({ type: 'setup:submit', setup: setupCode(fields.setup) }),
  move: fields => ({ type: 'move', uci: text(fields.uci) }),
  'draw:claim': fields => ({ type: 'draw:claim', uci: optional(fields.uci, text) }),
  keepalive: () => ({ type: 'keepalive' }),
  'draw:offer': () => ({ type: 'draw:offer' }),
  'draw:accept': () => ({ type: 'draw:accept' }),
  resign: () => ({ type: 'resign' }),
  'win:claim': () => ({ type: 'win:claim' }),
  'rematch:offer': () => ({ type: 'rematch:offer' }),
  'rematch:accept': () => ({ type: 'rematch:accept' }),
  'game:next': () => ({ type: 'game:next' }),
  'series:leave': () => ({ type: 'series:leave' }),
};

const isMessageType = (value: string): value is ClientMessage['type'] => Object.hasOwn(PARSERS, value);

const parseJson = (json: string): unknown => {
  try {
    return JSON.parse(json);
  } catch {
    // The original error quotes the message, which may contain a setup.
    throw new Rejection('invalidMessage');
  }
};

/** Trusts nothing about `json`; throws a `Rejection` unless it is a complete, well-formed message. */
export const parseMessage = (json: string): ClientMessage => {
  const fields = parseJson(json);
  if (!isFields(fields)) throw new Rejection('invalidMessage');
  const type = text(fields.type);
  if (!isMessageType(type)) throw new Rejection('invalidMessage');
  return PARSERS[type](fields);
};
