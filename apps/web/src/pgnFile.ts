/** Named after the day on which the first of the games was finished. */
export const pgnFileName = (pgn: string, content: string): string => {
  const date = /\[Date "([\d.]+)"\]/.exec(pgn)?.[1]?.replaceAll('.', '-');
  return ['deck-chess', date, content].filter(Boolean).join('-') + '.pgn';
};

export const downloadPgn = (fileName: string, pgn: string): void => {
  const address = URL.createObjectURL(new Blob([pgn], { type: 'application/x-chess-pgn' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = fileName;
  link.click();
  // Not at once, because some browsers begin to read the file only after the click.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
};
