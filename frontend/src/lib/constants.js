export const FITNESS_GOALS = [
  { id: 'general_fitness', label: 'General Fitness', short: 'Balanced health & energy' },
  { id: 'build_strength', label: 'Build Strength', short: 'Progressive resistance basics' },
  { id: 'fat_loss_conditioning', label: 'Conditioning & Stamina', short: 'Cardio & steady activity' },
  { id: 'mobility_recovery', label: 'Mobility & Recovery', short: 'Flexibility, posture & ease' },
  { id: 'consistency_walking', label: 'Consistency & Walking', short: 'Daily steps & gentle habits' },
];

export const EXPERIENCE_LEVELS = [
  { id: 'beginner', label: 'Beginner', desc: 'Starting fresh or returning after a break' },
  { id: 'intermediate', label: 'Intermediate', desc: 'Comfortable with basic exercises' },
  { id: 'experienced', label: 'Experienced', desc: 'Trains regularly and knows good form' },
];

export const WORKOUT_DURATIONS = [15, 20, 30, 45, 60];

export const WORKOUT_FOCUS_OPTIONS = [
  { id: 'full_body', label: 'Full Body' },
  { id: 'upper_body', label: 'Upper Body' },
  { id: 'lower_body', label: 'Lower Body' },
  { id: 'core_mobility', label: 'Core & Mobility' },
  { id: 'cardio_conditioning', label: 'Cardio & Conditioning' },
  { id: 'recovery_walk', label: 'Recovery Walk' },
];

export const EQUIPMENT_OPTIONS = [
  { id: 'bodyweight', label: 'No Equipment (Bodyweight)' },
  { id: 'dumbbells', label: 'Dumbbells' },
  { id: 'resistance_bands', label: 'Resistance Bands' },
  { id: 'full_gym', label: 'Full Gym Access' },
];

export const LANGUAGES = [
  { code: 'en-IN', label: 'English (India)', native: 'English' },
  { code: 'hi-IN', label: 'Hindi', native: 'हिन्दी' },
  { code: 'bn-IN', label: 'Bengali', native: 'বাংলা' },
  { code: 'ta-IN', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te-IN', label: 'Telugu', native: 'తెలుగు' },
  { code: 'mr-IN', label: 'Marathi', native: 'मराठी' },
  { code: 'gu-IN', label: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'kn-IN', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml-IN', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'pa-IN', label: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
];

export const BULBUL_SPEAKERS = [
  { id: 'shubh', label: 'Shubh', tone: 'Warm & clear' },
  { id: 'priya', label: 'Priya', tone: 'Friendly & upbeat' },
  { id: 'aditya', label: 'Aditya', tone: 'Calm & steady' },
  { id: 'ritu', label: 'Ritu', tone: 'Gentle & natural' },
  { id: 'neha', label: 'Neha', tone: 'Bright & encouraging' },
  { id: 'rahul', label: 'Rahul', tone: 'Energetic coach' },
  { id: 'pooja', label: 'Pooja', tone: 'Crisp & articulate' },
  { id: 'rohan', label: 'Rohan', tone: 'Grounded & relaxed' },
  { id: 'simran', label: 'Simran', tone: 'Smooth & reassuring' },
  { id: 'kavya', label: 'Kavya', tone: 'Expressive & kind' },
];

export const HABIT_TYPE_META = {
  workout: { label: 'Workout', color: 'emerald', bg: 'bg-emerald-50', text: 'text-emerald-700', ring: 'border-emerald-200', step: 5 },
  walking: { label: 'Walking', color: 'teal', bg: 'bg-teal-50', text: 'text-teal-700', ring: 'border-teal-200', step: 1000 },
  hydration: { label: 'Hydration', color: 'sky', bg: 'bg-sky-50', text: 'text-sky-700', ring: 'border-sky-200', step: 1 },
  sleep: { label: 'Sleep', color: 'indigo', bg: 'bg-indigo-50', text: 'text-indigo-700', ring: 'border-indigo-200', step: 0.5 },
  nutrition: { label: 'Nutrition', color: 'amber', bg: 'bg-amber-50', text: 'text-amber-700', ring: 'border-amber-200', step: 1 },
  mobility: { label: 'Mobility', color: 'lime', bg: 'bg-lime-50', text: 'text-lime-700', ring: 'border-lime-200', step: 5 },
  custom: { label: 'Custom', color: 'slate', bg: 'bg-slate-50', text: 'text-slate-700', ring: 'border-slate-200', step: 1 },
};

export const COACH_STARTERS = [
  'Give me a 20-minute beginner home routine',
  'Suggest a gentle evening stretch for stiff shoulders',
  'How do I stay consistent on busy workdays?',
  'Aaj mujhe ghar par low-impact workout karna hai',
];

export const NUTRITION_STARTERS = [
  'High-protein vegetarian breakfast ideas',
  'Quick balanced post-workout Indian snack',
  'Simple lunch plate guide for steady energy',
  'How can I build a better daily hydration habit?',
];

export const MEAL_TEMPLATES = [
  {
    id: 'veg-bfast',
    diet: 'Vegetarian',
    slot: 'Breakfast',
    title: 'Moong Dal Chilla + Mint Curd',
    summary: 'Savory lentil pancakes paired with yogurt for plant protein and fiber.',
    balance: ['Protein: Moong dal & curd', 'Carbs: Lentils', 'Color: Spinach & tomato'],
  },
  {
    id: 'egg-bfast',
    diet: 'Eggetarian',
    slot: 'Breakfast',
    title: 'Masala Omelette + Whole-Grain Toast',
    summary: 'Two eggs sautéed with onion, spinach, and pepper alongside multigrain toast and fruit.',
    balance: ['Protein: Eggs', 'Carbs: Whole-grain toast', 'Fiber: Spinach & fruit'],
  },
  {
    id: 'veg-lunch',
    diet: 'Vegetarian',
    slot: 'Lunch',
    title: 'Rajma / Paneer Bowl + Salad',
    summary: 'Classic comfort balanced with half a plate of crunchy cucumber, carrot, and greens.',
    balance: ['Protein: Rajma or paneer', 'Carbs: 1–2 rotis or rice', 'Veggies: Fresh kachumber'],
  },
  {
    id: 'nonveg-lunch',
    diet: 'Non-Vegetarian',
    slot: 'Lunch',
    title: 'Grilled Chicken / Fish + Dal & Rice',
    summary: 'Lean grilled protein paired with comforting dal, modest rice portion, and sautéed greens.',
    balance: ['Protein: Chicken or fish', 'Carbs: Rice & dal', 'Veggies: Beans & carrot'],
  },
  {
    id: 'vegan-snack',
    diet: 'Vegan',
    slot: 'Snack',
    title: 'Roasted Chana, Makhana & Fruit',
    summary: 'Crunchy mid-evening snack that curbs hunger between lunch and dinner.',
    balance: ['Protein: Roasted chana', 'Fats: Handful of almonds', 'Energy: Seasonal fruit'],
  },
  {
    id: 'vegan-dinner',
    diet: 'Vegan',
    slot: 'Dinner',
    title: 'Tofu & Veg Stir-Fry with Millets',
    summary: 'Light, fiber-rich evening bowl with bell peppers, broccoli, tofu, and warm jowar/bajra roti.',
    balance: ['Protein: Tofu', 'Carbs: Millet roti', 'Fiber: Stir-fried veggies'],
  },
];

export function formatGoalLabel(goalId) {
  return FITNESS_GOALS.find((g) => g.id === goalId)?.label || 'General Fitness';
}

export function formatLevelLabel(levelId) {
  return EXPERIENCE_LEVELS.find((l) => l.id === levelId)?.label || 'Beginner';
}

export function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function lastNDates(n = 7) {
  const dates = [];
  const base = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    dates.push({
      iso,
      weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      dayNum: d.getDate(),
      isToday: i === 0,
    });
  }
  return dates;
}
