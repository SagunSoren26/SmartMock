import type { Test, MCQQuestion, Difficulty } from "../types";

function q(
  id: number,
  question: string,
  opts: string[],
  correct: string,
  subject: string,
  topic: string,
  difficulty: Difficulty,
  explanation: string
): MCQQuestion {
  const labels = ["A", "B", "C", "D", "E"];
  return {
    id,
    question,
    options: opts.map((t, i) => ({ label: labels[i], text: t })),
    correctAnswer: correct,
    subject,
    topic,
    difficulty,
    explanation,
  };
}

function makeTest(
  id: string,
  title: string,
  examName: string,
  subject: string,
  topic: string,
  difficulty: Difficulty,
  duration: number,
  questions: MCQQuestion[]
): Test {
  return {
    id,
    title,
    examName,
    subject,
    topic,
    difficulty,
    visibility: "public",
    createdAt: Date.now(),
    createdBy: "system",
    creatorRole: "sub",
    questions,
    config: {
      title,
      durationMinutes: duration,
      shuffleQuestions: false,
      shuffleOptions: false,
      evaluationMode: "uploaded",
      negativeMarking: 0.25,
      marksPerQuestion: 1,
    },
    attempts: 0,
  };
}

export function seedTests(): Test[] {
  const ssc = makeTest(
    "seed-ssc-quant",
    "SSC CGL — Quantitative Aptitude",
    "SSC CGL",
    "Quantitative Aptitude",
    "Percentage & Arithmetic",
    "Medium",
    20,
    [
      q(1, "If 30% of a number is 75, what is the number?", ["210", "250", "225", "275"], "B", "Quantitative Aptitude", "Percentage", "Easy", "30% of x = 75 ⇒ x = 75 × 100 / 30 = 250."),
      q(2, "A train 120 m long crosses a pole in 6 seconds. Its speed is:", ["72 km/h", "60 km/h", "54 km/h", "80 km/h"], "A", "Quantitative Aptitude", "Speed & Distance", "Medium", "Speed = 120/6 = 20 m/s = 20 × 18/5 = 72 km/h."),
      q(3, "The average of 5 consecutive numbers is 15. The largest number is:", ["15", "17", "16", "19"], "B", "Quantitative Aptitude", "Average", "Easy", "Middle number = 15, so numbers are 13,14,15,16,17. Largest = 17."),
      q(4, "Simple interest on ₹5000 at 8% per annum for 2 years is:", ["₹800", "₹1000", "₹400", "₹900"], "A", "Quantitative Aptitude", "Interest", "Easy", "SI = PRT/100 = 5000×8×2/100 = ₹800."),
      q(5, "If a:b = 2:3 and b:c = 4:5, then a:c is:", ["8:15", "2:5", "5:8", "3:5"], "A", "Quantitative Aptitude", "Ratio", "Medium", "a:b:c = 8:12:15, so a:c = 8:15."),
    ]
  );

  const gate = makeTest(
    "seed-gate-cs",
    "GATE CS — DBMS & OS Mixed",
    "GATE",
    "Computer Science",
    "DBMS & OS",
    "Hard",
    25,
    [
      q(1, "In a relational database, a candidate key is:", ["A minimal super key", "Any super key", "A foreign key", "A primary key only"], "A", "DBMS", "Keys", "Medium", "A candidate key is a minimal super key — no proper subset can uniquely identify a tuple."),
      q(2, "Which normal form removes transitive dependency?", ["1NF", "2NF", "3NF", "BCNF"], "C", "DBMS", "Normalization", "Medium", "3NF eliminates transitive dependencies of non-prime attributes on the primary key."),
      q(3, "A deadlock requires all EXCEPT:", ["Mutual exclusion", "Hold and wait", "Preemption", "Circular wait"], "C", "OS", "Deadlocks", "Hard", "Deadlock needs mutual exclusion, hold & wait, NO preemption, and circular wait. Preemption prevents deadlock."),
      q(4, "Round Robin scheduling is based on:", ["Priority", "Time quantum", "Shortest job", "FCFS only"], "B", "OS", "Scheduling", "Easy", "Round Robin assigns a fixed time quantum to each process cyclically."),
      q(5, "Which SQL clause filters groups?", ["WHERE", "HAVING", "GROUP BY", "ORDER BY"], "B", "DBMS", "SQL", "Easy", "HAVING filters aggregated groups; WHERE filters rows before grouping."),
    ]
  );

  const bank = makeTest(
    "seed-bank-reasoning",
    "Banking — Logical Reasoning",
    "Banking Exams",
    "Reasoning",
    "Series & Coding",
    "Medium",
    15,
    [
      q(1, "Find the next number: 2, 6, 12, 20, 30, ?", ["40", "42", "44", "36"], "B", "Reasoning", "Number Series", "Medium", "Differences are 4,6,8,10,12 ⇒ 30+12 = 42."),
      q(2, "If CAT = 24, DOG = 26, then PIG = ?", ["32", "29", "30", "28"], "A", "Reasoning", "Coding", "Hard", "Sum of letter positions: P(16)+I(9)+G(7)=32."),
      q(3, "Pointing to a man, a woman said 'his mother is the only daughter of my mother'. How is the woman related to the man?", ["Sister", "Mother", "Aunt", "Grandmother"], "B", "Reasoning", "Blood Relations", "Medium", "Only daughter of her mother = herself ⇒ she is the man's mother."),
      q(4, "Which word does NOT belong: Apple, Mango, Potato, Banana?", ["Apple", "Mango", "Potato", "Banana"], "C", "Reasoning", "Odd One Out", "Easy", "Potato is a vegetable; the rest are fruits."),
    ]
  );

  const gk = makeTest(
    "seed-rrb-gk",
    "RRB NTPC — General Awareness",
    "RRB NTPC",
    "General Awareness",
    "Geography & Polity",
    "Easy",
    12,
    [
      q(1, "What is the capital of France?", ["Berlin", "Madrid", "Paris", "Rome"], "C", "General Awareness", "World Geography", "Easy", "Paris is the capital and largest city of France and its political, economic and cultural center."),
      q(2, "The Tropic of Cancer passes through how many Indian states?", ["6", "7", "8", "5"], "C", "General Awareness", "Indian Geography", "Medium", "The Tropic of Cancer passes through 8 Indian states."),
      q(3, "Who is the head of the state in India?", ["Prime Minister", "President", "Chief Justice", "Speaker"], "B", "General Awareness", "Polity", "Easy", "The President of India is the constitutional head of the State."),
      q(4, "The Fundamental Rights are enshrined in which part of the Constitution?", ["Part II", "Part III", "Part IV", "Part V"], "B", "General Awareness", "Polity", "Medium", "Part III (Articles 12–35) of the Constitution covers Fundamental Rights."),
    ]
  );

  return [ssc, gate, bank, gk];
}
