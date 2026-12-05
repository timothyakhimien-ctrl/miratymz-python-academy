import { getServiceSupabase } from './supabase';

export interface LmsCourse {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  duration: string;
  is_available: boolean;
  badge_text: string;
  lesson_count?: number;
}

export interface LmsLesson {
  id: number;
  course_id: number;
  week_number: number;
  lesson_order: number;
  title: string;
  summary: string;
  youtube_url: string;
  youtube_video_id: string | null;
  lesson_notes: string;
  assignment_title: string;
  assignment_prompt: string;
  starter_code: string;
  is_published: boolean;
}

export interface LmsCodeSubmission {
  id: number;
  tracking_id: string;
  student_name: string;
  lesson_id: number;
  draft_code: string;
  submitted_code: string | null;
  execution_output: string | null;
  execution_error: string | null;
  status: 'Draft' | 'Submitted' | 'Reviewed' | 'Passed' | 'Needs Revision';
  instructor_feedback: string | null;
  submitted_at: string | null;
  reviewed_at: string | null;
  updated_at: string;
}

export interface LmsAnnouncement {
  id: number;
  title: string;
  message: string;
  priority: 'normal' | 'important' | 'urgent';
  is_active: boolean;
  created_at: string;
}

export interface LmsWaitlistEntry {
  id: number;
  course_id: number;
  course_title: string;
  full_name: string;
  email: string;
  phone: string;
  created_at: string;
}

export interface LmsQuizQuestion {
  id: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  points: number;
  topic: string;
}

export interface LmsState {
  courses: LmsCourse[];
  lessons: LmsLesson[];
  progress: Record<string, Record<number, boolean>>; // tracking_id -> lesson_id -> completed
  notes: Record<string, Record<number, string>>; // tracking_id -> lesson_id -> note content
  submissions: LmsCodeSubmission[];
  announcements: LmsAnnouncement[];
  waitlist: LmsWaitlistEntry[];
  quiz_questions?: LmsQuizQuestion[];
}

export function extractYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const match = trimmed.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/
  );
  if (match) return match[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  return null;
}

const DEFAULT_LMS_STATE: LmsState = {
  courses: [
    {
      id: 1,
      slug: 'python-full-beginner-mastery',
      title: 'Python Full Beginner Training (8-Week Mastery)',
      subtitle: 'From Zero to Building Real Software, Automation & APIs',
      description:
        'Our flagship 8-week live & self-paced Python mastery programme designed for university undergraduates, secondary school students, and career switchers. Master algorithmic thinking, data structures, OOP, file automation, REST APIs, and GitHub portfolio projects.',
      category: 'Python Programming',
      level: 'Beginner to Intermediate',
      duration: '8 Weeks',
      is_available: true,
      badge_text: 'Cohort Open',
    },
    {
      id: 2,
      slug: 'full-website-development',
      title: 'Full Website Development',
      subtitle: 'HTML5, CSS3, Tailwind CSS, JavaScript & Responsive UI',
      description:
        'Learn to design, structure, and deploy modern responsive websites from scratch. Covers semantic HTML, Tailwind CSS layouts, interactive JavaScript DOM engineering, and live hosting.',
      category: 'Web Development',
      level: 'Beginner',
      duration: '8 Weeks',
      is_available: false,
      badge_text: 'Coming Soon',
    },
    {
      id: 3,
      slug: 'full-stack-developer',
      title: 'Full Stack Developer',
      subtitle: 'Next.js, React, FastAPI, PostgreSQL & Cloud Deployment',
      description:
        'End-to-end production software engineering: build modern frontend interfaces with Next.js & TypeScript backed by scalable Python FastAPI microservices and PostgreSQL databases.',
      category: 'Full Stack Engineering',
      level: 'Intermediate',
      duration: '12 Weeks',
      is_available: false,
      badge_text: 'Coming Soon',
    },
    {
      id: 4,
      slug: 'data-science-and-automation',
      title: 'Data Science & Automation',
      subtitle: 'Pandas, NumPy, Web Scraping & Workflow Scripting',
      description:
        'Turn raw spreadsheets and web data into actionable insights. Master Python automation scripts, data cleaning pipelines, visualization, and real-world business reporting.',
      category: 'Data & Automation',
      level: 'Intermediate',
      duration: '10 Weeks',
      is_available: false,
      badge_text: 'Coming Soon',
    },
  ],
  lessons: [
    {
      id: 1,
      course_id: 1,
      week_number: 1,
      lesson_order: 1,
      title: 'Foundations & Algorithmic Thinking',
      summary: 'Python syntax, variables, primitive types, input/output, and basic arithmetic operations.',
      youtube_url: '',
      youtube_video_id: null,
      lesson_notes:
        "### Week 1 Key Concepts\n- Variables store data in memory using descriptive names (e.g. `student_name = 'Ada'`).\n- Core data types: `str` (text), `int` (whole numbers), `float` (decimals), `bool` (True/False).\n- Use `print()` and f-strings (`f'Hello {name}'`) to format clear output.",
      assignment_title: 'Interactive Terminal Calculator & Bio Generator',
      assignment_prompt:
        'Write a Python script that stores your name, track, and two numbers, then prints a formatted bio plus the sum, difference, and product of the two numbers.',
      starter_code:
        "# Week 1: Foundations & Algorithmic Thinking\nstudent_name = 'MiraTymz Scholar'\ntrack = 'Python 8-Week Mastery'\n\na = 15\nb = 4\n\nprint(f'Welcome, {student_name}! Track: {track}')\nprint('Sum:', a + b)\nprint('Difference:', a - b)\nprint('Product:', a * b)\n",
      is_published: true,
    },
    {
      id: 2,
      course_id: 1,
      week_number: 2,
      lesson_order: 1,
      title: 'Conditional Branching & Dynamic Loops',
      summary: 'Boolean logic, if/elif/else decision trees, for & while loops, break and continue.',
      youtube_url: '',
      youtube_video_id: null,
      lesson_notes:
        '### Week 2 Key Concepts\n- Control program flow with `if`, `elif`, and `else`.\n- Repeat actions cleanly with `for` loops (`range()`) and `while` loops.\n- Combine comparisons (`>=`, `==`, `and`, `or`) to validate conditions.',
      assignment_title: 'Grade Evaluator & Score Counter',
      assignment_prompt:
        'Loop through a list of test scores [92, 74, 58, 41, 88] and print each score alongside its grade (A, B, C, or Needs Review).',
      starter_code:
        "# Week 2: Conditionals & Loops\nscores = [92, 74, 58, 41, 88]\n\nfor score in scores:\n    if score >= 80:\n        grade = 'A'\n    elif score >= 65:\n        grade = 'B'\n    elif score >= 50:\n        grade = 'C'\n    else:\n        grade = 'Needs Review'\n    print(f'Score {score} -> {grade}')\n",
      is_published: true,
    },
    {
      id: 3,
      course_id: 1,
      week_number: 3,
      lesson_order: 1,
      title: 'Functions & Modular Code Design',
      summary: 'Function parameters, return values, variable scope, lambda expressions, and reusable logic.',
      youtube_url: '',
      youtube_video_id: null,
      lesson_notes:
        '### Week 3 Key Concepts\n- Define reusable blocks with `def function_name(params):`.\n- Prefer `return` over printing inside helper functions so results can be reused.',
      assignment_title: 'Unit Converter & Automated Grading Tool',
      assignment_prompt:
        'Create a function `celsius_to_fahrenheit(c)` and a function `calculate_average(nums)` and test both with sample inputs.',
      starter_code:
        "# Week 3: Functions & Modular Design\ndef celsius_to_fahrenheit(c):\n    return (c * 9 / 5) + 32\n\ndef calculate_average(numbers):\n    return sum(numbers) / len(numbers)\n\nprint('30C in F:', celsius_to_fahrenheit(30))\nprint('Average:', calculate_average([70, 85, 90]))\n",
      is_published: true,
    },
    {
      id: 4,
      course_id: 1,
      week_number: 4,
      lesson_order: 1,
      title: 'Data Structures Mastery',
      summary: 'Lists, tuples, sets, dictionaries, nested collections, and list comprehensions.',
      youtube_url: '',
      youtube_video_id: null,
      lesson_notes:
        '### Week 4 Key Concepts\n- Lists `[...]` are ordered & mutable; Dictionaries `{key: value}` map keys to values.\n- List comprehensions `[x * 2 for x in nums]` build transformed lists concisely.',
      assignment_title: 'Contact Book & Shopping Cart Manager',
      assignment_prompt:
        'Build a dictionary-based shopping cart with item prices and compute the total cost using a loop or comprehension.',
      starter_code:
        "# Week 4: Data Structures Mastery\ncart = {\n    'Python Handbook': 2500,\n    'USB Drive': 4000,\n    'Notebook': 1200,\n}\n\ntotal = sum(cart.values())\nfor item, price in cart.items():\n    print(f'- {item}: NGN {price:,}')\nprint(f'Total Cart Value: NGN {total:,}')\n",
      is_published: true,
    },
    {
      id: 5,
      course_id: 1,
      week_number: 5,
      lesson_order: 1,
      title: 'File I/O & Exception Handling',
      summary: 'Reading/writing TXT, CSV, and JSON data, plus resilient try/except/finally error handling.',
      youtube_url: '',
      youtube_video_id: null,
      lesson_notes:
        '### Week 5 Key Concepts\n- Use `json.dumps()` / `json.loads()` to serialize structured records.\n- Wrap risky conversions or missing keys in `try ... except` blocks.',
      assignment_title: 'Safe Expense Parser (JSON & Error Handling)',
      assignment_prompt:
        'Parse a list of expense strings safely using try/except so invalid entries do not crash the summary.',
      starter_code:
        "# Week 5: Exception Handling & JSON\nimport json\n\nraw_entries = ['1500', '2300', 'invalid_row', '900']\nvalid_expenses = []\n\nfor entry in raw_entries:\n    try:\n        valid_expenses.append(int(entry))\n    except ValueError:\n        print(f'Skipping invalid entry: {entry}')\n\nprint('Valid JSON:', json.dumps({'expenses': valid_expenses, 'total': sum(valid_expenses)}))\n",
      is_published: true,
    },
    {
      id: 6,
      course_id: 1,
      week_number: 6,
      lesson_order: 1,
      title: 'Object-Oriented Programming (OOP)',
      summary: 'Classes, objects, attributes, methods, inheritance, and clean package architecture.',
      youtube_url: '',
      youtube_video_id: null,
      lesson_notes:
        '### Week 6 Key Concepts\n- Classes bundle state (attributes) and behavior (methods) together.\n- `__init__` initializes each new instance with `self`.',
      assignment_title: 'Departmental Student Information System',
      assignment_prompt:
        'Define a `Student` class with `name`, `track`, and `scores`, plus an `average_score()` method.',
      starter_code:
        "# Week 6: Object-Oriented Programming\nclass Student:\n    def __init__(self, name, track, scores):\n        self.name = name\n        self.track = track\n        self.scores = scores\n\n    def average_score(self):\n        return round(sum(self.scores) / len(self.scores), 2)\n\ns1 = Student('Chinedu', 'UNIBEN', [85, 90, 95])\nprint(f'{s1.name} ({s1.track}) Average: {s1.average_score()}')\n",
      is_published: true,
    },
    {
      id: 7,
      course_id: 1,
      week_number: 7,
      lesson_order: 1,
      title: 'APIs, Web Data & Git/GitHub',
      summary: 'HTTP requests, REST APIs, JSON parsing, Git version control, and GitHub portfolio setup.',
      youtube_url: '',
      youtube_video_id: null,
      lesson_notes:
        '### Week 7 Key Concepts\n- REST APIs exchange JSON payloads over HTTP (`GET`, `POST`, `PUT`, `DELETE`).\n- Git tracks changes cleanly across branches before deploying to GitHub & production.',
      assignment_title: 'API Response Parser & Payload Builder',
      assignment_prompt:
        'Simulate parsing a nested API JSON response for student courses and filtering only available courses.',
      starter_code:
        "# Week 7: APIs & JSON Parsing\napi_response = {\n    'academy': 'MiraTymz',\n    'courses': [\n        {'title': 'Python Mastery', 'available': True},\n        {'title': 'Full Stack', 'available': False},\n    ]\n}\n\navailable = [c['title'] for c in api_response['courses'] if c['available']]\nprint('Available Courses:', available)\n",
      is_published: true,
    },
    {
      id: 8,
      course_id: 1,
      week_number: 8,
      lesson_order: 1,
      title: 'Capstone Project & Career Transition',
      summary: 'Full software project development, debugging, code review, and career roadmaps in AI, Data, and Web.',
      youtube_url: '',
      youtube_video_id: null,
      lesson_notes:
        '### Week 8 Capstone\n- Combine functions, data structures, OOP, and error handling into a complete mini-application.\n- Push your final code to your instructor for official review and certification clearance!',
      assignment_title: 'Complete Capstone Mini-Application',
      assignment_prompt:
        'Build a mini Student Task Manager with add, complete, and report methods, then push your final code to your instructor.',
      starter_code:
        "# Week 8: Capstone Project\nclass TaskManager:\n    def __init__(self):\n        self.tasks = []\n\n    def add_task(self, title):\n        self.tasks.append({'title': title, 'done': False})\n\n    def complete_task(self, index):\n        self.tasks[index]['done'] = True\n\n    def report(self):\n        for t in self.tasks:\n            mark = 'DONE' if t['done'] else 'TODO'\n            print(f'[{mark}] {t[\"title\"]}')\n\ntm = TaskManager()\ntm.add_task('Complete Week 1-8 Python Mastery')\ntm.complete_task(0)\ntm.report()\n",
      is_published: true,
    },
  ],
  progress: {},
  notes: {},
  submissions: [],
  announcements: [
    {
      id: 1,
      title: 'Welcome to the MiraTymz Python Learning Portal!',
      message:
        'Your classroom is live! Work through Weeks 1 to 8 in order, write study notes in your built-in notepad, run Python code directly in the browser, and push your solutions to your instructor for feedback.',
      priority: 'important',
      is_active: true,
      created_at: '2026-12-05T00:00:00.000Z',
    },
  ],
  waitlist: [],
  quiz_questions: [
    {
      id: 1,
      question: 'What is the output of: print(2 ** 3 + 1) in Python?',
      options: ['7', '9', '6', '231'],
      correct_index: 1,
      explanation: 'In Python, ** is the exponentiation operator: 2 ** 3 equals 8, and 8 + 1 equals 9.',
      points: 10,
      topic: 'Week 1 • Operators',
    },
    {
      id: 2,
      question: 'Which Python data type stores key-value pairs like {"name": "Ada", "score": 95}?',
      options: ['List', 'Tuple', 'Dictionary', 'Set'],
      correct_index: 2,
      explanation: 'A Python dictionary (dict) maps unique keys to values using curly braces {key: value}.',
      points: 10,
      topic: 'Week 4 • Data Structures',
    },
    {
      id: 3,
      question: 'What does len("MiraTymz") return?',
      options: ['7', '8', '9', 'Error'],
      correct_index: 1,
      explanation: '"MiraTymz" has 8 characters, so len("MiraTymz") returns 8.',
      points: 10,
      topic: 'Week 1 • Strings',
    },
    {
      id: 4,
      question: 'Which keyword is used to define a reusable function in Python?',
      options: ['function', 'fun', 'def', 'create'],
      correct_index: 2,
      explanation: 'Python functions are defined using the def keyword, followed by the function name and parentheses.',
      points: 10,
      topic: 'Week 3 • Functions',
    },
    {
      id: 5,
      question: 'Which module do you import in Python to generate random numbers or pick random items?',
      options: ['math', 'random', 'json', 'sys'],
      correct_index: 1,
      explanation: 'Python includes the built-in random module for random.randint(), random.choice(), and random.sample().',
      points: 10,
      topic: 'Modules • Standard Library',
    },
  ],
};

export const DEFAULT_QUIZ_QUESTIONS = DEFAULT_LMS_STATE.quiz_questions!;

export async function getLmsState(): Promise<LmsState> {
  try {
    const supabase = getServiceSupabase();
    const { data: signed } = await supabase.storage
      .from('receipts')
      .createSignedUrl('lms_state.json', 60);

    if (signed?.signedUrl) {
      const res = await fetch(`${signed.signedUrl}&_cb=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const parsed = await res.json();
        if (parsed && Array.isArray(parsed.courses) && Array.isArray(parsed.lessons)) {
          return parsed;
        }
      }
    }
  } catch (err) {
    console.warn('Initializing default LMS state:', err);
  }
  return JSON.parse(JSON.stringify(DEFAULT_LMS_STATE));
}

export async function saveLmsState(state: LmsState): Promise<boolean> {
  try {
    const supabase = getServiceSupabase();
    const buffer = Buffer.from(JSON.stringify(state, null, 2), 'utf-8');
    const { error } = await supabase.storage.from('receipts').upload('lms_state.json', buffer, {
      contentType: 'application/json',
      cacheControl: '0',
      upsert: true,
    });
    return !error;
  } catch (err) {
    console.error('Error saving LMS state:', err);
    return false;
  }
}
