import { expect, type Locator, type Page, type WebSocketRoute } from '@playwright/test';
import type { ClientMessage } from '../../apps/server/src/protocol.ts';

const FILES = 'abcdefgh';

export interface RoomChoice {
  timeControl?: string;
  /** The number of games; without it the room is for free play. */
  seriesLength?: 4 | 6 | 8;
}

/** One person with a browser of their own. */
export class Player {
  readonly page: Page;
  readonly name: string;
  readonly #connections: WebSocketRoute[] = [];
  #server: WebSocketRoute | undefined;
  #isOffline = false;

  private constructor(page: Page, name: string) {
    this.page = page;
    this.name = name;
  }

  static async open(page: Page, name: string): Promise<Player> {
    const player = new Player(page, name);
    page.on('pageerror', error => {
      throw error;
    });
    await player.#controlNetwork();
    return player;
  }

  button(name: string | RegExp): Locator {
    return this.page.getByRole('button', { name, exact: true });
  }

  text(text: string | RegExp): Locator {
    return this.page.getByText(text);
  }

  async createRoom({ timeControl = '5+3', seriesLength }: RoomChoice = {}): Promise<string> {
    await this.page.goto('/');
    await this.button(/Play online with a friend/).click();
    await this.page.getByLabel('Your name').fill(this.name);
    await this.chooseFormat(seriesLength);
    await this.page.getByRole('radio', { name: timeControl }).check();
    await this.button('Create the room').click();
    return await this.page.locator('.link').innerText();
  }

  async chooseFormat(seriesLength: RoomChoice['seriesLength']): Promise<void> {
    if (!seriesLength) return await this.page.getByRole('radio', { name: 'Free play' }).check();
    await this.page.getByRole('radio', { name: `${seriesLength} games` }).check();
  }

  async join(inviteLink: string): Promise<void> {
    await this.page.goto(inviteLink);
    await this.page.getByLabel('Your name').fill(this.name);
    await this.button('Join the game').click();
  }

  async submitClassicalSetup(): Promise<void> {
    await this.button('Classical').click();
    await this.button('Ready').click();
  }

  async submitSetup(code: string): Promise<void> {
    await this.button('Saved setups').click();
    await this.importSetup(code);
    await this.button('Ready').click();
  }

  /** The saved setups have to be open. */
  async importSetup(code: string): Promise<void> {
    await this.page.getByLabel('Setup code to import').fill(code);
    await this.button('Import').click();
  }

  /** Takes a piece out of the pocket and presses a square with it, as on a phone. */
  async placeFromPocket(piece: string, square: string): Promise<void> {
    await this.button(piece).first().click();
    await this.#pressSquare(square);
  }

  async resign(): Promise<void> {
    await this.button('Resign').click();
    await this.button('Yes, resign').click();
  }

  async expectScore(gameNumber: string, score: string): Promise<void> {
    await expect(this.page.getByLabel('Score')).toHaveText(new RegExp(`^${gameNumber}\\s*\\S.*\\s${score}\\s`));
  }

  /** The codes in one of the lists of earlier setups, the latest one first. */
  async expectEarlierSetups(label: string, codes: readonly string[]): Promise<void> {
    const strips = this.page.getByRole('list', { name: label }).getByRole('img');
    await expect(strips).toHaveCount(codes.length);
    for (const [index, code] of codes.entries()) await expect(strips.nth(index)).toHaveAccessibleName(code);
  }

  /** Goes around the page, as somebody would who wants to cheat. */
  sendToServer(message: ClientMessage): void {
    this.#server?.send(JSON.stringify(message));
  }

  /** Clicks the two squares of a move on the board, from whichever side this player sees it. */
  async move(from: string, to: string): Promise<void> {
    await expect(this.text('Your move')).toBeVisible({ timeout: 15_000 });
    await this.press(from, to);
  }

  /** The same on one device, where there is no turn to wait for. */
  async press(from: string, to: string): Promise<void> {
    await this.#pressSquare(from);
    await this.#pressSquare(to);
  }

  /** Cuts the page off from the server, as a phone in a tunnel is. */
  goOffline(): void {
    this.#isOffline = true;
    for (const connection of this.#connections.splice(0)) void connection.close({ code: 1001 });
  }

  goOnline(): void {
    this.#isOffline = false;
  }

  async #pressSquare(square: string): Promise<void> {
    const board = this.page.locator('cg-board');
    const box = await board.boundingBox();
    if (!box) throw new Error('No board is shown');
    const isWhiteBelow = (await this.page.locator('.cg-wrap.orientation-white').count()) > 0;
    const [column, row] = [FILES.indexOf(square.charAt(0)), Number(square.charAt(1)) - 1];
    const [x, y] = isWhiteBelow ? [column, 7 - row] : [7 - column, row];
    const position = { x: ((x + 0.5) * box.width) / 8, y: ((y + 0.5) * box.height) / 8 };
    await board.click({ position, force: true });
  }

  async #controlNetwork(): Promise<void> {
    await this.page.route('**/health', route => (this.#isOffline ? route.abort() : route.continue()));
    await this.page.routeWebSocket('**/ws', connection => {
      this.#connections.push(connection);
      this.#server = connection.connectToServer();
    });
  }
}
