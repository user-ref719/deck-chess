/** The current time as a value that keeps the screen up to date. Only for use inside a component. */
export const ticks = (intervalMs: number): { readonly now: number } => {
  let now = $state(Date.now());
  $effect(() => {
    const timer = setInterval(() => {
      now = Date.now();
    }, intervalMs);
    return () => clearInterval(timer);
  });
  return {
    get now() {
      return now;
    },
  };
};
