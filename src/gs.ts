export type PersonId = string;
export type Preferences = Readonly<Record<PersonId, readonly PersonId[]>>;

export interface State {
  readonly round: number;
  readonly freeMen: readonly PersonId[];
  readonly engagements: Readonly<Record<PersonId, PersonId>>;
  readonly proposalIndex: Record<PersonId, number>;
}

export function processRound(state: State, pPrefs: Preferences, aPrefs: Preferences): State {
  if (state.freeMen.length === 0) return state;

  const proposals: Record<PersonId, PersonId[]> = {};
  for (const p of state.freeMen) {
    const targetA = pPrefs[p][state.proposalIndex[p]];
    if (!proposals[targetA]) proposals[targetA] = [];
    proposals[targetA].push(p);
  }

  const nextEngagements = { ...state.engagements };
  const nextFreeMen: PersonId[] = [];
  const nextProposalIndex = { ...state.proposalIndex };

  for (const [a, applicants] of Object.entries(proposals)) {
    const currentPartner = state.engagements[a];
    const candidates = currentPartner ? [...applicants, currentPartner] : applicants;

    const winner = candidates.reduce((best, current) => {
      const rankBest = aPrefs[a].indexOf(best);
      const rankCurrent = aPrefs[a].indexOf(current);
      const effectiveRankBest = rankBest === -1 ? Infinity : rankBest;
      const effectiveRankCurrent = rankCurrent === -1 ? Infinity : rankCurrent;
      return effectiveRankCurrent < effectiveRankBest ? current : best;
    });

    nextEngagements[a] = winner;
    const losers = candidates.filter((p) => p !== winner);
    for (const loser of losers) {
      nextFreeMen.push(loser);
      nextProposalIndex[loser] += 1;
    }
  }

  return { round: state.round + 1, freeMen: nextFreeMen, engagements: nextEngagements, proposalIndex: nextProposalIndex };
}

export function runGaleShapley(pPrefs: Preferences, aPrefs: Preferences): State[] {
  const pIds = Object.keys(pPrefs);
  let state: State = { round: 0, freeMen: pIds, engagements: {}, proposalIndex: Object.fromEntries(pIds.map((p) => [p, 0])) };
  const trace: State[] = [state];
  while (state.freeMen.length > 0) {
    state = processRound(state, pPrefs, aPrefs);
    trace.push(state);
    if (state.round > 100) break;
  }
  return trace;
}

export function generateRandomPrefs(size: number) {
  const pIds = Array.from({ length: size }, (_, i) => `P${i + 1}`);
  const aIds = Array.from({ length: size }, (_, i) => `A${i + 1}`);
  const p: Record<string, string[]> = {};
  const a: Record<string, string[]> = {};
  const shuffle = (array: string[]) => [...array].sort(() => Math.random() - 0.5);
  pIds.forEach(id => p[id] = shuffle(aIds));
  aIds.forEach(id => a[id] = shuffle(pIds));
  return { proposers: p as Preferences, acceptors: a as Preferences };
}

export const DEFAULT_PREFS = {
  proposers: { P1: ["A1", "A2", "A3"], P2: ["A1", "A3", "A2"], P3: ["A2", "A1", "A3"] } as Preferences,
  acceptors: { A1: ["P3", "P1", "P2"], A2: ["P1", "P3", "P2"], A3: ["P2", "P1", "P3"] } as Preferences
};