// Names of the keys saved in the browser (localStorage).
//
// The test version (develop branch) is published on the same site as the live
// one, under /develop/, and browsers share localStorage across a whole site. It
// uses its own prefix, so testing never touches the player's real progress.

const LIVE_PREFIX = 'aim-warmup';
const PREVIEW_PREFIX = 'aim-warmup-develop';

export function storageKey(name, pathname = globalThis.location?.pathname ?? '/') {
  const isPreview = pathname.split('/').includes('develop');
  return `${isPreview ? PREVIEW_PREFIX : LIVE_PREFIX}:${name}`;
}
