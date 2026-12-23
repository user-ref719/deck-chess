// Only the part of Node that the tools use, so that no type package is needed.
declare module 'node:child_process' {
  export function execFile(
    file: string,
    args: readonly string[],
    callback: (error: Error | null, stdout: string) => void,
  ): void;
}
declare module 'node:os' {
  export function availableParallelism(): number;
}
declare const process: { argv: readonly string[]; execPath: string };
