import { useEffect } from 'react';

// What a race writes down by itself, whoever starts it: how good the others have become, what you have shot down in all,
// your times, and which tips and lessons you have seen. After a ride in the sandbox all of it is as it was before.
const WRITES = ['motomad-field', 'motomad-tally', 'motomad-times', 'motomad-tips', 'motomad-lesson'];
export function useUntouched() {
  useEffect(() => {
    const was = WRITES.map((k) => [k, localStorage.getItem(k)]), back = () => was.forEach(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); });
    window.addEventListener('pagehide', back); return () => { window.removeEventListener('pagehide', back); back(); };
  }, []);
}
