import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjectPlanPdf } from './pdfExport.js';
import { REQUIRED_FIELDS } from './taskPlanner.js';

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

test('creates a non-empty PDF with the confirmed brief and task plan', () => {
  const { pdf, plan } = createProjectPlanPdf({
    name: 'Bakery planner test',
    analysis: {
      requirements: REQUIRED_FIELDS.map((key) => ({ key, label: key, value: values[key], status: 'confirmed' })),
    },
  }, new Date(2026, 11, 31, 10, 0));
  const bytes = pdf.output('arraybuffer');

  assert.ok(plan.tasks.length > 0);
  assert.ok(bytes.byteLength > 1000);
  const header = new TextDecoder().decode(new Uint8Array(bytes).slice(0, 5));
  assert.equal(header, '%PDF-');
});
