/**
 * What may be logged about an unexpected error: its kind and where it happened. The message is left
 * out, because it may quote a value that is still secret, such as a setup.
 */
export const withoutMessage = (error: unknown): { errorName: string; at: string[] } => {
  if (!(error instanceof Error)) return { errorName: typeof error, at: [] };
  const at = (error.stack ?? '')
    .split('\n')
    .map(line => line.trim())
    .filter(line => /^at .*:\d+:\d+\)?$/.test(line));
  return { errorName: error.name, at };
};
