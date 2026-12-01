/**
 * Skill normalisation: map synonyms to canonical names, then dedupe
 * case-insensitively. Used for AI output AND for student edits.
 */
const SYNONYMS: Record<string, string> = {
  js: "JavaScript",
  javascript: "JavaScript",
  "java script": "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  py: "Python",
  python: "Python",
  python3: "Python",
  "python 3": "Python",
  "python programming": "Python",
  "python3 programming": "Python",
  "c++": "C++",
  cpp: "C++",
  "c#": "C#",
  csharp: "C#",
  java: "Java",
  html: "HTML",
  html5: "HTML",
  css: "CSS",
  css3: "CSS",
  react: "React",
  reactjs: "React",
  "react.js": "React",
  node: "Node.js",
  nodejs: "Node.js",
  "node.js": "Node.js",
  ml: "Machine Learning",
  "machine learning": "Machine Learning",
  ai: "Artificial Intelligence",
  "artificial intelligence": "Artificial Intelligence",
  dl: "Deep Learning",
  "deep learning": "Deep Learning",
  nlp: "Natural Language Processing",
  "natural language processing": "Natural Language Processing",
  "data analysis": "Data Analysis",
  "data science": "Data Science",
  sql: "SQL",
  r: "R",
  matlab: "MATLAB",
  arduino: "Arduino",
  "raspberry pi": "Raspberry Pi",
  git: "Git",
  github: "GitHub",
  excel: "Excel",
  "ms excel": "Excel",
  "microsoft excel": "Excel",
  figma: "Figma",
  "public speaking": "Public Speaking",
  pytorch: "PyTorch",
  tensorflow: "TensorFlow",
  "scikit-learn": "scikit-learn",
  sklearn: "scikit-learn",
  pandas: "pandas",
  numpy: "NumPy",
  "3d printing": "3D Printing",
  cad: "CAD",
};

function titleCase(s: string): string {
  // Keep tokens that already contain capitals (e.g. "GraphQL"); otherwise capitalise words.
  if (/[A-Z]/.test(s)) return s;
  return s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

export function canonicalSkill(raw: string): string {
  const s = raw
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.,;:]+$/, "");
  if (!s) return "";
  return SYNONYMS[s.toLowerCase()] ?? titleCase(s);
}

export function normaliseSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of skills) {
    const c = canonicalSkill(raw).slice(0, 40);
    const k = c.toLowerCase();
    if (c && !seen.has(k)) {
      seen.add(k);
      out.push(c);
    }
  }
  return out;
}
