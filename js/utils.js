/**
 * ============================================
 * SMALL HELPERS (utils.js)
 * ============================================
 * Shared functions used by more than one class.
 */

/**
 * Escape a string so it is safe to insert into HTML.
 * The API text and the player name both come from outside,
 * so we never drop them into the page as raw HTML.
 */
function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
