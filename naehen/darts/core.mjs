export const rounds = ['1. Runde','2. Runde','3. Runde','Achtelfinale','Viertelfinale','Halbfinale','Finale'];
export function resolveMatches(rows) {
  const resolved = new Map();
  for (const row of [...rows].sort((a,b)=>a.round_no-b.round_no || a.slot-b.slot)) {
    const winner = id => {
      const match = resolved.get(id);
      if (!match || match.home_score == null || match.away_score == null) return null;
      return match.home_score > match.away_score ? match.home : match.away;
    };
    resolved.set(row.id,{...row,home:row.home_seed || winner(row.home_from),away:row.away_seed || winner(row.away_from)});
  }
  return [...resolved.values()];
}
export function scoreTip(tip,match) {
  if (!tip || match.home_score == null) return null;
  if (tip.home_score === match.home_score && tip.away_score === match.away_score) return 3;
  return (tip.home_score > tip.away_score) === (match.home_score > match.away_score) ? 1 : 0;
}
export function isOpen(match, now = Date.now()) {
  return !!(match.home && match.away && match.starts_at && match.home_score == null && Date.parse(match.starts_at)>now);
}
export function validScore(a,b,target) {
  return [a,b].every(n=>Number.isInteger(n) && n>=0 && n<=target) && a!==b && Math.max(a,b)===target;
}
