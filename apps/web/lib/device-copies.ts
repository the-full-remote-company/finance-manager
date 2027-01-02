/**
 * Deletes everything the service worker has stored on this device (feature
 * 001, FR-035e; feature 013, FR-003 and FR-004).
 *
 * For every moment after which nobody is signed in. The browser's own storage
 * is out of reach from here: the server has it emptied with the same answer.
 */
export async function deleteOfflineCopy(): Promise<void> {
  if (typeof caches === "undefined") return;
  const keys = await caches.keys();
  await Promise.all(keys.map((key) => caches.delete(key)));
}
