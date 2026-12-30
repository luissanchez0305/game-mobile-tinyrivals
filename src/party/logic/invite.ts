/** Letters used in room codes, as in the database function party_create. */
const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{5}$/;

/** What the QR code holds. A phone's own camera app can open it too, when the app is installed. */
export const inviteLink = (code: string) => `tinyrivals://party/${code}`;

export const cleanCode = (text: string) => text.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const isCode = (text: string) => CODE.test(text);

/** The room code in a scanned QR code, or null when it is a code for something else. */
export function readInvite(scanned: string): string | null {
  const text = scanned.trim();
  const code = (/^(?:tinyrivals|https?|exp\+?[\w-]*):\/\/.*?\bparty\/([a-z]{5})\/?(?:[?#].*)?$/i.exec(text)?.[1] ?? text).toUpperCase();
  return isCode(code) ? code : null;
}
