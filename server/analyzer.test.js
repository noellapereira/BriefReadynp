import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeRequest } from './analyzer.js';

async function analyzeWithFallback(request) {
  const savedKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  try {
    return await analyzeRequest(request);
  } finally {
    if (savedKey !== undefined) process.env.OPENAI_API_KEY = savedKey;
  }
}

function requirement(result, key) {
  return result.requirements.find((item) => item.key === key);
}

test('recognizes weekday deadlines and specific times as confirmed', async () => {
  const result = await analyzeWithFallback('The deadline is this Thursday at 5pm.');
  const deadline = requirement(result, 'deadline');

  assert.equal(deadline.status, 'confirmed');
  assert.match(deadline.value, /this Thursday/i);
  assert.match(deadline.value, /5pm/i);
});

test('recognizes rupee amounts before and after the number', async () => {
  const result = await analyzeWithFallback('Budget: Rs 200, 300rs, INR 450, and ₹500.');
  const budget = requirement(result, 'budget');

  assert.equal(budget.status, 'confirmed');
  assert.match(budget.value, /Rs 200/i);
  assert.match(budget.value, /300rs/i);
  assert.match(budget.value, /INR 450/i);
  assert.match(budget.value, /₹500/);
});

test('captures specifically named page deliverables without casing duplicates', async () => {
  const result = await analyzeWithFallback('Create a homepage, About Page, FAQ page, and pricing page with a contact form.');
  const deliverables = requirement(result, 'deliverables');

  assert.equal(deliverables.status, 'confirmed');
  for (const name of ['Homepage', 'About page', 'FAQ page', 'Pricing page', 'Contact form']) {
    assert.match(deliverables.value, new RegExp(name, 'i'));
  }
  assert.equal(deliverables.value.toLowerCase().split('about page').length - 1, 1);
});