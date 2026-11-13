/**
 * dayScore.ts – Unified Hostel Day Score (0–100)
 */

export interface DayScoreInput {
  tasksTotalDue: number;
  tasksCompleted: number;
  habitsScheduled: number;
  habitsCompleted: number;
  todaySpendPaise: number;
  safeDailyPaise: number;
  weights?: {
    tasks: number;
    habits: number;
    money: number;
  };
}

export interface DayScoreBreakdown {
  score: number;           // 0 to 100
  tasksScore: number;      // 0 to 100
  habitsScore: number;     // 0 to 100
  moneyScore: number;      // 0 to 100
  summary: string;
}

export function computeDayScore(input: DayScoreInput): DayScoreBreakdown {
  const {
    tasksTotalDue,
    tasksCompleted,
    habitsScheduled,
    habitsCompleted,
    todaySpendPaise,
    safeDailyPaise,
    weights = { tasks: 0.35, habits: 0.35, money: 0.30 },
  } = input;

  // 1. Tasks score
  let tasksScore = 100;
  if (tasksTotalDue > 0) {
    tasksScore = Math.min(100, Math.round((tasksCompleted / tasksTotalDue) * 100));
  }

  // 2. Habits score
  let habitsScore = 100;
  if (habitsScheduled > 0) {
    habitsScore = Math.min(100, Math.round((habitsCompleted / habitsScheduled) * 100));
  }

  // 3. Money score
  let moneyScore = 100;
  if (safeDailyPaise > 0) {
    if (todaySpendPaise <= safeDailyPaise) {
      moneyScore = 100;
    } else {
      const overRatio = todaySpendPaise / safeDailyPaise;
      // Linear penalty: drops from 100 to 0 as spend doubles safe limit
      moneyScore = Math.max(0, Math.round((2 - overRatio) * 100));
    }
  }

  // Weighted total
  const wTotal = weights.tasks + weights.habits + weights.money;
  const rawScore =
    (tasksScore * weights.tasks + habitsScore * weights.habits + moneyScore * weights.money) / wTotal;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  let summary = 'A balanced hostel day.';
  if (score >= 90) summary = 'Crushing it! Perfect momentum.';
  else if (score >= 75) summary = 'Solid progress across tasks and spending.';
  else if (score >= 50) summary = 'Decent day, watch the evening budget.';
  else summary = 'Rough day, but tomorrow is a fresh start!';

  return {
    score,
    tasksScore,
    habitsScore,
    moneyScore,
    summary,
  };
}
