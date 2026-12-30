// Glyph widths of Anybody 800 at 128% width, in em. Used to size product names so the pack never hides a letter.
const W = { 0: 0.808, 1: 0.776, 2: 0.832, 3: 0.832, 4: 0.808, 5: 0.824, 6: 0.832, 7: 0.752, 8: 0.816, 9: 0.832, A: 0.992, B: 0.92, C: 0.912, D: 0.912, E: 0.8, F: 0.736, G: 0.952, H: 0.936, I: 0.424, J: 0.904, K: 0.856, L: 0.712, M: 1.192, N: 1.056, O: 0.952, P: 0.864, Q: 0.952, R: 0.882, S: 0.92, T: 0.888, U: 0.952, V: 0.936, W: 1.352, X: 0.928, Y: 0.952, Z: 0.824, a: 0.896, b: 0.904, c: 0.84, d: 0.904, e: 0.896, f: 0.636, g: 0.912, h: 0.888, i: 0.392, j: 0.416, k: 0.84, l: 0.392, m: 1.296, n: 0.88, o: 0.904, p: 0.904, q: 0.904, r: 0.88, s: 0.88, t: 0.72, u: 0.88, v: 0.848, w: 1.24, x: 0.872, y: 0.832, z: 0.768, '-': 0.624 };
const word = (w) => [...w].reduce((n, c) => n + (W[c] ?? 0.9) - 0.02, 0);
/** Width in em of the longest word in a name (letter-spacing of -0.02em included). */
export const longest = (name) => +Math.max(...name.split(' ').map(word)).toFixed(2);
/** Width in em when the name is set on two lines at most, split where it is narrowest. */
export const twoLines = (name) => { const w = name.split(' '); if (w.length < 3) return longest(name); return +Math.min(...w.slice(1).map((_, i) => Math.max(word(w.slice(0, i + 1).join(' ')), word(w.slice(i + 1).join(' '))))).toFixed(2); };
