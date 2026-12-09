/** Opens the top bar's wallet picker from anywhere on the page, such as the "where you stand" panel. */

export const OPEN_EVENT = 'fathom:wallet-picker';

export function openWalletPicker(target: Pick<EventTarget, 'dispatchEvent'> = window) {
  target.dispatchEvent(new Event(OPEN_EVENT));
}
