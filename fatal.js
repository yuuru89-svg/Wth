// Shows a readable error over the page (asset 404s, failed start-up, ...).
// Useful on phones where there is no easy access to the console.
export function showFatal(message) {
  const box = document.getElementById('fatal');
  if (!box) return;
  box.textContent = message;
  box.hidden = false;
}
