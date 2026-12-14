export interface ArenaTestCase {
  label: string;
  call: string;
  expected: string;
  hidden?: boolean;
}

export interface ArenaTask {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  timeLimitSec: number;
  summary: string;
  prompt: string;
  functionName: string;
  starterCode: string;
  botTargetSeconds: number;
  botName: string;
  hint: string;
  partialReveal: string;
  solutionCode: string;
  testCases: ArenaTestCase[];
}

export const ARENA_TASKS: ArenaTask[] = [
  {
    id: 'sum-even',
    title: 'Sum of Even Numbers',
    difficulty: 'Beginner',
    timeLimitSec: 180,
    summary: 'Return the sum of all even integers in a list.',
    prompt:
      'Write a function `sum_even(nums)` that takes a list of integers and returns the sum of only the even numbers. Return `0` if there are none.',
    functionName: 'sum_even',
    starterCode: `def sum_even(nums):
    """Return the sum of all even integers in nums."""
    total = 0
    # Write your loop here
    return total
`,
    botTargetSeconds: 95,
    botName: 'PyBot Novice [SIMULATED]',
    hint: 'Loop through each number n in nums and check if n % 2 == 0 before adding to total.',
    partialReveal: `def sum_even(nums):
    total = 0
    for n in nums:
        if ___:
            total += n
    return total`,
    solutionCode: `def sum_even(nums):
    """Return the sum of all even integers in nums."""
    total = 0
    for n in nums:
        if n % 2 == 0:
            total += n
    return total`,
    testCases: [
      { label: 'Mixed list', call: 'sum_even([1, 2, 3, 4, 5, 6])', expected: '12' },
      { label: 'All odd numbers', call: 'sum_even([1, 3, 5])', expected: '0' },
      { label: 'Empty list', call: 'sum_even([])', expected: '0', hidden: true },
      { label: 'Includes negatives', call: 'sum_even([-4, -3, 2, 7])', expected: '-2', hidden: true },
    ],
  },
  {
    id: 'count-vowels',
    title: 'Vowel Counter',
    difficulty: 'Beginner',
    timeLimitSec: 180,
    summary: 'Count how many vowels (a, e, i, o, u) appear in a string.',
    prompt:
      'Write a function `count_vowels(text)` that counts vowels case-insensitively (`a, e, i, o, u` and uppercase equivalents) and returns the count.',
    functionName: 'count_vowels',
    starterCode: `def count_vowels(text):
    """Count vowels case-insensitively."""
    vowels = "aeiou"
    count = 0
    # Write your logic here
    return count
`,
    botTargetSeconds: 110,
    botName: 'PyBot Sprint [SIMULATED]',
    hint: 'Convert each character with ch.lower() and check `if ch.lower() in vowels:`.',
    partialReveal: `def count_vowels(text):
    vowels = "aeiou"
    count = 0
    for ch in text:
        if ch.lower() in ___:
            count += 1
    return count`,
    solutionCode: `def count_vowels(text):
    """Count vowels case-insensitively."""
    vowels = "aeiou"
    count = 0
    for ch in text:
        if ch.lower() in vowels:
            count += 1
    return count`,
    testCases: [
      { label: 'Brand name', call: 'count_vowels("MiraTymz")', expected: '2' },
      { label: 'Uppercase mix', call: 'count_vowels("AEIOU python")', expected: '6' },
      { label: 'No vowels', call: 'count_vowels("rhythm")', expected: '0', hidden: true },
      { label: 'Empty string', call: 'count_vowels("")', expected: '0', hidden: true },
    ],
  },
  {
    id: 'is-palindrome',
    title: 'Clean Palindrome Check',
    difficulty: 'Intermediate',
    timeLimitSec: 240,
    summary: 'Check if a phrase reads the same forward and backward.',
    prompt:
      'Write a function `is_palindrome(text)` that ignores spaces, punctuation, and letter casing, returning `True` if it is a palindrome and `False` otherwise.',
    functionName: 'is_palindrome',
    starterCode: `def is_palindrome(text):
    """Return True if text is a palindrome ignoring case/symbols."""
    cleaned = "".join(ch.lower() for ch in text if ch.isalnum())
    # Compare cleaned with its reverse
    return False
`,
    botTargetSeconds: 135,
    botName: 'PyBot Logic [SIMULATED]',
    hint: 'After building `cleaned`, compare `cleaned == cleaned[::-1]`.',
    partialReveal: `def is_palindrome(text):
    cleaned = "".join(ch.lower() for ch in text if ch.isalnum())
    return cleaned == ___`,
    solutionCode: `def is_palindrome(text):
    """Return True if text is a palindrome ignoring case/symbols."""
    cleaned = "".join(ch.lower() for ch in text if ch.isalnum())
    return cleaned == cleaned[::-1]`,
    testCases: [
      { label: 'Classic phrase', call: 'is_palindrome("A man, a plan, a canal: Panama")', expected: 'True' },
      { label: 'Not palindrome', call: 'is_palindrome("Python")', expected: 'False' },
      { label: 'Single word', call: 'is_palindrome("Level")', expected: 'True', hidden: true },
      { label: 'Numbers', call: 'is_palindrome("12321")', expected: 'True', hidden: true },
    ],
  },
  {
    id: 'two-sum-pairs',
    title: 'Find Target Pair Indices',
    difficulty: 'Advanced',
    timeLimitSec: 300,
    summary: 'Find two distinct indices whose values sum to target.',
    prompt:
      'Write a function `two_sum(nums, target)` that returns a list `[i, j]` (`i < j`) of the two indices whose values add up to `target`, or `None` if no pair exists.',
    functionName: 'two_sum',
    starterCode: `def two_sum(nums, target):
    """Return [i, j] with nums[i] + nums[j] == target, else None."""
    seen = {}
    # Use a dictionary for O(n) lookup
    return None
`,
    botTargetSeconds: 175,
    botName: 'PyBot Architect [SIMULATED]',
    hint: 'For each index i, num in enumerate(nums), compute needed = target - num and check if needed is in seen.',
    partialReveal: `def two_sum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        needed = target - num
        if needed in seen:
            return [seen[needed], i]
        seen[num] = i
    return None`,
    solutionCode: `def two_sum(nums, target):
    """Return [i, j] with nums[i] + nums[j] == target, else None."""
    seen = {}
    for i, num in enumerate(nums):
        needed = target - num
        if needed in seen:
            return [seen[needed], i]
        seen[num] = i
    return None`,
    testCases: [
      { label: 'Standard pair', call: 'two_sum([2, 7, 11, 15], 9)', expected: '[0, 1]' },
      { label: 'Middle pair', call: 'two_sum([3, 2, 4], 6)', expected: '[1, 2]' },
      { label: 'Duplicate values', call: 'two_sum([3, 3], 6)', expected: '[0, 1]', hidden: true },
      { label: 'No solution', call: 'two_sum([1, 2, 3], 10)', expected: 'None', hidden: true },
    ],
  },
];

export interface ArenaQualityBreakdown {
  correctnessPts: number; // max 70
  efficiencyPts: number; // max 15
  readabilityPts: number; // max 15
  totalPts: number; // max 100
  notes: string[];
}

export function evaluateCodeReadability(code: string, passedAll: boolean): { pts: number; notes: string[] } {
  const notes: string[] = [];
  if (!passedAll) {
    notes.push('Correctness comes first: full readability bonus applies when all test cases pass.');
  }
  let pts = 0;
  if (code.includes('def ')) {
    pts += 5;
  } else {
    notes.push('Define a clear named function using def.');
  }
  if (code.includes('"""') || code.includes('#')) {
    pts += 5;
  } else {
    notes.push('Add a brief docstring or comment explaining your approach.');
  }
  const lines = code.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length >= 3 && lines.length <= 45) {
    pts += 5;
  } else {
    notes.push('Keep your solution structured across readable lines (not a cramped one-liner).');
  }
  if (!passedAll) pts = Math.min(pts, 8);
  return { pts, notes };
}

export function computeArenaScore(
  passedCount: number,
  totalCount: number,
  execMs: number,
  code: string
): ArenaQualityBreakdown {
  const ratio = totalCount > 0 ? passedCount / totalCount : 0;
  const correctnessPts = Math.round(ratio * 70);
  const efficiencyPts = passedCount === 0 ? 0 : execMs < 150 ? 15 : execMs < 400 ? 12 : 8;
  const readability = evaluateCodeReadability(code, passedCount === totalCount && totalCount > 0);
  return {
    correctnessPts,
    efficiencyPts,
    readabilityPts: readability.pts,
    totalPts: Math.min(100, correctnessPts + efficiencyPts + readability.pts),
    notes: readability.notes,
  };
}
