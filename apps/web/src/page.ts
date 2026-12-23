/** On phones the pressed button may be far below the board. */
export const showTopOfPage = (): void => window.scrollTo(0, 0);

/** Scrolls the list, but not the page, until `item` is in its middle; without an item to the beginning. */
export const centerIn = (list: Element, item: Element | null): void => {
  if (!item) return list.scrollTo(0, 0);
  // Not scrollIntoView(), which would scroll the page as well.
  const [frame, box] = [list.getBoundingClientRect(), item.getBoundingClientRect()];
  list.scrollBy(
    box.left + box.width / 2 - frame.left - frame.width / 2,
    box.top + box.height / 2 - frame.top - frame.height / 2,
  );
};
