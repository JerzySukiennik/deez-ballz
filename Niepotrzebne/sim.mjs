// Deez Ballz: headless physics check (flight time, peg hits, glass, bucket spread per zone).
import { roundSpec, buildGrid, rollTypes, rollBuckets, Ball, stepBall, W, ZONE_H, PEG_POINTS } from '../js/engine.js';
import { mulberry32 } from '../js/util.js';

const N = Number(process.argv[2] || 200);
const glass = process.argv[3] !== 'noglass';
for (const round of [1, 3, 6, 8]) {
  const spec = roundSpec(round);
  let tSum = 0, tMax = 0, hitSum = 0, ptsSum = 0, forced = 0, lids = 0;
  const spread = Array.from({ length: spec.zones }, () => new Array(spec.buckets).fill(0));
  for (let z = 0; z < spec.zones; z++) {
    for (let s = 0; s < N; s++) {
      const rng = mulberry32(s * 7919 + z * 104729 + round);
      const grid = buildGrid(spec);
      const types = rollTypes(grid, round, rng);
      grid.pegs.forEach((p, i) => (p.type = types[i]));
      const buckets = rollBuckets(spec.buckets, 7, rng).map(b => ({ ...b, lid: glass ? { kind: 'glass' } : null }));
      const x = (z + 0.5) * (W / spec.zones);
      const b = new Ball(x, ZONE_H * 0.5, s * 31 + z);
      b.x = x + (b.rng() - 0.5) * 2;
      const ev = [];
      while (!b.done) {
        stepBall(b, { grid, buckets }, ev);
        for (const e of ev) {
          if (e.kind === 'peg' && e.peg.type !== 'solid') { b.hits++; b.pegPts += PEG_POINTS[e.peg.type]; }
          if (e.kind === 'lid') { buckets[e.bucket].lid = null; lids++; }
          if (e.kind === 'land' && b.t > 22) forced++;
        }
        ev.length = 0;
      }
      tSum += b.t; tMax = Math.max(tMax, b.t); hitSum += b.hits; ptsSum += b.pegPts;
      spread[z][b.bucket]++;
    }
  }
  const n = N * spec.zones;
  console.log(`R${round} cols ${spec.cols} buckets ${spec.buckets} zones ${spec.zones}: flight ${(tSum / n).toFixed(2)}s max ${tMax.toFixed(2)}s, breaks ${(hitSum / n).toFixed(1)}, peg pts ${(ptsSum / n).toFixed(1)}, glass/drop ${(lids / n).toFixed(2)}, forced ${forced}`);
  for (let z = 0; z < spec.zones; z++) console.log(`  zone ${z + 1}: ${spread[z].map(v => String(Math.round((v / N) * 100)).padStart(3)).join(' ')} %`);
}
