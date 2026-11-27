// makefun-diff/1 compatible line diff — fast drop-in.
//
// Written from the competition spec (RULES.txt / competition.yaml) only:
// lines are cut after every "\n" (the only separator; "\r" is an ordinary
// character), a last line without "\n" is still a line, two lines are equal
// only when identical code units including the trailing newline. Common
// prefix/suffix are kept; between them Myers' greedy search, deletion wins
// ties, no diagonal is pruned, no step moves past either text's end, and the
// first D reaching both ends is the script. The patch is the unified-diff
// context-3 format with deletions listed before insertions inside each
// change-run, and a "%" line after any covered line that lacks a trailing
// newline.
//
// Speed comes from the implementation only, never from a different
// algorithm: lines are interned to integer ids once per case (a fresh Map
// per run() call, never shared across cases), the Myers core runs on
// Int32Array with per-D snapshots for backtracking, and the patch is
// rendered with array-push + join.

function splitLines(text) {
  const lines = [];
  let start = 0;
  for (;;) {
    const i = text.indexOf('\n', start);
    if (i === -1) break;
    lines.push(text.slice(start, i + 1));
    start = i + 1;
  }
  if (start < text.length) lines.push(text.slice(start));
  return lines;
}

function intern(lines, map) {
  const ids = new Int32Array(lines.length);
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i];
    let id = map.get(s);
    if (id === undefined) {
      id = map.size;
      map.set(s, id);
    }
    ids[i] = id;
  }
  return ids;
}

// Myers greedy search on the middle id arrays a[0..n), b[0..m).
// Returns the op sequence for the middle as a Uint8Array:
// 0 = keep, 1 = delete (old line), 2 = insert (new line).
function myersOps(a, b, n, m) {
  if (n === 0) {
    const ops = new Uint8Array(m);
    ops.fill(2);
    return ops;
  }
  if (m === 0) {
    const ops = new Uint8Array(n);
    ops.fill(1);
    return ops;
  }
  const maxD = n + m;
  // The trace: trace[d] is the V array of level d (length 2d+1, index k+d).
  // Each level is written straight into its own snapshot — no separate
  // working V and no copy step.
  const trace = [];

  // D = 0: start at (0, 0), follow the snake.
  let x = 0;
  while (x < n && x < m && a[x] === b[x]) x++;
  trace.push(new Int32Array([x]));

  let dFin = -1;
  let kFin = 0;
  let xFin = 0;
  if (x === n && x === m) {
    dFin = 0;
    kFin = 0;
    xFin = x;
  } else {
    outer: for (let D = 1; D <= maxD; D++) {
      const prev = trace[D - 1];
      const pd = D - 1;
      const cur = new Int32Array(2 * D + 1);
      for (let k = -D; k <= D; k += 2) {
        // Deletion candidate from diagonal k-1: valid only while an old
        // line remains (V[k-1] < n) and the diagonal is reachable.
        let xDel = -1;
        let delValid = false;
        if (k > -D) {
          const v = prev[(k - 1) + pd];
          if (v >= 0 && v < n) {
            xDel = v + 1;
            delValid = true;
          }
        }
        // Insertion candidate from diagonal k+1: valid only while a new
        // line remains (its y before the step < m) and it is reachable.
        let xIns = -1;
        let insValid = false;
        if (k < D) {
          const v = prev[(k + 1) + pd];
          if (v >= 0 && v - (k + 1) < m) {
            xIns = v;
            insValid = true;
          }
        }
        let xx;
        if (delValid && insValid) xx = xDel >= xIns ? xDel : xIns; // tie: deletion
        else if (delValid) xx = xDel;
        else if (insValid) xx = xIns;
        else xx = -1; // unreachable diagonal
        if (xx >= 0) {
          let y = xx - k;
          let lim = n - xx;
          const limY = m - y;
          if (limY < lim) lim = limY;
          while (lim > 0 && a[xx] === b[y]) {
            xx++;
            y++;
            lim--;
          }
        }
        cur[k + D] = xx;
        if (xx === n && xx - k === m) {
          dFin = D;
          kFin = k;
          xFin = xx;
          trace.push(cur);
          break outer;
        }
      }
      trace.push(cur);
    }
  }

  // Backtrack through the stored trace. The predecessor choice is the exact
  // inverse of the forward rule, validity included: at level d, diagonal k,
  // the predecessor is on k-1 (deletion) when the deletion candidate is the
  // only valid one, or both are valid and V[d-1][k-1] + 1 >= V[d-1][k+1];
  // otherwise on k+1 (insertion). At k = -d always k+1; at k = +d always k-1.
  const rev = [];
  let d = dFin;
  let k = kFin;
  let cx = xFin;
  while (d > 0) {
    const prev = trace[d - 1];
    const pd = d - 1;
    let xDel = -1;
    let delValid = false;
    if (k > -d) {
      const v = prev[(k - 1) + pd];
      if (v >= 0 && v < n) {
        xDel = v + 1;
        delValid = true;
      }
    }
    let xIns = -1;
    let insValid = false;
    if (k < d) {
      const v = prev[(k + 1) + pd];
      if (v >= 0 && v - (k + 1) < m) {
        xIns = v;
        insValid = true;
      }
    }
    let predDel;
    if (delValid && insValid) predDel = xDel >= xIns;
    else if (delValid) predDel = true;
    else if (insValid) predDel = false;
    else throw new Error('myers backtrack: no valid predecessor');
    // q = point after the greedy step (on diagonal k); the snake runs from
    // q to (cx, cx - k). The predecessor point is one greedy step before q.
    const qx = predDel ? xDel : xIns;
    const keeps = cx - qx;
    for (let i = 0; i < keeps; i++) rev.push(0);
    rev.push(predDel ? 1 : 2);
    cx = predDel ? qx - 1 : qx;
    k = predDel ? k - 1 : k + 1;
    d--;
  }
  // D = 0 level: the snake from (0, 0) to (cx, cx).
  for (let i = 0; i < cx; i++) rev.push(0);
  rev.reverse();
  return Uint8Array.from(rev);
}

function renderPatch(oldLines, newLines, ops) {
  const N = oldLines.length;
  const M = newLines.length;
  let deleted = 0;
  let inserted = 0;
  for (let i = 0; i < ops.length; i++) {
    if (ops[i] === 1) deleted++;
    else if (ops[i] === 2) inserted++;
  }

  // Old/new line counts consumed by ops[0..i), for hunk headers.
  const oldAt = new Int32Array(ops.length + 1);
  const newAt = new Int32Array(ops.length + 1);
  for (let i = 0; i < ops.length; i++) {
    oldAt[i + 1] = oldAt[i] + (ops[i] !== 2 ? 1 : 0);
    newAt[i + 1] = newAt[i] + (ops[i] !== 1 ? 1 : 0);
  }

  // Hunks: maximal change-runs, each extended by up to 3 kept lines on
  // each side; runs at most 6 kept lines apart share one hunk (their
  // extensions touch or overlap).
  const hunks = [];
  let i = 0;
  while (i < ops.length) {
    if (ops[i] === 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < ops.length && ops[j] !== 0) j++;
    let s = i;
    let cnt = 0;
    while (s > 0 && cnt < 3 && ops[s - 1] === 0) {
      s--;
      cnt++;
    }
    let e = j;
    cnt = 0;
    while (e < ops.length && cnt < 3 && ops[e] === 0) {
      e++;
      cnt++;
    }
    if (hunks.length > 0 && s <= hunks[hunks.length - 1][1]) {
      if (e > hunks[hunks.length - 1][1]) hunks[hunks.length - 1][1] = e;
    } else {
      hunks.push([s, e]);
    }
    i = j;
  }

  const out = [];
  out.push(
    'makefun-diff/1 old=' + N + ' new=' + M +
    ' hunks=' + hunks.length +
    ' deleted=' + deleted + ' inserted=' + inserted + '\n',
  );
  for (let h = 0; h < hunks.length; h++) {
    const hs = hunks[h][0];
    const he = hunks[h][1];
    out.push(
      '@ ' + (oldAt[hs] + 1) + ' ' + (oldAt[he] - oldAt[hs]) +
      ' ' + (newAt[hs] + 1) + ' ' + (newAt[he] - newAt[hs]) + '\n',
    );
    let t = hs;
    while (t < he) {
      const op = ops[t];
      if (op === 0) {
        const line = oldLines[oldAt[t]];
        if (line.charCodeAt(line.length - 1) === 10) out.push('=' + line);
        else {
          out.push('=' + line + '\n');
          out.push('%\n');
        }
        t++;
      } else {
        // One maximal change-run: all deletions first, then all insertions.
        let u = t;
        while (u < he && ops[u] !== 0) u++;
        for (let v = t; v < u; v++) {
          if (ops[v] === 1) {
            const line = oldLines[oldAt[v]];
            if (line.charCodeAt(line.length - 1) === 10) out.push('-' + line);
            else {
              out.push('-' + line + '\n');
              out.push('%\n');
            }
          }
        }
        for (let v = t; v < u; v++) {
          if (ops[v] === 2) {
            const line = newLines[newAt[v]];
            if (line.charCodeAt(line.length - 1) === 10) out.push('+' + line);
            else {
              out.push('+' + line + '\n');
              out.push('%\n');
            }
          }
        }
        t = u;
      }
    }
  }
  return out.join('');
}

export function run(input) {
  const oldLines = splitLines(input.old);
  const newLines = splitLines(input.new);
  const N = oldLines.length;
  const M = newLines.length;

  // Intern lines to ids (fresh map per call — no state between cases).
  const map = new Map();
  const a = intern(oldLines, map);
  const b = intern(newLines, map);

  // Common prefix / suffix on the id arrays.
  let p = 0;
  const pMax = N < M ? N : M;
  while (p < pMax && a[p] === b[p]) p++;
  let s = 0;
  while (s < N - p && s < M - p && a[N - 1 - s] === b[M - 1 - s]) s++;
  const n = N - p - s;
  const m = M - p - s;

  const midOps = myersOps(
    a.subarray(p, p + n),
    b.subarray(p, p + m),
    n,
    m,
  );

  // Full op sequence: p keeps, middle ops, s keeps.
  const ops = new Uint8Array(p + midOps.length + s);
  ops.set(midOps, p);
  return renderPatch(oldLines, newLines, ops);
}
