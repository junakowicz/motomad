// Which copy of the game this is, small, in a corner of the main menu. The words
// come from vite.stamp.js by way of the page's head.
export const isLocal = (host, dev = false) => dev || /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]$)|\.(local|localhost)$/.test(host);

export default function Version() {
  const [code, time, changed] = (document.querySelector('meta[name="build"]')?.content || '').split('|');
  if (!code) return null;
  return (
    <div className="mm-version" data-testid="version">
      <b>{isLocal(window.location.hostname, import.meta.env.DEV) ? 'LOCAL COPY' : 'PUBLIC SITE'}</b>
      <span>{time} · {code}{changed ? ' + changes' : ''}</span>
    </div>
  );
}
