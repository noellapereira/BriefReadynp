import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import * as chrono from 'chrono-node';

const fields = [
  ['objective', 'Project objective'],
  ['deliverables', 'Deliverables'],
  ['features', 'Features'],
  ['constraints', 'Constraints'],
  ['deadline', 'Deadline'],
  ['budget', 'Budget'],
  ['responsibilities', 'Responsibilities'],
  ['audience', 'Audience'],
];

function fallbackExtract(request) {
  const text = request.trim();
  const fieldValues = Object.fromEntries(fields.map(([key]) => [key, '']));
  fieldValues.objective = text.split(/[.!?\n]/)[0]?.trim() || text;

  const sentences = text.split(/(?<=[.!?])\s+/);
  const matchPhrases = (patterns) => patterns.filter(([, pattern]) => pattern.test(text)).map(([label]) => label);
  const knownDeliverables = matchPhrases([
    ['Website', /\bwebsite\b/i], ['Homepage', /\bhome(?:page| page)\b/i],
    ['About page', /\babout page\b/i], ['Contact form', /\bcontact form\b/i],
    ['Landing page', /\blanding page\b/i], ['Pricing page', /\bpricing page\b/i],
    ['Product page', /\bproduct page\b/i], ['Service page', /\bservices? page\b/i],
    ['Portfolio page', /\bportfolio page\b/i], ['FAQ page', /\bfaq page\b/i],
    ['Blog', /\bblog\b/i], ['Mobile app', /\bmobile app\b/i], ['Web app', /\bweb app\b/i],
    ['Dashboard', /\bdashboard\b/i], ['Admin panel', /\badmin(?:istrator)? panel\b/i],
    ['Logo', /\blogo\b/i], ['Brand identity', /\bbrand(?:ing| identity)\b/i],
    ['Wireframes', /\bwireframes?\b/i], ['Prototype', /\bprototypes?\b/i],
    ['Report', /\breports?\b/i], ['Brochure', /\bbrochures?\b/i],
    ['Newsletter', /\bnewsletters?\b/i], ['Online store', /\b(?:online store|e-?commerce)\b/i],
  ]);
  const pageNames = [...text.matchAll(/\b([\w-]+(?:\s+[\w-]+){0,2}\s+page)s?\b/gi)]
    .map((match) => match[1].replace(/^(?:a|an|the)\s+/i, '').trim())
    .filter((name) => name.length > 4);
  fieldValues.deliverables = [...new Map([...knownDeliverables, ...pageNames].map((name) => [name.toLowerCase(), name])).values()].join('; ');
  fieldValues.features = matchPhrases([
    ['Contact form', /\bcontact form\b/i], ['Search', /\bsearch\b/i],
    ['Booking', /\bbooking\b/i], ['Checkout', /\bcheckout\b/i],
    ['Login', /\blogin\b/i], ['Payments', /\bpayments?\b/i],
    ['Filtering', /\bfilters?\b/i], ['Integration', /\bintegrat(?:e|ion)\b/i],
  ]).join('; ');
  fieldValues.constraints = [...new Set(sentences.filter((sentence) => /\b(?:mobile|responsive|accessib|wordpress|shopify|must use|needs? to|should work|existing platform)\b/i.test(sentence)).map((sentence) => sentence.trim()))].join(' ');
  const dateMatches = chrono.parse(text, new Date());
  const urgencyMatches = text.match(/\b(?:asap|as soon as possible|urgent(?:ly)?|soon|quickly)\b/gi) || [];
  fieldValues.deadline = [...new Set([...urgencyMatches, ...dateMatches.map((match) => match.text.trim())])].join('; ');
  const budgetMatches = [
    ...text.matchAll(/(?<![a-z])(?:rs\.?|inr|₹)\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:-|to)\s*(?:(?:rs\.?|inr|₹)\s*)?[\d,]+(?:\.\d{1,2})?)?/gi),
    ...text.matchAll(/\b[\d,]+(?:\.\d{1,2})?\s*(?:rs\.?|inr|₹)(?![a-z])/gi),
    ...text.matchAll(/\$\s*[\d,]+(?:\.\d{1,2})?(?:\s*(?:-|to)\s*\$?\s*[\d,]+(?:\.\d{1,2})?)?/gi),
    ...text.matchAll(/\b(?:budget|cost|price|spend)(?:\s+of)?\s+\$?\s*[\d,]+(?:\.\d{1,2})?\b/gi),
  ].map((match) => match[0].trim().replace(/[.,;:]+$/, ''));
  fieldValues.budget = [...new Set(budgetMatches)].join('; ');
  fieldValues.responsibilities = sentences.filter((sentence) => /\b(?:i will|client will|you will|we will|provided by|provide the)\b/i.test(sentence)).map((sentence) => sentence.trim()).join(' ');
  fieldValues.audience = sentences.filter((sentence) => /\b(?:target audience|for (?:students|parents|customers|users|visitors|small businesses|freelancers)|used by|designed for)\b/i.test(sentence)).map((sentence) => sentence.trim()).join(' ');

  const lower = text.toLowerCase();
  const vagueTerms = [
    { match: /\bmodern\b/i, field: 'Visual direction', question: 'What visual style feels right? Could you share a reference site, brand guide, or a few adjectives?' },
    { match: /\buser[- ]friendly\b|\beasy to use\b/i, field: 'Audience and usability', question: 'Who will use this, and what is the most important thing they should be able to do?' },
    { match: /\b(?:asap|soon|urgent|quickly)\b/i, field: 'Deadline', question: 'What is the exact delivery date, and are there any review milestones?' },
    { match: /\bhigh[- ]quality\b|\bprofessional\b/i, field: 'Quality expectations', question: 'Are there examples that match the quality or finish you have in mind?' },
  ];
  const questions = vagueTerms.filter(({ match }) => match.test(text)).map(({ field, question }) => ({ field, question }));
  const requirements = fields.map(([key, label]) => {
    const value = fieldValues[key];
    let status = value ? 'confirmed' : 'missing';
    const hasCalendarDate = dateMatches.some((match) => ['day', 'weekday', 'month', 'year'].some((part) => match.start.isCertain(part)));
    if (key === 'deadline' && value && !hasCalendarDate) status = 'unclear';
    if (key === 'objective' && /\b(?:modern|user[- ]friendly|professional|nice|good)\b/i.test(value)) status = 'unclear';
    return { key, label, value, status };
  });
  const conflicts = [];
  const durationMatches = [...lower.matchAll(/\b(?:within|in)\s+(\d+)\s+days?\b/g)].map((match) => Number(match[1]));
  if (/\basap\b|\burgent\b/.test(lower) && durationMatches.some((days) => days > 30)) {
    conflicts.push('The request says “ASAP” but also gives a delivery window longer than 30 days. Confirm which timing is intended.');
  }
  if (/\b(?:no budget|unlimited budget)\b/.test(lower) && /\b(?:under|maximum|max|budget of)\s*\$?\s*\d/i.test(text)) {
    conflicts.push('The request contains both an open-ended budget and a specific spending limit. Confirm the budget.');
  }
  return { requirements, questions, conflicts };
}

function mergeExplicitValues(primary, supplemental) {
  if (!primary) return supplemental;
  if (!supplemental) return primary;
  const known = primary.toLowerCase();
  const additions = supplemental.split(';').map((value) => value.trim()).filter((value) => value && !known.includes(value.toLowerCase()));
  return additions.length ? `${primary}; ${additions.join('; ')}` : primary;
}

async function extractWithModel(request) {
  if (!process.env.GEMINI_API_KEY) return fallbackExtract(request);
  const model = new ChatGoogleGenerativeAI({
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    temperature: 0,
  });
  const response = await model.invoke([
    ['system', `You analyze freelance project requests. Return only valid JSON with keys requirements, questions, conflicts. requirements is an array of objects {key,label,value,status}, using exactly these keys: ${fields.map(([key]) => key).join(', ')}. Status must be confirmed, unclear, or missing. Confirmed means explicitly stated; unclear means stated but subjective or underspecified; missing means absent. Never invent details. Extract every explicitly named deliverable as a concrete output, including each page, screen, form, artifact, and requested integration, preserving specific names even when they are uncommon. Do not collapse a list to just "website". Capture dates, weekdays, months, years, times, and relative date phrases exactly as written in the deadline. Capture currency amounts including INR, Rs, and the rupee symbol in the budget. questions is an array of {field,question} for vague/unclear details. conflicts is an array of concise conflict explanations. A request may be short; classify each field.`],
    ['human', request],
  ]);
  const content = typeof response.content === 'string' ? response.content : response.content.map((part) => part.text || '').join('');
  return JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, ''));
}

const AnalysisState = Annotation.Root({
  request: Annotation(),
  analysis: Annotation(),
});

const graph = new StateGraph(AnalysisState)
  .addNode('extract_and_classify', async ({ request }) => ({ analysis: await extractWithModel(request) }))
  .addEdge(START, 'extract_and_classify')
  .addEdge('extract_and_classify', END)
  .compile();

export async function analyzeRequest(request) {
  const result = await graph.invoke({ request });
  const extracted = result.analysis || {};
  const deterministic = fallbackExtract(request);
  const byKey = new Map((extracted.requirements || []).map((item) => [item.key, item]));
  const requirements = fields.map(([key, label]) => {
    const item = byKey.get(key);
    const backup = deterministic.requirements.find((field) => field.key === key);
    if (!item || !['confirmed', 'unclear', 'missing'].includes(item.status)) return backup;
    const modelValue = typeof item.value === 'string' ? item.value.trim() : '';
    const backupValue = backup?.value || '';
    const value = ['deadline', 'budget', 'deliverables'].includes(key)
      ? mergeExplicitValues(modelValue, backupValue)
      : modelValue || backupValue;
    const status = ['deadline', 'budget', 'deliverables'].includes(key) && backup?.status === 'confirmed'
      ? 'confirmed'
      : item.status;
    return { key, label, value, status };
  });
  return {
    analysisProvider: process.env.GEMINI_API_KEY ? 'gemini' : 'fallback',
    requirements,
    questions: Array.isArray(extracted.questions) ? extracted.questions : [],
    conflicts: Array.isArray(extracted.conflicts) ? extracted.conflicts : [],
  };
}