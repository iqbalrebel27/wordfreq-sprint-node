// Fastest top-10 word frequency in Node.
//
// One pass over the raw bytes, no string allocated per word occurrence:
//  - words of <= 2 letters count directly in a 1024-entry array,
//  - words of 3..12 letters are packed into two 32-bit integers (5 bits per
//    letter, first six in `lo`, next six in `hi`; the length is implicit in
//    the magnitude) and counted in an open-addressing table over typed
//    arrays, so identity is exact integer equality,
//  - longer words go to a second byte table keyed by a rolling hash plus
//    length, always verified by a full byte comparison, so hash collisions
//    can never merge two different words.
// The top 10 are then selected in one pass over the distinct words only:
// first the 10th-highest count as a threshold, then insertion into a
// 10-slot list ordered by count descending, word ascending. For packed
// words the lexicographic order is the order of the left-aligned packed
// integers (zero padding sorts before any letter, so a word that begins
// another comes first), so strings are materialised only for the answer.
import fs from 'node:fs';

const inDir = process.argv[2] || '/input';
const outDir = process.argv[3] || '/output';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const n = buf.length;

// <= 2 letters: direct array, index is the packed word (< 1024).
const small = new Int32Array(1024);
const smallSlots = [];

// 3..12 letters: packed-integer table.
let cap = 1024;
while (cap * 24 < n) cap <<= 1;
let mask = cap - 1;
let los = new Int32Array(cap);
let his = new Int32Array(cap);
let counts = new Int32Array(cap);
let used = 0;
let slots = [];

// > 12 letters: byte table, allocated only if such a word appears.
let lcap = 0, lmask = 0, lused = 0;
let lstarts = null, llens = null, lcounts = null, lhash = null, lslots = null;

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) { i++; continue; }
  const s = i;
  let lo = 0, hi = 0, len = 0;
  while (i < n && len < 6) {
    c = buf[i];
    if (c < 97 || c > 122) break;
    lo = (lo << 5) | (c - 96);
    len++; i++;
  }
  if (len === 6) {
    while (i < n && len < 12) {
      c = buf[i];
      if (c < 97 || c > 122) break;
      hi = (hi << 5) | (c - 96);
      len++; i++;
    }
    if (len === 12) {
      while (i < n) {
        c = buf[i];
        if (c < 97 || c > 122) break;
        len++; i++;
      }
    }
  }
  if (len <= 2) {
    if (small[lo]++ === 0) smallSlots.push(lo);
    continue;
  }
  if (len > 12) {
    let h = (lo ^ hi ^ len) | 0;
    for (let j = s + 12; j < i; j++) h = (Math.imul(h, 33) ^ buf[j]) | 0;
    if (!lcap) {
      lcap = 1024; lmask = 1023;
      lstarts = new Int32Array(lcap); llens = new Int32Array(lcap);
      lcounts = new Int32Array(lcap); lhash = new Int32Array(lcap);
      lslots = [];
    }
    if (lused * 10 > lcap * 7) {
      const os = lstarts, ol = llens, oc = lcounts, oh = lhash;
      lcap <<= 1; lmask = lcap - 1;
      lstarts = new Int32Array(lcap); llens = new Int32Array(lcap);
      lcounts = new Int32Array(lcap); lhash = new Int32Array(lcap);
      lslots = [];
      for (let j = 0; j < os.length; j++) {
        if (!oc[j]) continue;
        let hh = oh[j]; hh ^= hh >>> 13;
        let k = hh & lmask;
        while (lcounts[k]) k = (k + 1) & lmask;
        lstarts[k] = os[j]; llens[k] = ol[j]; lcounts[k] = oc[j]; lhash[k] = oh[j];
        lslots.push(k);
      }
    }
    let hh = h; hh ^= hh >>> 13;
    let k = hh & lmask;
    for (;;) {
      if (!lcounts[k]) {
        lstarts[k] = s; llens[k] = len; lcounts[k] = 1; lhash[k] = h;
        lused++; lslots.push(k);
        break;
      }
      if (lhash[k] === h && llens[k] === len &&
          buf.compare(buf, s, s + len, lstarts[k], lstarts[k] + len) === 0) {
        lcounts[k]++;
        break;
      }
      k = (k + 1) & lmask;
    }
    continue;
  }
  if (used * 10 > cap * 7) {
    const olo = los, ohi = his, oc = counts;
    cap <<= 1; mask = cap - 1;
    los = new Int32Array(cap); his = new Int32Array(cap); counts = new Int32Array(cap);
    slots = [];
    for (let j = 0; j < olo.length; j++) {
      if (!oc[j]) continue;
      let h = Math.imul(olo[j] ^ ohi[j], 2654435761); h ^= h >>> 13;
      let k = h & mask;
      while (counts[k]) k = (k + 1) & mask;
      los[k] = olo[j]; his[k] = ohi[j]; counts[k] = oc[j];
      slots.push(k);
    }
  }
  let h = Math.imul(lo ^ hi, 2654435761); h ^= h >>> 13;
  let k = h & mask;
  for (;;) {
    if (!counts[k]) {
      los[k] = lo; his[k] = hi; counts[k] = 1;
      used++; slots.push(k);
      break;
    }
    if (los[k] === lo && his[k] === hi) { counts[k]++; break; }
    k = (k + 1) & mask;
  }
}

// Threshold: the 10th-highest count (0 when there are at most 10 distinct).
let thresh = 0;
if (used + lused + smallSlots.length > 10) {
  const tc = [];
  const tcAdd = (c) => {
    if (tc.length === 10 && c <= tc[9]) return;
    let j = tc.length;
    while (j > 0 && tc[j - 1] < c) j--;
    tc.splice(j, 0, c);
    if (tc.length > 10) tc.length = 10;
  };
  for (let x = 0; x < slots.length; x++) tcAdd(counts[slots[x]]);
  for (let x = 0; x < smallSlots.length; x++) tcAdd(small[smallSlots[x]]);
  if (lslots) for (let x = 0; x < lslots.length; x++) tcAdd(lcounts[lslots[x]]);
  thresh = tc[9];
}

const decode = (lo, hi) => {
  let w = '', a = 0, t = lo;
  while (t) { a++; t >>= 5; }
  for (let j = a - 1; j >= 0; j--) w += String.fromCharCode(96 + ((lo >> (5 * j)) & 31));
  let b = 0; t = hi;
  while (t) { b++; t >>= 5; }
  for (let j = b - 1; j >= 0; j--) w += String.fromCharCode(96 + ((hi >> (5 * j)) & 31));
  return w;
};

let out = '';
if (!lused) {
  // Packed lexicographic order: left-aligned lo, then left-aligned hi.
  const etop = []; // [alignedLo, alignedHi, count, lo, hi]
  const considerPacked = (lo, hi, c) => {
    let a = 0, t = lo;
    while (t) { a++; t >>= 5; }
    const alo = lo << (30 - 5 * a);
    let ahi = 0;
    if (hi) {
      let b = 0; t = hi;
      while (t) { b++; t >>= 5; }
      ahi = hi << (30 - 5 * b);
    }
    if (etop.length === 10) {
      const l = etop[9];
      if (c < l[2] || (c === l[2] && (alo > l[0] || (alo === l[0] && ahi > l[1])))) return;
    }
    let j = etop.length;
    while (j > 0) {
      const e = etop[j - 1];
      if (e[2] < c || (e[2] === c && (e[0] > alo || (e[0] === alo && e[1] > ahi)))) j--;
      else break;
    }
    etop.splice(j, 0, [alo, ahi, c, lo, hi]);
    if (etop.length > 10) etop.length = 10;
  };
  for (let x = 0; x < slots.length; x++) {
    const k = slots[x], c = counts[k];
    if (c >= thresh) considerPacked(los[k], his[k], c);
  }
  for (let x = 0; x < smallSlots.length; x++) {
    const lo = smallSlots[x], c = small[lo];
    if (c >= thresh) considerPacked(lo, 0, c);
  }
  for (const e of etop) out += decode(e[3], e[4]) + ' ' + e[2] + '\n';
} else {
  const top = []; // [word, count]
  const consider = (w, c) => {
    if (top.length === 10) {
      const l = top[9];
      if (c < l[1] || (c === l[1] && w > l[0])) return;
    }
    let j = top.length;
    while (j > 0 && (top[j - 1][1] < c || (top[j - 1][1] === c && top[j - 1][0] > w))) j--;
    top.splice(j, 0, [w, c]);
    if (top.length > 10) top.length = 10;
  };
  for (let x = 0; x < slots.length; x++) {
    const k = slots[x], c = counts[k];
    if (c >= thresh) consider(decode(los[k], his[k]), c);
  }
  for (let x = 0; x < smallSlots.length; x++) {
    const lo = smallSlots[x], c = small[lo];
    if (c >= thresh) consider(decode(lo, 0), c);
  }
  for (let x = 0; x < lslots.length; x++) {
    const k = lslots[x], c = lcounts[k];
    if (c >= thresh) consider(buf.toString('latin1', lstarts[k], lstarts[k] + llens[k]), c);
  }
  for (const e of top) out += e[0] + ' ' + e[1] + '\n';
}

fs.writeFileSync(outDir + '/' + name.replace(/\.in$/, '.out'), out);
