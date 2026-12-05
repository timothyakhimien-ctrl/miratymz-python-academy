from sqlalchemy.orm import Session
from .models import Course, Lesson, Announcement


def seed_database(db: Session):
    if db.query(Course).count() > 0:
        return

    courses_data = [
        {
            "slug": "python-full-beginner-mastery",
            "title": "Python Full Beginner Training (8-Week Mastery)",
            "subtitle": "From Zero to Building Real Software, Automation & APIs",
            "description": (
                "Our flagship 8-week live & self-paced Python mastery programme designed for university "
                "undergraduates, secondary school students, and career switchers. Master algorithmic thinking, "
                "data structures, OOP, file automation, REST APIs, and GitHub portfolio projects."
            ),
            "category": "Python Programming",
            "level": "Beginner to Intermediate",
            "duration": "8 Weeks",
            "is_available": True,
            "badge_text": "Cohort Open",
            "display_order": 1,
        },
        {
            "slug": "full-website-development",
            "title": "Full Website Development",
            "subtitle": "HTML5, CSS3, Tailwind CSS, JavaScript & Responsive UI",
            "description": (
                "Learn to design, structure, and deploy modern responsive websites from scratch. "
                "Covers semantic HTML, Tailwind CSS layouts, interactive JavaScript DOM engineering, and live hosting."
            ),
            "category": "Web Development",
            "level": "Beginner",
            "duration": "8 Weeks",
            "is_available": False,
            "badge_text": "Coming Soon",
            "display_order": 2,
        },
        {
            "slug": "full-stack-developer",
            "title": "Full Stack Developer",
            "subtitle": "Next.js, React, FastAPI, PostgreSQL & Cloud Deployment",
            "description": (
                "End-to-end production software engineering: build modern frontend interfaces with Next.js & TypeScript "
                "backed by scalable Python FastAPI microservices and PostgreSQL databases."
            ),
            "category": "Full Stack Engineering",
            "level": "Intermediate",
            "duration": "12 Weeks",
            "is_available": False,
            "badge_text": "Coming Soon",
            "display_order": 3,
        },
        {
            "slug": "data-science-and-automation",
            "title": "Data Science & Automation",
            "subtitle": "Pandas, NumPy, Web Scraping & Workflow Scripting",
            "description": (
                "Turn raw spreadsheets and web data into actionable insights. Master Python automation scripts, "
                "data cleaning pipelines, visualization, and real-world business reporting."
            ),
            "category": "Data & Automation",
            "level": "Intermediate",
            "duration": "10 Weeks",
            "is_available": False,
            "badge_text": "Coming Soon",
            "display_order": 4,
        },
    ]

    created_courses = {}
    for c_data in courses_data:
        course = Course(**c_data)
        db.add(course)
        db.flush()
        created_courses[c_data["slug"]] = course

    python_course = created_courses["python-full-beginner-mastery"]

    weeks = [
        {
            "week_number": 1,
            "lesson_order": 1,
            "title": "Foundations & Algorithmic Thinking",
            "summary": "Python syntax, variables, primitive types, input/output, and basic arithmetic operations.",
            "lesson_notes": (
                "### Week 1 Key Concepts\n"
                "- Variables store data in memory using descriptive names (e.g. `student_name = 'Ada'`).\n"
                "- Core data types: `str` (text), `int` (whole numbers), `float` (decimals), `bool` (True/False).\n"
                "- Use `print()` and f-strings (`f'Hello {name}'`) to format clear output."
            ),
            "assignment_title": "Interactive Terminal Calculator & Bio Generator",
            "assignment_prompt": "Write a Python script that stores your name, track, and two numbers, then prints a formatted bio plus the sum, difference, and product of the two numbers.",
            "starter_code": (
                "# Week 1: Foundations & Algorithmic Thinking\n"
                "student_name = 'MiraTymz Scholar'\n"
                "track = 'Python 8-Week Mastery'\n\n"
                "a = 15\n"
                "b = 4\n\n"
                "print(f'Welcome, {student_name}! Track: {track}')\n"
                "print('Sum:', a + b)\n"
                "print('Difference:', a - b)\n"
                "print('Product:', a * b)\n"
            ),
        },
        {
            "week_number": 2,
            "lesson_order": 1,
            "title": "Conditional Branching & Dynamic Loops",
            "summary": "Boolean logic, if/elif/else decision trees, for & while loops, break and continue.",
            "lesson_notes": (
                "### Week 2 Key Concepts\n"
                "- Control program flow with `if`, `elif`, and `else`.\n"
                "- Repeat actions cleanly with `for` loops (`range()`) and `while` loops.\n"
                "- Combine comparisons (`>=`, `==`, `and`, `or`) to validate user conditions."
            ),
            "assignment_title": "Grade Evaluator & Even-Number Counter",
            "assignment_prompt": "Loop through a list of test scores [92, 74, 58, 41, 88] and print each score alongside its grade (A, B, C, or Needs Review).",
            "starter_code": (
                "# Week 2: Conditionals & Loops\n"
                "scores = [92, 74, 58, 41, 88]\n\n"
                "for score in scores:\n"
                "    if score >= 80:\n"
                "        grade = 'A'\n"
                "    elif score >= 65:\n"
                "        grade = 'B'\n"
                "    elif score >= 50:\n"
                "        grade = 'C'\n"
                "    else:\n"
                "        grade = 'Needs Review'\n"
                "    print(f'Score {score} -> {grade}')\n"
            ),
        },
        {
            "week_number": 3,
            "lesson_order": 1,
            "title": "Functions & Modular Code Design",
            "summary": "Function parameters, return values, variable scope, lambda expressions, and reusable logic.",
            "lesson_notes": (
                "### Week 3 Key Concepts\n"
                "- Define reusable blocks with `def function_name(params):`.\n"
                "- Always prefer `return` over printing inside helper functions so results can be reused."
            ),
            "assignment_title": "Unit Converter & Automated Grading Tool",
            "assignment_prompt": "Create a function `celsius_to_fahrenheit(c)` and a function `calculate_average(nums)` and test both with sample inputs.",
            "starter_code": (
                "# Week 3: Functions & Modular Design\n"
                "def celsius_to_fahrenheit(c):\n"
                "    return (c * 9 / 5) + 32\n\n"
                "def calculate_average(numbers):\n"
                "    return sum(numbers) / len(numbers)\n\n"
                "print('30C in F:', celsius_to_fahrenheit(30))\n"
                "print('Average:', calculate_average([70, 85, 90]))\n"
            ),
        },
        {
            "week_number": 4,
            "lesson_order": 1,
            "title": "Data Structures Mastery",
            "summary": "Lists, tuples, sets, dictionaries, nested collections, and list comprehensions.",
            "lesson_notes": (
                "### Week 4 Key Concepts\n"
                "- Lists `[...]` are ordered & mutable; Dictionaries `{key: value}` map keys to values.\n"
                "- List comprehensions `[x * 2 for x in nums]` build transformed lists concisely."
            ),
            "assignment_title": "Contact Book & Shopping Cart Manager",
            "assignment_prompt": "Build a dictionary-based shopping cart with item prices and compute the total cost using a loop or comprehension.",
            "starter_code": (
                "# Week 4: Data Structures Mastery\n"
                "cart = {\n"
                "    'Python Handbook': 2500,\n"
                "    'USB Drive': 4000,\n"
                "    'Notebook': 1200,\n"
                "}\n\n"
                "total = sum(cart.values())\n"
                "for item, price in cart.items():\n"
                "    print(f'- {item}: NGN {price:,}')\n"
                "print(f'Total Cart Value: NGN {total:,}')\n"
            ),
        },
        {
            "week_number": 5,
            "lesson_order": 1,
            "title": "File I/O & Exception Handling",
            "summary": "Reading/writing TXT, CSV, and JSON data, plus resilient try/except/finally error handling.",
            "lesson_notes": (
                "### Week 5 Key Concepts\n"
                "- Use `json.dumps()` / `json.loads()` to serialize structured records.\n"
                "- Wrap risky conversions or missing keys in `try ... except` blocks."
            ),
            "assignment_title": "Safe Expense Parser (JSON & Error Handling)",
            "assignment_prompt": "Parse a list of expense strings safely using try/except so invalid entries don't crash the summary.",
            "starter_code": (
                "# Week 5: Exception Handling & JSON\n"
                "import json\n\n"
                "raw_entries = ['1500', '2300', 'invalid_row', '900']\n"
                "valid_expenses = []\n\n"
                "for entry in raw_entries:\n"
                "    try:\n"
                "        valid_expenses.append(int(entry))\n"
                "    except ValueError:\n"
                "        print(f'Skipping invalid entry: {entry}')\n\n"
                "print('Valid JSON:', json.dumps({'expenses': valid_expenses, 'total': sum(valid_expenses)}))\n"
            ),
        },
        {
            "week_number": 6,
            "lesson_order": 1,
            "title": "Object-Oriented Programming (OOP)",
            "summary": "Classes, objects, attributes, methods, inheritance, and clean package architecture.",
            "lesson_notes": (
                "### Week 6 Key Concepts\n"
                "- Classes bundle state (attributes) and behavior (methods) together.\n"
                "- `__init__` initializes each new instance with `self`."
            ),
            "assignment_title": "Departmental Student Information System",
            "assignment_prompt": "Define a `Student` class with `name`, `track`, and `scores`, plus a method `average_score()` and `summary()`.",
            "starter_code": (
                "# Week 6: Object-Oriented Programming\n"
                "class Student:\n"
                "    def __init__(self, name, track, scores):\n"
                "        self.name = name\n"
                "        self.track = track\n"
                "        self.scores = scores\n\n"
                "    def average_score(self):\n"
                "        return round(sum(self.scores) / len(self.scores), 2)\n\n"
                "s1 = Student('Chinedu', 'UNIBEN', [85, 90, 95])\n"
                "print(f'{s1.name} ({s1.track}) Average: {s1.average_score()}')\n"
            ),
        },
        {
            "week_number": 7,
            "lesson_order": 1,
            "title": "APIs, Web Data & Git/GitHub",
            "summary": "HTTP requests, REST APIs, JSON parsing, Git version control, and GitHub portfolio setup.",
            "lesson_notes": (
                "### Week 7 Key Concepts\n"
                "- REST APIs exchange JSON payloads over HTTP (`GET`, `POST`, `PUT`, `DELETE`).\n"
                "- Git tracks changes cleanly across branches before deploying to GitHub & production."
            ),
            "assignment_title": "API Response Parser & Payload Builder",
            "assignment_prompt": "Simulate parsing a nested API JSON response for student courses and filtering only available courses.",
            "starter_code": (
                "# Week 7: APIs & JSON Parsing\n"
                "api_response = {\n"
                "    'academy': 'MiraTymz',\n"
                "    'courses': [\n"
                "        {'title': 'Python Mastery', 'available': True},\n"
                "        {'title': 'Full Stack', 'available': False},\n"
                "    ]\n"
                "}\n\n"
                "available = [c['title'] for c in api_response['courses'] if c['available']]\n"
                "print('Available Courses:', available)\n"
            ),
        },
        {
            "week_number": 8,
            "lesson_order": 1,
            "title": "Capstone Project & Career Transition",
            "summary": "Full software project development, debugging, code review, and career roadmaps in AI, Data, and Web.",
            "lesson_notes": (
                "### Week 8 Capstone\n"
                "- Combine functions, data structures, OOP, and error handling into a complete mini-application.\n"
                "- Push your final code to your instructor for official review and certification clearance!"
            ),
            "assignment_title": "Complete Capstone Mini-Application",
            "assignment_prompt": "Build a mini Student Task Manager with add, complete, and report methods, then push your final code to your instructor.",
            "starter_code": (
                "# Week 8: Capstone Project\n"
                "class TaskManager:\n"
                "    def __init__(self):\n"
                "        self.tasks = []\n\n"
                "    def add_task(self, title):\n"
                "        self.tasks.append({'title': title, 'done': False})\n\n"
                "    def complete_task(self, index):\n"
                "        self.tasks[index]['done'] = True\n\n"
                "    def report(self):\n"
                "        for t in self.tasks:\n"
                "            mark = 'DONE' if t['done'] else 'TODO'\n"
                "            print(f'[{mark}] {t[\"title\"]}')\n\n"
                "tm = TaskManager()\n"
                "tm.add_task('Complete Week 1-8 Python Mastery')\n"
                "tm.complete_task(0)\n"
                "tm.report()\n"
            ),
        },
    ]

    for w in weeks:
        db.add(Lesson(course_id=python_course.id, **w))

    db.add(
        Announcement(
            title="Welcome to the MiraTymz Python Learning Portal!",
            message=(
                "Your classroom is live! Work through Weeks 1 to 8 in order, write study notes in your "
                "built-in notepad, run Python code directly in the browser, and push your solutions to your instructor for feedback."
            ),
            priority="important",
            is_active=True,
        )
    )
    db.commit()
