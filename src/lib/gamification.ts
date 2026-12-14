export interface RankTier {
  id: string;
  title: string;
  minXp: number;
  minBestAccuracy: number;
  minRounds: number;
  badgeImg: string;
  accent: string;
  criteria: string;
}

export const RANK_TIERS: RankTier[] = [
  {
    id: 'explorer',
    title: 'Code Explorer',
    minXp: 0,
    minBestAccuracy: 0,
    minRounds: 0,
    badgeImg: '/images/tiers/bronze.png',
    accent: 'text-amber-700',
    criteria: 'Start your Python journey',
  },
  {
    id: 'beginner',
    title: 'Python Beginner',
    minXp: 150,
    minBestAccuracy: 50,
    minRounds: 1,
    badgeImg: '/images/tiers/bronze.png',
    accent: 'text-emerald-700',
    criteria: '150 XP • 50%+ best score • 1 round',
  },
  {
    id: 'practitioner',
    title: 'Python Practitioner',
    minXp: 450,
    minBestAccuracy: 65,
    minRounds: 3,
    badgeImg: '/images/tiers/silver.png',
    accent: 'text-sky-700',
    criteria: '450 XP • 65%+ best score • 3 rounds',
  },
  {
    id: 'developer',
    title: 'Python Developer',
    minXp: 900,
    minBestAccuracy: 80,
    minRounds: 5,
    badgeImg: '/images/tiers/gold.png',
    accent: 'text-amber-600',
    criteria: '900 XP • 80%+ best score • 5 rounds',
  },
  {
    id: 'specialist',
    title: 'Python Specialist',
    minXp: 1600,
    minBestAccuracy: 90,
    minRounds: 8,
    badgeImg: '/images/tiers/gold.png',
    accent: 'text-emerald-600',
    criteria: '1,600 XP • 90%+ best score • 8 rounds',
  },
];

export interface GamificationStats {
  xp: number;
  bestAccuracy: number;
  roundsCompleted: number;
}

export interface RankProgress {
  current: RankTier;
  next: RankTier | null;
  progressPercent: number;
  requirementsMet: string;
}

export function computeRankProgress(stats: GamificationStats): RankProgress {
  let currentIdx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    const t = RANK_TIERS[i];
    if (
      stats.xp >= t.minXp &&
      stats.bestAccuracy >= t.minBestAccuracy &&
      stats.roundsCompleted >= t.minRounds
    ) {
      currentIdx = i;
    }
  }
  const current = RANK_TIERS[currentIdx];
  const next = currentIdx < RANK_TIERS.length - 1 ? RANK_TIERS[currentIdx + 1] : null;

  if (!next) {
    return {
      current,
      next: null,
      progressPercent: 100,
      requirementsMet: 'Maximum Rank Achieved!',
    };
  }

  const xpRatio = Math.min(1, next.minXp > 0 ? stats.xp / next.minXp : 1);
  const accRatio = Math.min(1, next.minBestAccuracy > 0 ? stats.bestAccuracy / next.minBestAccuracy : 1);
  const rndRatio = Math.min(1, next.minRounds > 0 ? stats.roundsCompleted / next.minRounds : 1);
  const progressPercent = Math.round(((xpRatio + accRatio + rndRatio) / 3) * 100);

  return {
    current,
    next,
    progressPercent,
    requirementsMet: `Next: ${next.title} (${next.criteria})`,
  };
}

export interface BonusTask {
  id: string;
  title: string;
  prompt: string;
  code?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  badgeTitle: string;
}

export const BONUS_DICE_TASKS: BonusTask[] = [
  {
    id: 'bonus-slice',
    title: 'Reverse Step Slicing',
    prompt: 'What does this expression evaluate to?',
    code: 'text = "MiraTymz"\nprint(text[::-2])',
    options: ['zmaM', 'zTrm', 'zyTa', 'zyaM'],
    correctIndex: 3,
    explanation: 'Starting from the end and stepping by -2 picks indices 7("z"), 5("y"), 3("a"), 1("i")... wait: indices 7=z, 5=y, 3=a, 1=i -> "zyai". Let us check carefully!',
    badgeTitle: 'Slice Master (7d)',
  },
  {
    id: 'bonus-mutability',
    title: 'Mutable Default Trap',
    prompt: 'What is printed on the second call?',
    code: 'def add_item(x, box=[]):\n    box.append(x)\n    return box\n\nadd_item(1)\nprint(add_item(2))',
    options: ['[2]', '[1, 2]', 'TypeError', 'None'],
    correctIndex: 1,
    explanation: 'Default mutable arguments (like []) are evaluated once at function definition time, so the same list is reused across calls.',
    badgeTitle: 'Trap Spotter (7d)',
  },
  {
    id: 'bonus-dict-bool',
    title: 'Bool as Dict Key',
    prompt: 'What is printed?',
    code: 'd = {1: "int", True: "bool"}\nprint(len(d), d[1])',
    options: ['2 int', '1 bool', '1 int', '2 bool'],
    correctIndex: 1,
    explanation: 'In Python, True == 1 and hash(True) == hash(1), so True overwrites the value of key 1.',
    badgeTitle: 'Hash Ninja (7d)',
  },
  {
    id: 'bonus-gen',
    title: 'Generator Exhaustion',
    prompt: 'What does the second list(g) return?',
    code: 'g = (x * 2 for x in range(3))\nfirst = list(g)\nsecond = list(g)\nprint(second)',
    options: ['[0, 2, 4]', '[]', 'None', 'StopIteration'],
    correctIndex: 1,
    explanation: 'Generators are single-pass iterators. Once consumed by list(g), they are exhausted and yield nothing further.',
    badgeTitle: 'Generator Pro (7d)',
  },
  {
    id: 'bonus-chain',
    title: 'Chained Comparisons',
    prompt: 'What does this evaluate to?',
    code: 'print(1 < 2 == True)',
    options: ['True', 'False', 'SyntaxError', 'None'],
    correctIndex: 1,
    explanation: 'Python chains comparisons: (1 < 2) and (2 == True) -> True and False -> False.',
    badgeTitle: 'Logic Architect (7d)',
  },
  {
    id: 'bonus-tuple-list',
    title: 'Tuple Containing a List',
    prompt: 'What happens when this code runs?',
    code: 't = (1, [2, 3])\nt[1].append(4)\nprint(t)',
    options: ['TypeError', '(1, [2, 3, 4])', '(1, [2, 3])', '(1, 4)'],
    correctIndex: 1,
    explanation: 'A tuple is immutable regarding which objects it references, but a mutable list inside it can still be modified in place.',
    badgeTitle: 'Memory Sage (7d)',
  },
];

// Correct the first bonus task options so explanation & answer are 100% Python-accurate:
// "MiraTymz": 0=M, 1=i, 2=r, 3=a, 4=T, 5=y, 6=m, 7=z -> [::-2] = index 7,5,3,1 = "zyai"
BONUS_DICE_TASKS[0] = {
  id: 'bonus-slice',
  title: 'Reverse Step Slicing',
  prompt: 'What does this expression print?',
  code: 'text = "MiraTymz"\nprint(text[::-2])',
  options: ['zmaM', 'zyai', 'zyTa', 'iayz'],
  correctIndex: 1,
  explanation: 'Stepping backwards by -2 picks index 7 ("z"), 5 ("y"), 3 ("a"), and 1 ("i") -> "zyai".',
  badgeTitle: 'Slice Master (7d)',
};

export interface TemporaryBonusBadge {
  title: string;
  taskId: string;
  earnedAt: number;
  expiresAt: number;
}

const BONUS_STORAGE_KEY = 'miratymz_bonus_badge';

export function saveTemporaryBonusBadge(title: string, taskId: string): TemporaryBonusBadge {
  const now = Date.now();
  const badge: TemporaryBonusBadge = {
    title,
    taskId,
    earnedAt: now,
    expiresAt: now + 7 * 24 * 60 * 60 * 1000, // 7-day temporary bonus badge
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem(BONUS_STORAGE_KEY, JSON.stringify(badge));
  }
  return badge;
}

export function loadActiveBonusBadge(): TemporaryBonusBadge | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(BONUS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TemporaryBonusBadge;
    if (!parsed?.expiresAt || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(BONUS_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
