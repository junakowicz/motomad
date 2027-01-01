// The money of the wasteland: copper rivets. Bitomer paid its miners with them, and every town still takes them.
// In the code and in saved games it is called scrap, as it was at first. On the screen it is always rivets.
export const rivets = (n, big = false) => { const w = /^[+\-−]?(1|one)$/i.test(String(n).trim()) ? 'rivet' : 'rivets'; return `${n} ${big ? w.toUpperCase() : w}`; };
