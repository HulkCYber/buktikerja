// IT skill dictionary. Each skill has:
//  adWords   - words that mean the job ad asks for it
//  code      - line patterns that count as evidence in source files
//  deps      - package names that only show the library is installed (Partial)
//  question  - a question template about the candidate's own code
//  covers    - what a good answer mentions (checklist for HR)

export const SKILLS = [
  {
    id: "web-api", name: "Building a web API",
    adWords: ["rest api", "api", "back end", "backend", "node.js", "express", "django", "flask", "fastapi", "spring boot", "laravel"],
    code: [/\b(app|router)\.(get|post|put|patch|delete)\s*\(/, /@(app|router)\.(get|post|put|delete|route)\(/, /@(Get|Post|Put|Delete)Mapping/, /Route::(get|post)/],
    prefer: /router\.(post|get)/,
    deps: ["express", "fastify", "koa", "flask", "fastapi", "django", "@nestjs/core"],
    question: "Walk me through what happens when a request reaches the route at {loc}. What does it send back if something goes wrong?",
    covers: ["Names the route and what it is for", "Explains where the data comes from", "Says what is returned on success", "Says what happens on an error (status code or message)"],
  },
  {
    id: "database", name: "Working with a database (SQL)",
    adWords: ["sql", "mysql", "postgresql", "postgres", "database", "mongodb", "sqlite", "oracle"],
    code: [/\bSELECT\b[\s\S]*\bFROM\b/i, /\bINSERT\s+INTO\b/i, /\bCREATE\s+TABLE\b/i, /\bUPDATE\s+\w+\s+SET\b/i, /mongoose\.Schema|new Schema\(/, /\.query\(\s*['"`]/],
    prefer: /\.query\(/,
    deps: ["pg", "mysql2", "mongoose", "sqlite3", "prisma", "@prisma/client", "sqlalchemy", "psycopg2", "sequelize", "knex"],
    question: "In {loc}, what does this database query do, and why are the values passed separately instead of pasted into the SQL text?",
    covers: ["Says which table and data the query touches", "Explains parameters ($1, ?) protect against SQL injection", "Mentions what is returned"],
  },
  {
    id: "testing", name: "Automated testing",
    adWords: ["testing", "unit test", "jest", "pytest", "tdd", "test automation", "qa"],
    code: [/\b(describe|it|test)\s*\(\s*['"`]/, /^\s*def test_\w+\(/, /@Test\b/, /\bexpect\(.+\)\.(toBe|toEqual|toHaveLength|toContain)/, /\bassert\s+\w+/],
    deps: ["jest", "vitest", "mocha", "pytest", "supertest", "@testing-library/react", "junit"],
    question: "What does the test at {loc} check, and what bug would it catch if someone broke the code?",
    covers: ["Names the behaviour being tested", "Explains the expected result", "Gives an example of a bug it would catch"],
  },
  {
    id: "auth-security", name: "Login and security basics",
    adWords: ["security", "authentication", "jwt", "oauth", "owasp", "cybersecurity", "login"],
    code: [/bcrypt\.(hash|compare)/, /jwt\.(sign|verify)/, /\bhelmet\(/, /passport\.(use|authenticate)/, /check_password_hash|generate_password_hash/, /argon2\.(hash|verify)/],
    deps: ["bcrypt", "bcryptjs", "jsonwebtoken", "helmet", "passport", "argon2", "flask-login"],
    question: "In {loc}, how are passwords or logins handled, and why not store the password as plain text?",
    covers: ["Explains hashing (one-way) vs storing the password", "Mentions comparing a hash at login", "Mentions token or session expiry, or keeping secrets out of code"],
  },
  {
    id: "react", name: "Building user interfaces (React)",
    adWords: ["react", "front end", "frontend", "next.js", "ui developer"],
    code: [/\buse(State|Effect|Memo|Reducer|Context)\s*\(/, /extends\s+React\.Component/, /ReactDOM\.(render|createRoot)/],
    deps: ["react", "react-dom", "next"],
    question: "In {loc}, what does this component keep in state, and when does it load or refresh its data?",
    covers: ["Names the state and what it holds", "Explains when the effect runs (on load, on change)", "Mentions loading or error display"],
  },
  {
    id: "data-analysis", name: "Data analysis (Python)",
    adWords: ["data analyst", "data analysis", "pandas", "python", "excel", "power bi", "tableau"],
    code: [/pd\.read_(csv|excel|sql)\(/, /\.groupby\(/, /\.merge\(/, /import pandas/],
    deps: ["pandas", "numpy", "polars"],
    question: "In {loc}, what question is this analysis answering, and how did you handle missing or messy data?",
    covers: ["States the business question", "Explains the grouping or join", "Mentions cleaning missing values"],
  },
  {
    id: "machine-learning", name: "Machine learning",
    adWords: ["machine learning", "ml", "ai engineer", "deep learning", "tensorflow", "pytorch", "scikit-learn", "langchain", "llm"],
    code: [/from sklearn/, /\.fit\(\s*X/, /import torch|import tensorflow/, /train_test_split\(/],
    deps: ["scikit-learn", "torch", "tensorflow", "keras", "xgboost", "langchain"],
    question: "In {loc}, how do you know the model works on data it has not seen?",
    covers: ["Mentions a train/test split or validation", "Names the metric used", "Mentions over-fitting or bias"],
  },
  {
    id: "devops", name: "Containers and deployment",
    adWords: ["docker", "kubernetes", "devops", "ci/cd", "aws", "azure", "gcp", "deployment"],
    code: [/^\s*FROM\s+[\w./-]+(:[\w.-]+)?/, /^\s*runs-on:\s*/, /^\s*image:\s*\S+/],
    deps: [],
    files: /(^|\/)(Dockerfile[^/]*|[^/]+\.ya?ml)$/i,
    question: "In {loc}, what does this file set up, and how would you deploy a new version?",
    covers: ["Explains what the container or pipeline does", "Describes the deploy steps", "Mentions where secrets are kept"],
  },
  {
    id: "mobile", name: "Building mobile apps",
    adWords: ["mobile app", "android", "ios", "flutter", "react native", "kotlin", "swift"],
    code: [/extends\s+(StatelessWidget|StatefulWidget)/, /from\s+['"]react-native['"]/, /:\s*AppCompatActivity\b/, /@Composable\b/, /struct\s+\w+\s*:\s*View\b/],
    deps: ["react-native", "expo", "flutter"],
    question: "In {loc}, what does this screen show, and what happens while its data is loading?",
    covers: ["Names the screen and its purpose", "Explains where its data comes from", "Mentions loading or error states"],
  },
  {
    id: "validation", name: "Checking user input",
    adWords: ["validation", "secure coding", "owasp"],
    code: [/\b(z|zod)\.object\(/, /Joi\.object\(/, /\bBaseModel\)/, /if\s*\(\s*!\s*\w+\s*\|\|\s*typeof/, /\bvalidate\w*\(/],
    deps: ["zod", "joi", "yup", "pydantic", "express-validator"],
    question: "In {loc}, what input is being checked, and what happens if a user sends something unexpected?",
    covers: ["Names the field being checked", "Explains the rule", "Says what the user gets back when it fails"],
  },
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
