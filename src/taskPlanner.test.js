import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildTaskPlan, isBriefConfirmed, parseDeadline, REQUIRED_FIELDS } from './taskPlanner.js';

function completeAnalysis(overrides = {}) {
  const values = {
    objective: 'Create a bakery website',
    deliverables: 'Homepage; FAQ page; Contact form',
    features: 'Cake reservations; Ingredient search; Card payments',
    constraints: 'Fit narrow screens; Support keyboard navigation',
    deadline: 'the second Friday of April 2027 at 2:30 p.m.',
    budget: 'INR 25,000',
    responsibilities: 'The bakery owner supplies photographs; the freelancer handles launch',
    audience: 'Local families and tourists',
  };
  return {
    requirements: REQUIRED_FIELDS.map((key) => ({ key, label: key, value: values[key], status: overrides[key] || 'confirmed' })),
  };
}

test('PDF eligibility requires all eight statuses to be confirmed', () => {
  assert.equal(isBriefConfirmed(completeAnalysis()), true);
  assert.equal(isBriefConfirmed(completeAnalysis({ audience: 'missing' })), false);
  assert.equal(isBriefConfirmed({ requirements: completeAnalysis().requirements.slice(1) }), false);
});

test('resolves an ordinal weekday and its time correctly', () => {
  const reference = new Date(2026, 11, 31, 10, 0);
  const deadline = parseDeadline('the second Friday of April 2027 at 2:30 p.m.', reference);
  assert.equal(deadline.getFullYear(), 2027);
  assert.equal(deadline.getMonth(), 3);
  assert.equal(deadline.getDate(), 9);
  assert.equal(deadline.getHours(), 14);
  assert.equal(deadline.getMinutes(), 30);
});

test('task durations are positive and sum exactly to the deadline window', () => {
  const reference = new Date(2027, 0, 1, 9, 0);
  const plan = buildTaskPlan({ name: 'Bakery website', analysis: completeAnalysis() }, reference);
  const durationSum = plan.tasks.reduce((sum, task) => sum + task.minutes, 0);

  assert.ok(plan.tasks.every((task) => task.minutes > 0));
  assert.equal(durationSum, plan.totalMinutes);
  assert.equal(plan.tasks[0].startAt.getTime(), plan.scheduleStart.getTime());
  assert.equal(plan.tasks.at(-1).endAt.getTime(), plan.scheduleEnd.getTime());
  assert.equal(plan.scheduleEnd.getTime(), plan.scheduleStart.getTime() + durationSum * 60000);
});

test('does not make a task plan for an elapsed deadline', () => {
  const reference = new Date(2027, 3, 10, 9, 0);
  assert.throws(() => buildTaskPlan({ name: 'Bakery website', analysis: completeAnalysis() }, reference), /future date or time/);
});