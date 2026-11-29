// Benchmark + self-check: `node test.mjs`
// Each persona = an opening message + the full ground-truth profile. A simulated citizen answers the agent's
// questions from the ground truth. We compare the agent's final decision with an oracle that knows every field.
import assert from 'node:assert/strict';
import { FIELDS, SCHEMES, understand, answer, infer, nextQuestion, match, evaluate, plan } from './engine.js';

const base = { state: 'Uttar Pradesh', age: 35, gender: 'male', occupation: 'labourer', area: 'rural', annual_income: 90000, land_acres: 0, is_bpl: false, category: 'General',
  has_pucca_house: true, has_lpg: true, has_bank_account: true, is_taxpayer: false, is_pregnant: false, girl_child_under10: false };
const P = (text, truth) => ({ text, truth: { ...base, ...truth } });
const personas = [
  P('I am Sunita, 34, a widow in a village in Madhya Pradesh. I sell vegetables on a thela and earn about 6000 a month. We cook on a chulha and live in a kutcha house. I have a daughter aged 7 and a BPL ration card.',
    { age: 34, gender: 'female', occupation: 'street_vendor', annual_income: 72000, is_bpl: true, has_pucca_house: false, has_lpg: false, girl_child_under10: true, has_bank_account: false, category: 'OBC', state: 'Madhya Pradesh' }),
  P('मैं रामलाल हूँ, 52 साल का किसान, उत्तर प्रदेश के गाँव में रहता हूँ। मेरे पास 2 एकड़ ज़मीन है। कमाई 8000 महीना है।',
    { age: 52, occupation: 'farmer', land_acres: 2, annual_income: 96000, is_bpl: true }),
  P("I'm 19, an SC student in Pune city, family income 1.8 lakh a year. I don't have a bank account.",
    { state: 'Maharashtra', age: 19, occupation: 'student', area: 'urban', category: 'SC', annual_income: 180000, has_bank_account: false }),
  P('carpenter, 28 yrs, Rajasthan, earn 12k per month, we do not have a ration card', { state: 'Rajasthan', age: 28, occupation: 'artisan', annual_income: 144000 }),
  P('I am a 72 year old retired man living with my son in Lucknow city.', { age: 72, occupation: 'unemployed', area: 'urban', annual_income: 0 }),
  P('I am 26, pregnant with my first child, my husband is a daily wage labourer in a village in Bihar. We earn 7000 a month.',
    { state: 'Bihar', age: 26, gender: 'female', occupation: 'homemaker', is_pregnant: true, annual_income: 84000, has_lpg: false, is_bpl: true }),
  P('Software engineer, 31, Bengaluru, salary 18 lakh a year, I pay income tax.', { state: 'Karnataka', age: 31, occupation: 'salaried', area: 'urban', annual_income: 1800000, is_taxpayer: true }),
  P('I am a 38 year old woman starting a business making pickles in Indore city. I am from the ST community.',
    { state: 'Madhya Pradesh', age: 38, gender: 'female', occupation: 'entrepreneur', area: 'urban', category: 'ST', annual_income: 150000 }),
  P('मैं 45 साल की महिला हूँ, गाँव में रहती हूँ, दर्जी का काम करती हूँ, कमाई 5000 महीना। हमारे पास गैस नहीं है, चूल्हा जलाते हैं।',
    { age: 45, gender: 'female', occupation: 'artisan', annual_income: 60000, has_lpg: false, is_bpl: true, has_pucca_house: false }),
  P('I drive a rickshaw in Kolkata, 33 years, earn 10000 per month, live in a slum, no pucca house.',
    { state: 'West Bengal', age: 33, occupation: 'labourer', area: 'urban', annual_income: 120000, has_pucca_house: false }),
  P('Farmer from Punjab, 60 years old, own 12 acres, pay income tax.', { state: 'Punjab', age: 60, occupation: 'farmer', land_acres: 12, annual_income: 900000, is_taxpayer: true }),
  P('I am 23, OBC, studying in college in Jaipur city, family income 2 lakh a year.', { state: 'Rajasthan', age: 23, occupation: 'student', area: 'urban', category: 'OBC', annual_income: 200000 }),
  P('I am a 67 year old widow in a village, I have a BPL card and no gas connection.',
    { age: 67, gender: 'female', occupation: 'unemployed', is_bpl: true, has_lpg: false, annual_income: 20000 }),
  P('Potter, 41, Gujarat village, earn 1.2 lakh a year, kutcha house.', { state: 'Gujarat', age: 41, occupation: 'artisan', annual_income: 120000, has_pucca_house: false }),
  P('I sell tea on a cart near the station in Nagpur city. I am 29. I have a 4 year old daughter.',
    { state: 'Maharashtra', age: 29, occupation: 'street_vendor', area: 'urban', girl_child_under10: true, annual_income: 110000 }),
  P('मैं 35 साल का मजदूर हूँ, दिहाड़ी करता हूँ, बिहार के गाँव में, राशन कार्ड है, बैंक खाता नहीं है।',
    { state: 'Bihar', age: 35, occupation: 'labourer', is_bpl: true, has_bank_account: false, annual_income: 80000 }),
  P('Homemaker, 30, in Chennai city, husband earns 25000 per month, we have a daughter aged 2.',
    { state: 'Tamil Nadu', age: 30, gender: 'female', occupation: 'homemaker', area: 'urban', annual_income: 300000, girl_child_under10: true }),
  P('I am 48, landless farm worker in Odisha village, SC, earn 4000 per month.',
    { state: 'Odisha', age: 48, occupation: 'labourer', category: 'SC', annual_income: 48000, is_bpl: true }),
  P('Unemployed, 21, living in a town in Haryana, no bank account.', { state: 'Haryana', age: 21, occupation: 'unemployed', area: 'urban', has_bank_account: false, annual_income: 60000 }),
  // Indore & Madhya Pradesh personas
  P("I'm 22, finished class 12 last year and have no job. I live in Indore with my parents, family income 2 lakh a year.",
    { state: 'Madhya Pradesh', age: 22, occupation: 'unemployed', area: 'urban', annual_income: 200000 }),
  P('मैं 40 साल की गृहिणी हूँ, भोपाल में रहती हूँ, पति की कमाई 12000 महीना है।',
    { state: 'Madhya Pradesh', age: 40, gender: 'female', occupation: 'homemaker', area: 'urban', annual_income: 144000 }),
  P('Kisan from a village near Ujjain, 45 years, 4 acres land, earn 1.5 lakh a year.',
    { state: 'Madhya Pradesh', age: 45, occupation: 'farmer', land_acres: 4, annual_income: 150000 }),
  P('I am a 31 year old construction labourer in Indore, earn 11000 a month, live in a basti, I have a ration card.',
    { state: 'Madhya Pradesh', age: 31, occupation: 'labourer', area: 'urban', annual_income: 132000, is_bpl: true, has_pucca_house: false }),
  P('Kisan hoon, 39 saal, 3 acre zameen, gaon mein rehta hoon, kamai 9000 mahina', { age: 39, occupation: 'farmer', land_acres: 3, annual_income: 108000 }),
];

function reply(field, truth) {
  const v = truth[field];
  if (FIELDS[field].type === 'bool') return v ? 'yes' : 'no';
  if (field === 'annual_income') return `${Math.round(v / 12)} per month`;
  return String(v);
}

function converse({ text, truth }) {
  const t0 = performance.now();
  const profile = { ...understand(text) }, skipped = new Set();
  let asked = 0;
  for (;;) {
    const q = nextQuestion(infer(profile).profile, skipped);
    if (!q || asked >= 8) break;
    asked++;
    Object.assign(profile, answer(q, reply(q, truth)));
    if (profile[q] === undefined) skipped.add(q);
  }
  const final = infer(profile).profile;
  return { got: new Set(match(final).eligible.map(s => s.id)), asked, ms: performance.now() - t0, final };
}

let tp = 0, fp = 0, fn = 0, qs = 0, ms = 0, exact = 0, extracted = 0, stated = 0;
const rows = [];
for (const per of personas) {
  const want = new Set(SCHEMES.filter(s => evaluate(s, per.truth) === true).map(s => s.id));
  const { got, asked, ms: t } = converse(per);
  const _tp = [...got].filter(x => want.has(x)).length;
  tp += _tp; fp += got.size - _tp; fn += want.size - _tp; qs += asked; ms += t;
  if (_tp === got.size && _tp === want.size) exact++;
  const parsed = understand(per.text);
  for (const [k, v] of Object.entries(parsed)) if (k in FIELDS) { stated++; if (per.truth[k] === v) extracted++; }
  rows.push(`${per.text.slice(0, 48).padEnd(48)}  q=${asked}  schemes=${got.size}/${want.size}  ${[...want].filter(x => !got.has(x)).map(x => '-' + x).concat([...got].filter(x => !want.has(x)).map(x => '+' + x)).join(' ')}`);
}
const n = personas.length, precision = tp / (tp + fp), recall = tp / (tp + fn);
console.log(rows.join('\n'));
console.log(`\nPersonas: ${n}   Scheme rules: ${SCHEMES.length}   Profile fields: ${Object.keys(FIELDS).length}`);
console.log(`Extraction accuracy (facts parsed from first message that match truth): ${(100 * extracted / stated).toFixed(1)}% of ${stated}`);
console.log(`Eligibility precision ${(100 * precision).toFixed(1)}%   recall ${(100 * recall).toFixed(1)}%   exact-match personas ${exact}/${n}`);
console.log(`Avg follow-up questions ${(qs / n).toFixed(2)} (a full form asks ${Object.keys(FIELDS).length})   Avg agent time ${(ms / n).toFixed(2)} ms/conversation`);

// Unit checks on tricky parsing.
assert.equal(understand("I am Sunita, 34, I have a daughter aged 7").age, 34);
assert.equal(understand('earn 6000 a month').annual_income, 72000);
assert.equal(understand('income 1.8 lakh a year').annual_income, 180000);
assert.equal(understand("I don't have a bank account").has_bank_account, false);
assert.equal(understand('मैं 45 साल की महिला हूँ').gender, 'female');
assert.equal(answer('has_bank_account', 'नहीं').has_bank_account, false);
const p = plan({}, SCHEMES.filter(s => ['jandhan', 'apy', 'pmjjby', 'pmayg'].includes(s.id)));
assert.equal(p.steps[0].where, 'bank'); assert.equal(p.steps.length, 2);
assert.ok(precision >= 0.9 && recall >= 0.85, 'benchmark regression');
console.log('All checks passed.');
