// Deez Ballz: power-up cards (names, rules, icons, weights) and the per-mode draw.

const I = {
  chonk: '<circle cx="13.5" cy="13.5" r="7.5"/><circle cx="5" cy="5" r="2.4"/><path d="M7 7l1.6 1.6"/>',
  twinsies: '<circle cx="8" cy="13.5" r="5"/><circle cx="16" cy="10.5" r="5"/>',
  bonk: '<circle cx="12" cy="7" r="4"/><path d="M3.5 20.5h17M7.5 15.5 6 18M16.5 15.5 18 18M12 14v3"/>',
  clingy: '<path d="M5 4h4.5v8a2.5 2.5 0 0 0 5 0V4H19v8a7 7 0 0 1-14 0z"/><path d="M5 8h4.5M14.5 8H19"/>',
  bet: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="8.5" cy="8.5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="15.5" cy="15.5" r="1.2"/>',
  thanks: '<circle cx="16" cy="8" r="4"/><path d="M13 13.5C11 17 8 19 3.5 19M3.5 19l3-3.2M3.5 19l3.6 1.8"/>',
  bubble: '<circle cx="11" cy="13" r="7.5"/><path d="M7.5 11a4 4 0 0 1 3-3"/><circle cx="19" cy="5" r="2"/>',
  smol: '<circle cx="12" cy="12" r="2.8"/><path d="M4 4l4.5 4.5M20 4l-4.5 4.5M4 20l4.5-4.5M20 20l-4.5-4.5M4 4h3.5M4 4v3.5M20 4h-3.5M20 4v3.5M4 20h3.5M4 20v-3.5M20 20h-3.5M20 20v-3.5"/>',
  sharing: '<path d="M3.5 6c5.5-2.5 11.5-2.5 17 0L12 21z"/><path d="M5 9.2c4.5-1.8 9.5-1.8 14 0"/><circle cx="10" cy="12.5" r="1.2"/><circle cx="14" cy="14.5" r="1.2"/>',
  landlord: '<path d="M3.5 11.5 12 4l8.5 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5.5h4V20"/>',
  bouncer: '<path d="M2.5 9h19"/><path d="M4 9v1.8a3.6 3.6 0 0 0 7.2 0V9M12.8 9v1.8a3.6 3.6 0 0 0 7.2 0V9"/>',
  copy: '<rect x="8.5" y="3" width="11.5" height="14.5" rx="2"/><path d="M5 7v12a2 2 0 0 0 2 2h9"/><path d="M11.5 8h5M11.5 12h5"/>',
  steer: '<path d="M12 21v-7.5M12 13.5 6.5 4M12 13.5 17.5 4"/><path d="M6.5 4c1.8 4 3.6 5.5 5.5 5.5S15.7 8 17.5 4"/>',
  tesla: '<path d="M13.5 2.5 5 14h6.5L10 21.5 19 10h-6.5z"/>',
  ai: '<rect x="4.5" y="8" width="15" height="11.5" rx="3.5"/><path d="M12 4.5V8"/><circle cx="12" cy="3.5" r="1.2"/><path d="M9 13.2v.6M15 13.2v.6M9.5 16.5h5"/>',
  blackhole: '<circle cx="12" cy="12" r="2.6"/><path d="M12 7.5C15 4 19.5 5 20.5 8.5M16.5 12c3.5 3 2.5 7.5-1 8.5M12 16.5C9 20 4.5 19 3.5 15.5M7.5 12C4 9 5 4.5 8.5 3.5"/>',
  rocket: '<path d="M12 2.5c3 2.2 4.5 5.5 4.5 9.5v3.5h-9V12c0-4 1.5-7.3 4.5-9.5z"/><circle cx="12" cy="9.5" r="1.6"/><path d="M7.5 12.5 4.5 16v3l3-1.5M16.5 12.5l3 3.5v3l-3-1.5M10 19l2 2.5 2-2.5"/>',
  laser: '<path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.4"/><path d="M6 3.5l1.6 2M18 3.5l-1.6 2M12 2.5v2"/>',
  pinball: '<circle cx="8.5" cy="9" r="4.5"/><circle cx="8.5" cy="9" r="1.4"/><circle cx="17" cy="15.5" r="3.5"/><circle cx="6" cy="19" r="1.8"/><path d="M15 4.5l1.5-1.5M18 7.5h2"/>',
  portal: '<ellipse cx="6.5" cy="12" rx="3" ry="7.5"/><ellipse cx="17.5" cy="12" rx="3" ry="7.5"/><path d="M9.5 12h5M12.5 9.5 15 12l-2.5 2.5"/>',
  upside: '<path d="M8 20V4M4.5 7.5 8 4l3.5 3.5M16 4v16M12.5 16.5 16 20l3.5-3.5"/>',
  unboxing: '<rect x="4" y="9.5" width="16" height="11" rx="2"/><path d="M3 9.5h18M12 9.5v11"/><path d="M12 9.5C9 9.5 7 8.5 7 6.6s3-2.2 5 2.9c2-5.1 5-4.8 5-2.9s-2 2.9-5 2.9"/>',
  santa: '<path d="M4.5 17.5C5.5 10 9 5 14.5 5c3 0 5 2.6 5 6.5"/><rect x="3" y="16.5" width="16" height="4.5" rx="2.2"/><circle cx="19.5" cy="13.5" r="2"/>',
  sack: '<path d="M8.5 6.5C5.5 9.5 3.5 13 3.5 16a5 5 0 0 0 5 5h7a5 5 0 0 0 5-5c0-3-2-6.5-5-9.5"/><path d="M8.5 6.5h7M9 3l3 3.5L15 3"/>',
  snowball: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  chimney: '<path d="M6 21V7.5h12V21"/><path d="M4.5 7.5h15M6 12h12M6 16.5h12M10 7.5V12M14 12v4.5M10 16.5V21"/><path d="M9 4.5c1-1.4 2.6-1.4 3.4-.4.8 1 2.4.8 3.1-.4"/>',
  snowed: '<path d="M7 14.5a4 4 0 0 1 .4-8A5 5 0 0 1 17 7.2a3.6 3.6 0 0 1 0 7.3z"/><path d="M8 18.5v.01M12 19.5v.01M16 18.5v.01M10 22v.01M14 22v.01"/>',
  mistletoe: '<path d="M12 3.5V10"/><path d="M12 10C8 10 5 8 4 5c4 0 7 2 8 5zM12 10c4 0 7-2 8-5-4 0-7 2-8 5z"/><circle cx="10.3" cy="14" r="2"/><circle cx="13.7" cy="14" r="2"/><circle cx="12" cy="17.4" r="2"/>',
  silent: '<path d="M19.5 15A8 8 0 1 1 9.5 4a6.2 6.2 0 0 0 10 11z"/><path d="M15 4h3.5L15 8h3.5"/>',
  sleigh: '<path d="M2.5 18.5h15a3 3 0 0 0 3-3"/><path d="M6.5 18.5v-2.5M14.5 18.5v-2.5"/><path d="M4 16h12.5L18 10h-7l-2.5 2.5H4z"/><path d="M9.5 10V6.5h4.5V10"/>',
  lights: '<path d="M2.5 5c6 5 13 5 19 0"/><path d="M7 7.6v1.6M12 8.8v1.6M17 7.6v1.6"/><circle cx="7" cy="11.4" r="2.2"/><circle cx="12" cy="12.6" r="2.2"/><circle cx="17" cy="11.4" r="2.2"/>',
  cane: '<path d="M9 21.5V8.5a4.5 4.5 0 0 1 9 0v1.5"/><path d="M7.5 12.5l3-2M7.5 16.5l3-2M7.5 20.5l3-2M13 4.4l-1.6 3.2"/>',
  tree: '<path d="M12 2.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"/><path d="M12 10.5 7 16h3l-4.5 4.5h13L14 16h3z"/>',
  frost: '<path d="M9.5 14.5V5a2.5 2.5 0 0 1 5 0v9.5a4.5 4.5 0 1 1-5 0z"/><path d="M12 17.5V9"/><path d="M19 3v5M16.5 5.5h5"/>',
  snowman: '<circle cx="12" cy="8" r="3.3"/><circle cx="12" cy="16.5" r="5"/><path d="M8.5 4.4h7M10 4.4V2h4v2.4M12 8.6l2.6.7M7.3 14.5 3.5 12M16.7 14.5l3.8-2.5"/>',
  fireworks: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  disco: '<path d="M12 2.5v3.5"/><circle cx="12" cy="13.5" r="7.5"/><path d="M4.5 13.5h15M12 6v15M6 9.5h12M6 17.5h12"/>',
  popoff: '<path d="M10 2.5h4v4l2 3V20a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9.5l2-3z"/><path d="M8 13h8"/>',
  calledit: '<path d="M3.5 10v4h3l8.5 5.5V4.5L6.5 10z"/><path d="M18.5 8.5a4.5 4.5 0 0 1 0 7"/>',
  bruno: '<rect x="5" y="4.5" width="14" height="10.5" rx="1.6"/><path d="M2.5 19h19l-1.6-4H4.1z"/>',
};

export const POWERUPS = {
  chonk: { name: 'Chonk', icon: I.chonk, kind: 'drop', weight: 3, desc: 'Your ball gets huge, eats the pegs, then hops into a random bucket.' },
  twinsies: { name: 'Twinsies', icon: I.twinsies, kind: 'drop', weight: 2, desc: 'Drop two balls from two zones.' },
  bonk: { name: 'Bonk', icon: I.bonk, kind: 'drop', weight: 2, desc: 'Every hit makes your ball bouncier.' },
  clingy: { name: 'Clingy', icon: I.clingy, kind: 'drop', weight: 2, needs: 'bucket', desc: 'Pick a bucket. It pulls your ball the whole way down.' },
  bet: { name: 'Bet', icon: I.bet, kind: 'drop', weight: 2, desc: 'Land a top-half bucket for ×1.8. The bottom half pays zero.' },
  thanks: { name: 'Thanks Bro', icon: I.thanks, kind: 'attack', weight: 2, needs: 'team', desc: 'Pick a team. Their next drop goes to you.' },
  bubble: { name: 'Bubble Wrap', icon: I.bubble, kind: 'instant', weight: 1, desc: 'Blocks the next attack on your team.' },
  smol: { name: 'Smol', icon: I.smol, kind: 'attack', weight: 2, needs: 'team', desc: 'Pick a team. Their next ball is tiny and worth half.' },
  sharing: { name: "Sharing's Caring", icon: I.sharing, kind: 'attack', weight: 1, desc: 'The leader gives away 20%, split between everyone else.' },
  landlord: { name: 'Landlord', icon: I.landlord, kind: 'instant', weight: 1, needs: 'bucket', desc: 'Flag a bucket. Until your next turn, anyone landing there pays you half its value.' },
  bouncer: { name: 'Bouncer', icon: I.bouncer, kind: 'instant', weight: 1, needs: 'bucket', desc: 'Guard a bucket. Until your next turn, other teams bounce off it.' },
  copy: { name: 'Copy Homework', icon: I.copy, kind: 'replace', weight: 1, needs: 'team', desc: "Skip your drop and copy a team's last drop." },
  steer: { name: 'Steer', icon: I.steer, kind: 'drop', weight: 3, desc: 'Time stops mid-board. Pull back and fling your ball.' },
  tesla: { name: 'Tesla', icon: I.tesla, kind: 'drop', weight: 3, desc: 'Your ball zaps nearby pegs with lightning.' },
  ai: { name: 'AI', icon: I.ai, kind: 'drop', weight: 2, desc: 'Shows a prediction for every zone. Might hallucinate.' },
  blackhole: { name: 'Black Hole', icon: I.blackhole, kind: 'drop', weight: 3, desc: 'Eats the pegs around it. Get too close and it slingshots your ball.' },
  rocket: { name: 'Rocket', icon: I.rocket, kind: 'drop', weight: 3, desc: 'Your ball is a rocket. Tap to fire when the nose points your way.' },
  laser: { name: 'Laser Eyes', icon: I.laser, kind: 'drop', weight: 3, desc: 'Your first three hits fire lasers that slice the whole row.' },
  pinball: { name: 'Pinball', icon: I.pinball, kind: 'drop', weight: 3, desc: 'Three bumpers pop up for your drop. Every bump pays +3.' },
  portal: { name: 'Portal', icon: I.portal, kind: 'drop', weight: 3, desc: 'Fall into the blue portal and you come out above the best bucket.' },
  upside: { name: 'Upside Down', icon: I.upside, kind: 'drop', weight: 3, desc: 'Halfway down the board flips over and your ball falls back up.' },
  unboxing: { name: 'Unboxing', icon: I.unboxing, kind: 'drop', mode: 'xmas', weight: 3, desc: 'Gift ball. In the bucket it unwraps a multiplier, stars or socks.' },
  santa: { name: 'Secret Santa', icon: I.santa, kind: 'instant', mode: 'xmas', weight: 2, needs: 'team', desc: '+10 to a team you pick, +25 to you.' },
  sack: { name: "Santa's Sack", icon: I.sack, kind: 'drop', mode: 'xmas', weight: 3, desc: 'Two random power-ups at once.' },
  snowball: { name: 'Snowball', icon: I.snowball, kind: 'drop', mode: 'xmas', weight: 3, desc: 'Grows with every hit. Bigger ball, bigger points.' },
  chimney: { name: 'Chimney', icon: I.chimney, kind: 'drop', mode: 'xmas', weight: 1, desc: 'Your ball skips the top half of the board.' },
  snowed: { name: 'Snowed In', icon: I.snowed, kind: 'attack', mode: 'xmas', weight: 2, needs: 'team', desc: 'Pick a team. Snow covers the two best buckets on their next drop.' },
  mistletoe: { name: 'Mistletoe', icon: I.mistletoe, kind: 'drop', mode: 'xmas', weight: 2, needs: 'team', desc: 'Pick a team. You both get your points +10.' },
  sleigh: { name: 'Sleigh Ride', icon: I.sleigh, kind: 'drop', mode: 'xmas', weight: 3, desc: 'Santa flies over and drops three presents. Each one pays its bucket.' },
  lights: { name: 'Fairy Lights', icon: I.lights, kind: 'drop', mode: 'xmas', weight: 3, desc: 'Strings of lights hang over the board. Touch one to light it: +3 a bulb.' },
  cane: { name: 'Candy Cane', icon: I.cane, kind: 'drop', mode: 'xmas', weight: 3, desc: 'A candy cane swings your ball on a ribbon. Tap to let go.' },
  tree: { name: 'Christmas Tree', icon: I.tree, kind: 'drop', mode: 'xmas', weight: 3, desc: 'The pegs turn into a Christmas tree. The star on top pays +25.' },
  frost: { name: 'Jack Frost', icon: I.frost, kind: 'drop', mode: 'xmas', weight: 3, desc: 'The board freezes over. Icy pegs pay double and bounce harder.' },
  snowman: { name: 'Snowman', icon: I.snowman, kind: 'drop', mode: 'xmas', weight: 3, desc: 'A snowman blocks the board. Hit him and he bursts into three snowballs.' },
  silent: { name: 'Silent Night', icon: I.silent, kind: 'instant', mode: 'xmas', weight: 1, desc: 'No one else can use power-ups until your next turn.' },
  fireworks: { name: 'Fireworks', icon: I.fireworks, kind: 'drop', mode: 'newyear', weight: 3, desc: 'Blow the glass off every bucket.' },
  disco: { name: 'Disco Ball', icon: I.disco, kind: 'drop', mode: 'newyear', weight: 3, desc: 'Three random buckets pay ×2.' },
  popoff: { name: 'Pop Off', icon: I.popoff, kind: 'drop', mode: 'newyear', weight: 3, desc: 'After landing, the ball pops out and drops again. Both count.' },
  calledit: { name: 'Called It', icon: I.calledit, kind: 'drop', mode: 'newyear', weight: 2, needs: 'bucket', desc: 'Call a bucket. Land in it for ×2.' },
  bruno: { name: 'Mr. Bruno', icon: I.bruno, kind: 'drop', legendary: true, desc: 'Your ball becomes a MacBook. It smashes straight down and pays ×2.' },
};

for (const [id, p] of Object.entries(POWERUPS)) p.id = id;

export const SACK_POOL = ['bonk', 'twinsies', 'tesla', 'snowball', 'chimney', 'popoff', 'clingy', 'steer', 'laser', 'pinball', 'frost', 'lights'];

export function iconSvg(id) {
  const p = POWERUPS[id];
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${p ? p.icon : ''}</svg>`;
}

export const BADGES = {
  bubble: { icon: I.bubble, label: 'Bubble Wrap' },
  thanks: { icon: I.thanks, label: 'Thanks Bro' },
  smol: { icon: I.smol, label: 'Smol' },
  snowed: { icon: I.snowed, label: 'Snowed In' },
  silent: { icon: I.silent, label: 'Silent Night' },
  bruno: { icon: I.bruno, label: 'Mr. Bruno' },
};

export function badgeSvg(id) {
  const b = BADGES[id];
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${b ? b.icon : ''}</svg>`;
}

export function poolFor(mode) {
  return Object.values(POWERUPS)
    .filter(p => !p.legendary && (!p.mode || p.mode === mode))
    .map(p => p.id);
}

export function available(id, ctx) {
  const p = POWERUPS[id];
  const others = ctx.teams.filter(t => t !== ctx.team);
  if ((p.needs === 'team' || p.kind === 'attack' || id === 'silent') && others.length === 0) return false;
  if (id === 'copy') return others.some(t => t.lastDrop > 0);
  if (id === 'sharing') {
    const top = Math.max(...ctx.teams.map(t => t.score));
    const leaders = ctx.teams.filter(t => t.score === top);
    return top > 0 && leaders.length === 1 && leaders[0] !== ctx.team;
  }
  if (id === 'fireworks') return ctx.glass > 0;
  if (id === 'bubble') return !ctx.team.fx.bubble;
  return true;
}

export function weightOf(id, recent = []) {
  const base = POWERUPS[id].weight ?? 2;
  const at = recent.lastIndexOf(id);
  if (at < 0) return base;
  const ago = recent.length - 1 - at;
  return base * (ago < 4 ? 0.06 : ago < 9 ? 0.3 : 0.7);
}

export function drawOffer(count, ctx, rng) {
  const off = ctx.off || [];
  const bag = poolFor(ctx.mode)
    .filter(id => !off.includes(id) && available(id, ctx))
    .map(id => ({ id, w: weightOf(id, ctx.recent) }));
  const out = [];
  while (out.length < count && bag.length) {
    let r = rng() * bag.reduce((s, x) => s + x.w, 0);
    let i = 0;
    while (i < bag.length - 1 && (r -= bag[i].w) > 0) i++;
    out.push(bag.splice(i, 1)[0].id);
  }
  return out;
}
