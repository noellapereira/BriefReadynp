import * as chrono from 'chrono-node';

export const REQUIRED_FIELDS = [
  'objective', 'deliverables', 'features', 'constraints',
  'deadline', 'budget', 'responsibilities', 'audience',
];

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const ordinals = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, fifth: 5, '5th': 5 };

export function isBriefConfirmed(analysis) {
  if (!Array.isArray(analysis?.requirements) || analysis.requirements.length !== REQUIRED_FIELDS.length) return false;
  const byKey = new Map(analysis.requirements.map((item) => [item.key, item]));
  return REQUIRED_FIELDS.every((key) => byKey.get(key)?.status === 'confirmed');
}

function parseOrdinalWeekday(text, referenceDate) {
  const match = text.match(/\b(?:the\s+)?(first|1st|second|2nd|third|3rd|fourth|4th|fifth|5th|last)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s+(?:of|in)\s+([a-z]+)\s+(\d{4})\b/i);
  if (!match) return null;

  const monthIndex = months.findIndex((month) => month.startsWith(match[3].toLowerCase().replace(/\.$/, '')));
  if (monthIndex < 0) return null;
  const year = Number(match[4]);
  const weekday = weekdays.indexOf(match[2].toLowerCase());
  const ordinal = match[1].toLowerCase();
  const day = ordinal === 'last'
    ? new Date(year, monthIndex + 1, 0).getDate() - ((new Date(year, monthIndex + 1, 0).getDay() - weekday + 7) % 7)
    : 1 + ((weekday - new Date(year, monthIndex, 1).getDay() + 7) % 7) + ((ordinals[ordinal] - 1) * 7);
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  if (day > lastDay) return null;

  const result = new Date(year, monthIndex, day);
  const timeMatch = chrono.parse(text, referenceDate).find((item) => item.start.isCertain('hour'));
  if (timeMatch) {
    const time = timeMatch.start.date();
    result.setHours(time.getHours(), time.getMinutes(), 0, 0);
  } else {
    result.setHours(23, 59, 0, 0);
  }
  return result;
}

export function parseDeadline(value, referenceDate = new Date()) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ordinalDate = parseOrdinalWeekday(value, referenceDate);
  if (ordinalDate) return ordinalDate;

  const matches = chrono.parse(value, referenceDate);
  const match = [...matches].reverse().find((item) => item.start.isCertain('day') || item.start.isCertain('weekday'));
  if (!match) return null;
  const date = match.start.date();
  if (!match.start.isCertain('hour')) date.setHours(23, 59, 0, 0);
  return date;
}

function splitItems(value, splitCommas = false) {
  if (!value) return [];
  const separators = splitCommas ? /[;,\n]+/ : /[;\n]+/;
  return value.split(separators).map((item) => item.trim().replace(/^[,.;\s]+|[,.;\s]+$/g, ''))
    .filter((item) => item && !/^(?:none|n\/a|not applicable)$/i.test(item));
}

function responsibilityOwner(value) {
  const namedRole = value.match(/\b(client|owner|freelancer|developer|designer)\b/i)?.[0];
  return namedRole ? namedRole[0].toUpperCase() + namedRole.slice(1).toLowerCase() : 'As stated';
}

function makeTasks(values) {
  const tasks = [];
  const add = (task, owner, weight) => tasks.push({ task, owner, weight });
  const objective = values.objective.trim();
  if (objective) add(`Plan the work around: ${objective}`, 'Freelancer', 2);

  const audience = values.audience.trim();
  if (audience && !/^(?:none|n\/a|not applicable)$/i.test(audience)) {
    add(`Shape the work for this audience: ${audience}`, 'Freelancer', 1);
  }

  for (const responsibility of splitItems(values.responsibilities)) {
    add(`Complete the agreed responsibility: ${responsibility}`, responsibilityOwner(responsibility), 1);
  }
  for (const deliverable of splitItems(values.deliverables, true)) {
    add(`Create the requested deliverable: ${deliverable}`, 'Freelancer', 4);
  }
  for (const feature of splitItems(values.features, true)) {
    add(`Implement the requested feature: ${feature}`, 'Freelancer', 2);
  }
  for (const constraint of splitItems(values.constraints)) {
    add(`Apply and verify the stated constraint: ${constraint}`, 'Freelancer', 1);
  }
  return tasks;
}

function allocateMinutes(totalMinutes, tasks) {
  if (totalMinutes < tasks.length) throw new Error('The remaining deadline window is too short to assign time to every task.');
  const remaining = totalMinutes - tasks.length;
  const totalWeight = tasks.reduce((sum, task) => sum + task.weight, 0);
  const shares = tasks.map((task, index) => {
    const exact = (remaining * task.weight) / totalWeight;
    return { index, whole: Math.floor(exact), fraction: exact - Math.floor(exact) };
  });
  let unallocated = remaining - shares.reduce((sum, share) => sum + share.whole, 0);
  shares.sort((left, right) => right.fraction - left.fraction);
  for (let index = 0; index < unallocated; index += 1) shares[index].whole += 1;
  shares.sort((left, right) => left.index - right.index);
  return shares.map((share) => share.whole + 1);
}

export function buildTaskPlan(project, referenceDate = new Date()) {
  const analysis = project?.analysis;
  if (!isBriefConfirmed(analysis)) throw new Error('All eight project requirements must be confirmed before creating the PDF.');
  const values = Object.fromEntries(analysis.requirements.map((item) => [item.key, item.value || '']));
  const deadlineAt = parseDeadline(values.deadline, referenceDate);
  const scheduleStart = new Date(Math.ceil(referenceDate.getTime() / 60000) * 60000);
  if (!deadlineAt || deadlineAt <= scheduleStart) throw new Error('The confirmed deadline must be a clear future date or time to create a timed plan.');

  const tasks = makeTasks(values);
  if (!tasks.length) throw new Error('Add confirmed project details before creating the task plan.');
  const totalMinutes = Math.floor((deadlineAt.getTime() - scheduleStart.getTime()) / 60000);
  const durations = allocateMinutes(totalMinutes, tasks);
  let nextStart = scheduleStart;
  const scheduledTasks = tasks.map((task, index) => {
    const startAt = nextStart;
    const endAt = new Date(startAt.getTime() + durations[index] * 60000);
    nextStart = endAt;
    return { ...task, minutes: durations[index], startAt, endAt };
  });

  return { values, deadlineAt, scheduleStart, scheduleEnd: nextStart, totalMinutes, tasks: scheduledTasks };
}