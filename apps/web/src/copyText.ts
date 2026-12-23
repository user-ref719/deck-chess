/** Returns whether it worked: browsers block copying without HTTPS, or if the user has forbidden it. */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/** Copies a setup code and returns what to tell the player about it. */
export const copyCode = async (code: string): Promise<string> =>
  (await copyText(code))
    ? `Copied ${code}.`
    : `The browser blocked copying. Select and copy the code by hand: ${code}`;
