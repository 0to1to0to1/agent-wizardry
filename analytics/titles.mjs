const BATTLE_FIX = /^(M\d+\.\d+)\s+fix\b/i;
const BATTLE = /^(M\d+\.\d+)\b/;
const AUDIT = /^Audit\b/i;
const CASES = /^Cases\b/i;
const PLAN = /^Plan\b/i;
const MISS_ID = /\bX\d+\b/g;
const PLACE_ID = /\bM\d+(?:\.\d+)?\b/;

const placeIn = (title) => title.match(PLACE_ID)?.slice(0, 1) ?? [];

export const checklistsIn = (title) =>
  title.slice(title.indexOf(':') + 1).split(/,|\band\b/).map((checklist) => checklist.trim()).filter(Boolean).toSorted().join(', ');

export function parseTitle(title) {
  const fix = title.match(BATTLE_FIX);
  if (fix) return { works: [fix[1]], kind: 'fix', misses: title.split(':')[0].match(MISS_ID) ?? [] };

  const battle = title.match(BATTLE);
  if (battle) return { works: [battle[1]], kind: 'build', misses: [] };
  if (AUDIT.test(title)) return { works: placeIn(title), kind: 'audit', misses: [] };
  if (CASES.test(title)) return { works: placeIn(title), kind: 'cases', misses: [] };
  if (PLAN.test(title)) return { works: [], kind: 'plan', misses: [] };

  return { works: [], kind: 'other', misses: [] };
}
