// Saarthi agent core: no DOM, runs in browser and Node (for tests/benchmark).
// Eligibility rules are simplified from official scheme guidelines; always verify on the official portal.

export const FIELDS = {
  state:            { type: 'choice', options: ['Madhya Pradesh', 'Uttar Pradesh', 'Bihar', 'Rajasthan', 'Maharashtra', 'Gujarat', 'Chhattisgarh', 'Delhi', 'Karnataka', 'Tamil Nadu', 'West Bengal', 'Odisha', 'Punjab', 'Haryana', 'Kerala', 'Telangana', 'Andhra Pradesh', 'Jharkhand', 'Assam', 'Uttarakhand'],
                      q: { en: 'Which state do you live in?', hi: 'आप किस राज्य में रहते हैं?' } },
  age:              { type: 'number', q: { en: 'How old are you?', hi: 'आपकी उम्र कितनी है?' } },
  gender:           { type: 'choice', options: ['female', 'male', 'other'], q: { en: 'Are you a woman, a man, or other?', hi: 'आप महिला हैं, पुरुष हैं या अन्य?' } },
  occupation:       { type: 'choice', options: ['farmer', 'street_vendor', 'artisan', 'labourer', 'student', 'entrepreneur', 'salaried', 'homemaker', 'unemployed'],
                      q: { en: 'What work do you do? (farmer, street vendor, artisan, labourer, student, business, salaried, homemaker)', hi: 'आप क्या काम करते हैं? (किसान, ठेला/रेहड़ी, कारीगर, मजदूर, छात्र, व्यापार, नौकरी, गृहिणी)' } },
  area:             { type: 'choice', options: ['rural', 'urban'], q: { en: 'Do you live in a village or a town/city?', hi: 'आप गाँव में रहते हैं या शहर में?' } },
  annual_income:    { type: 'number', q: { en: 'Roughly how much does your family earn? (e.g. "8000 a month" or "1.5 lakh a year")', hi: 'परिवार की लगभग कमाई कितनी है? (जैसे "8000 महीना" या "1.5 लाख साल")' } },
  land_acres:       { type: 'number', askIf: p => p.occupation === 'farmer', q: { en: 'How many acres of farmland is in your name?', hi: 'आपके नाम पर कितने एकड़ खेती की ज़मीन है?' } },
  is_bpl:           { type: 'bool', q: { en: 'Do you have a BPL / Antyodaya ration card?', hi: 'क्या आपके पास BPL / अंत्योदय राशन कार्ड है?' } },
  category:         { type: 'choice', options: ['SC', 'ST', 'OBC', 'General'], q: { en: 'Which category do you belong to? (SC / ST / OBC / General)', hi: 'आपकी श्रेणी क्या है? (SC / ST / OBC / सामान्य)' } },
  has_pucca_house:  { type: 'bool', q: { en: 'Does your family own a pucca (brick/concrete) house?', hi: 'क्या आपके परिवार के पास पक्का मकान है?' } },
  has_lpg:          { type: 'bool', q: { en: 'Does your household have an LPG gas connection?', hi: 'क्या घर में LPG गैस कनेक्शन है?' } },
  has_bank_account: { type: 'bool', q: { en: 'Do you have a bank account in your own name?', hi: 'क्या आपके नाम पर बैंक खाता है?' } },
  is_taxpayer:      { type: 'bool', q: { en: 'Does anyone in the family pay income tax?', hi: 'क्या परिवार में कोई इनकम टैक्स भरता है?' } },
  is_pregnant:      { type: 'bool', askIf: p => p.gender === 'female' && (p.age ?? 30) < 45, q: { en: 'Are you currently pregnant or did you deliver in the last year?', hi: 'क्या आप गर्भवती हैं या पिछले एक साल में प्रसव हुआ है?' } },
  girl_child_under10:{ type: 'bool', q: { en: 'Do you have a daughter below 10 years of age?', hi: 'क्या आपकी 10 साल से कम उम्र की बेटी है?' } },
};

export const DOCS = {
  aadhaar: 'Aadhaar card', bank: 'Bank passbook', photo: 'Passport-size photo', land: 'Land records (Khatauni / 7-12)',
  income: 'Income certificate', caste: 'Caste certificate', ration: 'Ration card', birth_girl: "Daughter's birth certificate",
  mcp: 'Mother & Child Protection (MCP) card', vending: 'Vending certificate / LoR from ULB', address: 'Address proof',
  marks: 'Previous marksheet & fee receipt', samagra: 'Samagra Family ID (MP)', skill: 'Trade / skill self-declaration', business: 'Business plan / quotation',
};

// when: list of [field, op, value]; every condition must hold. value = rough annual ₹ value (for ranking).
export const SCHEMES = [
  { id: 'jandhan', name: 'PM Jan Dhan Yojana', hi: 'प्रधानमंत्री जन धन योजना', value: 2000, where: 'bank',
    benefit: 'Zero-balance bank account + RuPay card with ₹2 lakh accident cover. Unlocks every DBT scheme.',
    when: [['has_bank_account', '=', false]], docs: ['aadhaar', 'photo'], url: 'https://pmjdy.gov.in' },
  // ---- Madhya Pradesh state schemes (Frontier 06: Indore & MP first) ----
  { id: 'ladlibehna', name: 'Mukhyamantri Ladli Behna Yojana (MP)', hi: 'मुख्यमंत्री लाड़ली बहना योजना', value: 15000, where: 'panchayat', needsBank: true, mp: true,
    benefit: '₹1,250+ every month into the woman\'s own bank account (married, widowed, divorced or deserted women).',
    when: [['state', '=', 'Madhya Pradesh'], ['gender', '=', 'female'], ['age', '>=', 21], ['age', '<=', 60], ['annual_income', '<=', 250000], ['is_taxpayer', '=', false], ['land_acres', '<=', 5]],
    docs: ['aadhaar', 'samagra', 'bank', 'photo'], url: 'https://cmladlibahna.mp.gov.in' },
  { id: 'kisankalyan', name: 'Mukhyamantri Kisan Kalyan Yojana (MP)', hi: 'मुख्यमंत्री किसान कल्याण योजना', value: 6000, where: 'auto', needsBank: true, mp: true,
    benefit: 'Additional ₹6,000 per year from the MP government on top of PM-KISAN, paid automatically.',
    when: [['state', '=', 'Madhya Pradesh'], ['occupation', 'in', ['farmer']], ['land_acres', '>', 0], ['is_taxpayer', '=', false]], docs: ['aadhaar', 'land', 'bank'], url: 'https://saara.mp.gov.in' },
  { id: 'seekhokamao', name: 'Mukhyamantri Seekho Kamao Yojana (MP)', hi: 'मुख्यमंत्री सीखो कमाओ योजना', value: 96000, where: 'online', mp: true, needsBank: true,
    benefit: 'Paid on-the-job training with a stipend of ₹8,000–10,000 per month for one year (Class 12 / ITI pass and above).',
    when: [['state', '=', 'Madhya Pradesh'], ['age', '>=', 18], ['age', '<=', 29], ['occupation', 'in', ['unemployed', 'student']]], docs: ['aadhaar', 'samagra', 'bank', 'marks'], url: 'https://mmsky.mp.gov.in' },
  { id: 'sambal', name: 'Sambal 2.0 – Jan Kalyan Yojana (MP)', hi: 'संबल 2.0 – जन कल्याण योजना', value: 5000, where: 'panchayat', mp: true,
    benefit: '₹4 lakh accidental-death and ₹2 lakh death cover, ₹16,000 maternity aid, and education support for workers\' children.',
    when: [['state', '=', 'Madhya Pradesh'], ['occupation', 'in', ['labourer', 'street_vendor', 'artisan', 'farmer', 'homemaker']], ['is_taxpayer', '=', false], ['land_acres', '<=', 2.5]],
    docs: ['aadhaar', 'samagra', 'bank'], url: 'https://sambal.mp.gov.in' },
  { id: 'pmkisan', name: 'PM-KISAN', hi: 'पीएम-किसान', value: 6000, where: 'csc', needsBank: true,
    benefit: '₹6,000 per year income support in three instalments.',
    when: [['occupation', 'in', ['farmer']], ['land_acres', '>', 0], ['is_taxpayer', '=', false]], docs: ['aadhaar', 'land', 'bank'], url: 'https://pmkisan.gov.in' },
  { id: 'pmjay', name: 'Ayushman Bharat PM-JAY', hi: 'आयुष्मान भारत', value: 25000, where: 'csc',
    benefit: '₹5 lakh per family per year cashless hospital cover.',
    any: [[['is_bpl', '=', true]], [['age', '>=', 70]]], docs: ['aadhaar', 'ration'], url: 'https://beneficiary.nha.gov.in' },
  { id: 'ujjwala', name: 'PM Ujjwala Yojana', hi: 'प्रधानमंत्री उज्ज्वला योजना', value: 2500, where: 'lpg',
    benefit: 'Free LPG connection, first refill and stove; ₹300 subsidy per refill.',
    when: [['gender', '=', 'female'], ['age', '>=', 18], ['has_lpg', '=', false], ['is_bpl', '=', true]], docs: ['aadhaar', 'ration', 'bank', 'photo'], needsBank: true, url: 'https://pmuy.gov.in' },
  { id: 'pmayg', name: 'PM Awas Yojana – Gramin', hi: 'प्रधानमंत्री आवास योजना – ग्रामीण', value: 120000, where: 'panchayat', needsBank: true,
    benefit: '₹1.2 lakh (₹1.3 lakh in hilly areas) to build a pucca house.',
    when: [['area', '=', 'rural'], ['has_pucca_house', '=', false], ['is_taxpayer', '=', false]], docs: ['aadhaar', 'bank', 'ration'], url: 'https://pmayg.nic.in' },
  { id: 'pmayu', name: 'PM Awas Yojana – Urban 2.0', hi: 'प्रधानमंत्री आवास योजना – शहरी', value: 250000, where: 'ulb', needsBank: true,
    benefit: 'Up to ₹2.5 lakh assistance for a pucca house (EWS).',
    when: [['area', '=', 'urban'], ['has_pucca_house', '=', false], ['annual_income', '<=', 300000]], docs: ['aadhaar', 'bank', 'income', 'address'], url: 'https://pmay-urban.gov.in' },
  { id: 'svanidhi', name: 'PM SVANidhi', hi: 'पीएम स्वनिधि', value: 10000, where: 'bank', needsBank: true,
    benefit: 'Collateral-free working-capital loan ₹10k → ₹20k → ₹50k with 7% interest subsidy and cashback.',
    when: [['occupation', 'in', ['street_vendor']]], docs: ['aadhaar', 'vending', 'bank'], url: 'https://pmsvanidhi.mohua.gov.in' },
  { id: 'vishwakarma', name: 'PM Vishwakarma', hi: 'पीएम विश्वकर्मा', value: 15000, where: 'csc', needsBank: true,
    benefit: '₹15,000 toolkit, paid skill training, and up to ₹3 lakh loan at 5%.',
    when: [['occupation', 'in', ['artisan']], ['age', '>=', 18]], docs: ['aadhaar', 'bank', 'skill', 'ration'], url: 'https://pmvishwakarma.gov.in' },
  { id: 'mudra', name: 'PM Mudra Yojana', hi: 'प्रधानमंत्री मुद्रा योजना', value: 5000, where: 'bank', needsBank: true,
    benefit: 'Collateral-free business loan up to ₹20 lakh (Shishu / Kishore / Tarun / Tarun Plus).',
    when: [['occupation', 'in', ['entrepreneur', 'artisan', 'street_vendor']]], docs: ['aadhaar', 'bank', 'business', 'address'], url: 'https://www.mudra.org.in' },
  { id: 'standup', name: 'Stand-Up India', hi: 'स्टैंड-अप इंडिया', value: 20000, where: 'bank', needsBank: true,
    benefit: '₹10 lakh – ₹1 crore loan for a new enterprise for SC/ST and women founders.',
    when: [['occupation', 'in', ['entrepreneur']], ['age', '>=', 18]], any: [[['gender', '=', 'female']], [['category', 'in', ['SC', 'ST']]]], docs: ['aadhaar', 'bank', 'business', 'caste'], url: 'https://www.standupmitra.in' },
  { id: 'ssy', name: 'Sukanya Samriddhi Yojana', hi: 'सुकन्या समृद्धि योजना', value: 3000, where: 'bank',
    benefit: 'Tax-free savings for your daughter at 8.2% interest; deposits from ₹250/year.',
    when: [['girl_child_under10', '=', true]], docs: ['birth_girl', 'aadhaar', 'address'], url: 'https://www.indiapost.gov.in' },
  { id: 'pmmvy', name: 'PM Matru Vandana Yojana', hi: 'प्रधानमंत्री मातृ वंदना योजना', value: 5000, where: 'anganwadi', needsBank: true,
    benefit: '₹5,000 for the first child (₹6,000 if the second child is a girl).',
    when: [['gender', '=', 'female'], ['is_pregnant', '=', true]], docs: ['aadhaar', 'mcp', 'bank'], url: 'https://pmmvy.wcd.gov.in' },
  { id: 'apy', name: 'Atal Pension Yojana', hi: 'अटल पेंशन योजना', value: 3000, where: 'bank', needsBank: true,
    benefit: 'Guaranteed pension of ₹1,000–5,000 per month from age 60.',
    when: [['age', '>=', 18], ['age', '<=', 40], ['is_taxpayer', '=', false]], docs: ['aadhaar', 'bank'], url: 'https://www.npscra.nsdl.co.in' },
  { id: 'pmsym', name: 'PM Shram Yogi Maandhan', hi: 'पीएम श्रम योगी मानधन', value: 3600, where: 'csc', needsBank: true,
    benefit: '₹3,000 per month pension from age 60; government matches your contribution.',
    when: [['age', '>=', 18], ['age', '<=', 40], ['annual_income', '<=', 180000], ['occupation', 'in', ['street_vendor', 'artisan', 'labourer', 'farmer', 'homemaker']], ['is_taxpayer', '=', false]],
    docs: ['aadhaar', 'bank'], url: 'https://maandhan.in' },
  { id: 'pmjjby', name: 'PM Jeevan Jyoti Bima', hi: 'पीएम जीवन ज्योति बीमा', value: 2000, where: 'bank', needsBank: true,
    benefit: '₹2 lakh life cover for ₹436 per year.',
    when: [['age', '>=', 18], ['age', '<=', 50]], docs: ['aadhaar', 'bank'], url: 'https://jansuraksha.gov.in' },
  { id: 'pmsby', name: 'PM Suraksha Bima', hi: 'पीएम सुरक्षा बीमा', value: 1000, where: 'bank', needsBank: true,
    benefit: '₹2 lakh accident cover for ₹20 per year.',
    when: [['age', '>=', 18], ['age', '<=', 70]], docs: ['aadhaar', 'bank'], url: 'https://jansuraksha.gov.in' },
  { id: 'nsap', name: 'Indira Gandhi Old Age Pension', hi: 'इंदिरा गांधी वृद्धावस्था पेंशन', value: 2400, where: 'panchayat', needsBank: true,
    benefit: 'Monthly pension (₹200–500 central share + state top-up).',
    when: [['age', '>=', 60], ['is_bpl', '=', true]], docs: ['aadhaar', 'bank', 'ration', 'photo'], url: 'https://nsap.nic.in' },
  { id: 'postmatric', name: 'Post-Matric Scholarship (SC/ST)', hi: 'पोस्ट-मैट्रिक छात्रवृत्ति', value: 15000, where: 'online', needsBank: true,
    benefit: 'Full tuition fees + maintenance allowance for Class 11 onwards.',
    when: [['occupation', 'in', ['student']], ['category', 'in', ['SC', 'ST']], ['annual_income', '<=', 250000]], docs: ['aadhaar', 'bank', 'caste', 'income', 'marks'], url: 'https://scholarships.gov.in' },
];

export const WHERE = {
  bank: 'Bank branch / Bank Mitra', csc: 'Common Service Centre (CSC)', panchayat: 'Gram Panchayat / ward office', auto: 'Automatic (no visit)',
  ulb: 'Municipal (ULB) office', anganwadi: 'Anganwadi centre', lpg: 'LPG distributor', online: 'Online portal (scholarships.gov.in)',
};

// ---------- rule evaluation ----------
function test([field, op, val], p) {
  const x = p[field];
  if (x === undefined || x === null) return null;
  switch (op) {
    case '=': return x === val;
    case 'in': return val.includes(x);
    case '>': return x > val;
    case '>=': return x >= val;
    case '<=': return x <= val;
  }
}
function all(conds, p) {
  let unknown = false;
  for (const c of conds) { const r = test(c, p); if (r === false) return false; if (r === null) unknown = true; }
  return unknown ? null : true;
}
// true = eligible, false = not, null = undecided
export function evaluate(s, p) {
  const a = all(s.when || [], p);
  if (a === false || !s.any) return a;
  const branches = s.any.map(b => all(b, p));
  if (branches.includes(true)) return a;
  if (branches.every(b => b === false)) return false;
  return null;
}
const fieldsOf = s => [...(s.when || []), ...(s.any || []).flat()].map(c => c[0]);

// ---------- inference: facts that follow from other facts ----------
export function infer(p) {
  const out = { ...p }, why = {};
  if (out.is_taxpayer === undefined && out.annual_income !== undefined && out.annual_income <= 300000) { out.is_taxpayer = false; why.is_taxpayer = 'income below taxable limit'; }
  if (out.land_acres === undefined && out.occupation && out.occupation !== 'farmer') { out.land_acres = 0; why.land_acres = 'not a farmer'; }
  if (out.is_pregnant === undefined && (out.gender === 'male' || (out.age ?? 0) >= 50)) { out.is_pregnant = false; why.is_pregnant = 'not applicable'; }
  if (out.has_pucca_house === undefined && /kutcha|homeless/.test(out._notes || '')) out.has_pucca_house = false;
  return { profile: out, inferred: why };
}

// ---------- the planner: choose the single most useful next question ----------
export function nextQuestion(p, skipped = new Set()) {
  const score = {};
  for (const s of SCHEMES) {
    if (evaluate(s, p) !== null) continue;
    const unknown = [...new Set(fieldsOf(s))].filter(f => p[f] === undefined && !skipped.has(f) && (!FIELDS[f].askIf || FIELDS[f].askIf(p)));
    // Questions that settle schemes closest to a decision, weighted by ₹ value, win.
    for (const f of unknown) score[f] = (score[f] || 0) + Math.log10(s.value) / unknown.length;
  }
  // A missing bank account blocks every DBT payout, so it outranks single-scheme questions.
  if (p.has_bank_account === undefined && !skipped.has('has_bank_account') && SCHEMES.some(s => s.needsBank && evaluate(s, p) === true))
    score.has_bank_account = (score.has_bank_account || 0) + 5;
  const order = Object.keys(FIELDS);
  const best = Object.entries(score).sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))[0];
  return best ? best[0] : null;
}

export function match(p) {
  const eligible = [], possible = [];
  for (const s of SCHEMES) {
    const r = evaluate(s, p);
    if (r === true) eligible.push(s); else if (r === null) possible.push(s);
  }
  eligible.sort((a, b) => b.value - a.value);
  return { eligible, possible };
}

// Minimum-visit plan: bank account first (it unlocks DBT), then one visit per office.
export function plan(p, eligible) {
  const steps = [];
  const jd = eligible.find(s => s.id === 'jandhan');
  if (jd) steps.push({ where: 'bank', schemes: [jd], note: 'Do this first: every other benefit is paid into this account.' });
  const byPlace = {};
  for (const s of eligible) if (s !== jd && s.where !== 'auto') (byPlace[s.where] ||= []).push(s);
  const places = Object.entries(byPlace).sort((a, b) => b[1].reduce((t, s) => t + s.value, 0) - a[1].reduce((t, s) => t + s.value, 0));
  if (jd && byPlace.bank) { steps[0].schemes.push(...byPlace.bank); delete byPlace.bank; }
  for (const [where, schemes] of places) if (byPlace[where]) steps.push({ where, schemes });
  const docs = {};
  for (const s of eligible) for (const d of s.docs) (docs[d] ||= []).push(s.name);
  const total = eligible.reduce((t, s) => t + s.value, 0);
  const auto = eligible.filter(s => s.where === 'auto');
  return { steps, auto, docs, total, visitsSaved: Math.max(0, eligible.length - steps.length) };
}

// ---------- offline natural-language understanding (English + Hindi + Hinglish) ----------
const STATES = ['andhra pradesh', 'arunachal pradesh', 'assam', 'bihar', 'chhattisgarh', 'goa', 'gujarat', 'haryana', 'himachal pradesh', 'jharkhand', 'karnataka', 'kerala', 'madhya pradesh', 'maharashtra', 'manipur', 'meghalaya', 'mizoram', 'nagaland', 'odisha', 'punjab', 'rajasthan', 'sikkim', 'tamil nadu', 'telangana', 'tripura', 'uttar pradesh', 'uttarakhand', 'west bengal', 'delhi', 'jammu', 'kashmir', 'ladakh', 'puducherry'];
const NEG = /(\bno\b|\bnot\b|\bnever\b|\bwithout\b|don'?t|do not|haven'?t|nahi|nahin|नहीं|ना\b|बिना)/;

// Finds a keyword and whether it is negated in the same clause.
function hit(t, re) {
  const m = re.exec(t);
  if (!m) return undefined;
  const clauseStart = Math.max(t.lastIndexOf('.', m.index), t.lastIndexOf(',', m.index), t.lastIndexOf(' but ', m.index), t.lastIndexOf('।', m.index));
  const before = t.slice(clauseStart + 1, m.index), after = t.slice(m.index + m[0].length, m.index + m[0].length + 14);
  return !(NEG.test(before.split(/\s+/).slice(-4).join(' ')) || /^\s*(?:hai |है )?(nahi|nahin|नहीं|na\b)/.test(after));
}

function money(numStr, unit, per) {
  let n = parseFloat(numStr.replace(/,/g, ''));
  if (/lakh|lac|लाख/.test(unit || '')) n *= 100000;
  else if (/^k$|thousand|hazar|हजार|हज़ार/.test(unit || '')) n *= 1000;
  if (/month|mahin|महीन|माह|pm|\/m/.test(per || '') || (!per && n < 50000)) n *= 12;
  return Math.round(n);
}

export function understand(text) {
  const t = ' ' + text.toLowerCase().replace(/\s+/g, ' ') + ' ';
  const p = {};
  let m;
  // Ignore ages that belong to children ("daughter aged 7") when reading the speaker's age.
  const self = t.replace(/\d{1,2}[ -]?(?:years?|yrs?|saal|साल)[ -]?old (?:daughter|son|child|girl|boy)|(daughter|son|child|kid|beti|beta|bachch?[ae]|बेटी|बेटा|बच्च[ाे])[^.,।]{0,25}/g, ' ');
  if ((m = self.match(/(\d{1,3})\s*(?:years?|yrs?|yo\b|y\/o|saal|sal\b|वर्ष|साल)/)) || (m = self.match(/(?:age|aged|umar|उम्र)\s*(?:is|:)?\s*(\d{1,3})/)) ||
      (m = self.match(/(?:\bi am|\bi'm|मैं)[^\d.।]{0,25}?\b(\d{2})\b(?!\s*(?:acres?|lakh|k\b|thousand|%|rs|rupees|एकड़|लाख|हजार))/)))
    if (+m[1] > 0 && +m[1] < 110) p.age = +m[1];
  // "my husband" or Hindi feminine verb forms (रहती/करती) imply a female speaker; "my wife" or रहता/करता imply male.
  if (/\b(woman|female|widow|lady|mahila|aurat|pregnant|husband|pati)\b|महिला|औरत|विधवा|गर्भवती|पति|(रहती|करती|कमाती|जलाती) (हूँ|हूं)/.test(t)) p.gender = 'female';
  else if (/\b(man|male|widower|father|aadmi|purush|wife|patni)\b|पुरुष|आदमी|पत्नी|(रहता|करता|कमाता) (हूँ|हूं)|का किसान|का मजदूर/.test(t)) p.gender = 'male';
  const occ = [
    ['farmer', /farmer|farming|kisan|kheti|cultivat|किसान|खेती/],
    ['street_vendor', /vendor|hawker|thela|thele|rehri|rehdi|cart|sell(?:s|ing)? (?:vegetables|fruits|tea|snacks|food)|sabzi|ठेला|रेहड़ी|सब्जी बेच/],
    ['artisan', /carpenter|potter|weaver|tailor|blacksmith|goldsmith|cobbler|barber|mason|artisan|basket|sculptor|washerman|dhobi|lohar|kumhar|darzi|बढ़ई|कुम्हार|दर्जी|लोहार|कारीगर|बुनकर|नाई/],
    ['unemployed', /unemployed|no job|jobless|looking for (?:a )?(?:job|work)|berozgar|बेरोजगार/],
    ['student', /student|studying|college|class 1[12]|school|पढ़ाई|छात्र/],
    ['labourer', /labou?rer|labour|mazdoor|majdoor|daily wage|construction|domestic worker|maid|rickshaw|मजदूर|मज़दूर|दिहाड़ी/],
    ['entrepreneur', /start(?:ing)? a business|my business|own business|shop|startup|dukaan|enterprise|व्यापार|दुकान/],
    ['salaried', /salaried|job at|office job|government job|naukri|नौकरी/],
    ['homemaker', /homemaker|housewife|grihini|गृहिणी/],
  ];
  for (const [o, re] of occ) if (re.test(t)) { p.occupation = o; break; }
  if (/village|gaon|gaanv|rural|gram\b|गाँव|गांव|ग्रामीण/.test(t)) p.area = 'rural';
  else if (/\bcity\b|town|urban|slum|basti|metro|शहर|नगर/.test(t)) p.area = 'urban';
  if ((m = t.match(/(?:\b(?:earns?|earning|income|kamata|kamati|kamai|kamaai|salary|makes?)\b|आय|कमाई|कमाता|कमाती)[^\d₹]{0,25}₹?\s*([\d,.]+)\s*(lakh|lac|k\b|thousand|hazar|हजार|हज़ार|लाख)?\s*(?:rs|rupees|रुपये)?\s*(?:a|per|\/|every|har|प्रति|हर)?\s*(month|mahina|mahine|महीने|महीना|माह|year|annum|saal|साल|वर्ष)?/)) ||
      (m = t.match(/₹?\s*([\d,.]+)\s*(lakh|lac|k\b|thousand|hazar|हजार|लाख)?\s*(?:rs|rupees|रुपये)?\s*(?:a|per|\/|every|har|प्रति|हर)\s*(month|mahina|महीने|महीना|year|annum|saal|साल)/)))
    p.annual_income = money(m[1], m[2], m[3]);
  if ((m = t.match(/([\d.]+)\s*(acres?|acre|एकड़|bigha|बीघा|hectares?|हेक्टेयर)/))) {
    let a = parseFloat(m[1]); if (/bigha|बीघा/.test(m[2])) a *= 0.62; if (/hectare|हेक्टेयर/.test(m[2])) a *= 2.47;
    p.land_acres = Math.round(a * 100) / 100;
  } else if (/landless|no land|bhoomiheen|भूमिहीन/.test(t)) p.land_acres = 0;
  let h;
  if ((h = hit(t, /\bbpl\b|antyodaya|ration card|below poverty|गरीबी रेखा|राशन कार्ड|अंत्योदय/)) !== undefined) p.is_bpl = h;
  if ((m = t.match(/\b(sc|st|obc)\b|scheduled caste|scheduled tribe|dalit|adivasi|tribal|अनुसूचित जाति|अनुसूचित जनजाति|आदिवासी|ओबीसी|\bgeneral\b|सामान्य/))) {
    const s = m[0];
    p.category = /\bst\b|tribe|adivasi|tribal|जनजाति|आदिवासी/.test(s) ? 'ST' : /\bsc\b|scheduled caste|dalit|अनुसूचित जाति/.test(s) ? 'SC' : /obc|ओबीसी/.test(s) ? 'OBC' : 'General';
  }
  if (/kutcha|kuccha|kachcha|kacha house|mud house|hut|jhopdi|jhuggi|homeless|no house|कच्चा|झोपड़ी/.test(t)) p.has_pucca_house = false;
  else if ((h = hit(t, /pucca|pakka|concrete house|पक्का/)) !== undefined) p.has_pucca_house = h;
  if (/chulha|chulah|firewood|wood fire|cow ?dung|kerosene stove|चूल्हा|लकड़ी/.test(t)) p.has_lpg = false;
  else if ((h = hit(t, /\blpg\b|gas cylinder|gas connection|cooking gas|गैस/)) !== undefined) p.has_lpg = h;
  if ((h = hit(t, /bank account|jan dhan|bank khata|बैंक खाता|बैंक में खाता/)) !== undefined) p.has_bank_account = h;
  if ((h = hit(t, /income tax|taxpayer|pay tax|itr|इनकम टैक्स|आयकर/)) !== undefined) p.is_taxpayer = h;
  if ((h = hit(t, /pregnant|expecting a baby|गर्भवती|garbhvati/)) !== undefined) p.is_pregnant = h;
  if ((m = t.match(/(?:daughter|beti|बेटी|girl child)[^.,]{0,20}?(\d{1,2})\s*(?:years?|yrs?|saal|साल|वर्ष)?|(\d{1,2})[ -]?(?:year|yr|saal|साल)[- ]?old (?:daughter|girl)/)))
    p.girl_child_under10 = +(m[1] || m[2]) < 10;
  else if ((h = hit(t, /daughter|beti|बेटी/)) === false) p.girl_child_under10 = false;
  for (const s of STATES) if (t.includes(s)) { p.state = s.replace(/\b\w/g, c => c.toUpperCase()); break; }
  const HI_STATES = { 'मध्य प्रदेश': 'Madhya Pradesh', 'मध्यप्रदेश': 'Madhya Pradesh', 'एमपी': 'Madhya Pradesh', 'उत्तर प्रदेश': 'Uttar Pradesh', 'बिहार': 'Bihar', 'राजस्थान': 'Rajasthan', 'महाराष्ट्र': 'Maharashtra', 'गुजरात': 'Gujarat', 'छत्तीसगढ़': 'Chhattisgarh' };
  for (const [k, v] of Object.entries(HI_STATES)) if (!p.state && t.includes(k)) p.state = v;
  // Indore & MP cities imply both the state and an urban address.
  if ((m = t.match(/\b(indore|bhopal|jabalpur|gwalior|ujjain|dewas|sagar|ratlam|rewa|satna|mhow|pithampur)\b|इंदौर|भोपाल|जबलपुर|ग्वालियर|उज्जैन|देवास/))) { p.state ||= 'Madhya Pradesh'; if (!/village|gaon|गाँव|गांव/.test(t)) p.area ||= 'urban'; }
  if (!p.state && /\bmp\b/.test(t)) p.state = 'Madhya Pradesh';
  return p;
}

// Parses a short answer to a specific question ("yes", "8000 a month", "OBC").
export function answer(field, text) {
  const f = FIELDS[field], t = text.toLowerCase().trim();
  const general = understand(text);
  if (general[field] !== undefined) return general;
  const out = { ...general };
  if (f.type === 'bool') {
    // Devanagari has no \b word boundary in JS regex, so end-of-word is matched explicitly.
    if (/^(y|yes|yeah|haan|ha|han|hai|हाँ|हां|जी|ji|sure|correct)(?=$|[\s.,!।])/.test(t)) out[field] = true;
    else if (/^(n|no|nope|nahi|nahin|नहीं|ना)(?=$|[\s.,!।])/.test(t)) out[field] = false;
  } else if (f.type === 'number') {
    const m = t.match(/([\d,.]+)\s*(lakh|lac|k\b|thousand|hazar|हजार|लाख)?\s*(?:a|per|\/|har)?\s*(month|mahina|महीने|year|saal|साल)?/);
    if (m) out[field] = field === 'annual_income' ? money(m[1], m[2], m[3]) : parseFloat(m[1].replace(/,/g, ''));
  } else if (f.type === 'choice') {
    const hitOpt = f.options.find(o => t.includes(o.toLowerCase()) || (o === 'General' && /general|सामान्य|open/.test(t)));
    if (hitOpt) out[field] = hitOpt;
  }
  return out;
}

// Optional LLM understanding via Gemini (structured output). Used directly with a personal key,
// or server-side by api/understand.js so visitors never see the key. Callers fall back to understand() on error.
export async function geminiExtract(text, apiKey, model = 'gemini-flash-latest') {
  const props = {};
  for (const [k, f] of Object.entries(FIELDS))
    props[k] = f.type === 'number' ? { type: 'NUMBER' } : f.type === 'bool' ? { type: 'BOOLEAN' } : { type: 'STRING', enum: f.options };
  props.annual_income.description = 'Household income per YEAR in rupees';
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: 'Extract only facts the citizen explicitly states (any language). Omit unknown fields.\n\n' + text }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: { type: 'OBJECT', properties: props } },
    }),
  });
  if (!res.ok) throw new Error('LLM ' + res.status);
  const j = await res.json();
  return clean(JSON.parse(j.candidates[0].content.parts[0].text));
}

// Keeps only known fields with valid types, so nothing unexpected from the model or the network reaches the agent.
export function clean(obj) {
  const out = {};
  for (const [k, f] of Object.entries(FIELDS)) {
    const v = obj?.[k];
    if (f.type === 'number' ? Number.isFinite(v) && v >= 0 : f.type === 'bool' ? typeof v === 'boolean' : f.options.includes(v)) out[k] = v;
  }
  return out;
}

export async function understandWithLLM(text, apiKey, model) {
  return { ...understand(text), ...await geminiExtract(text, apiKey, model) };
}

export async function understandViaProxy(text, url, timeoutMs = 8000) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }), signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error('proxy ' + res.status);
  return { ...understand(text), ...clean(await res.json()) };
}

export function draftApplication(p, s) {
  const lines = [
    `APPLICATION DRAFT — ${s.name} (${s.hi})`, `Prepared by Saarthi on ${new Date().toLocaleDateString('en-IN')}`, '',
    'Applicant details (verify before submitting):',
    p.name ? `  Name: ${p.name}` : '  Name: ____________________',
    `  Age: ${p.age ?? '____'}    Gender: ${p.gender ?? '____'}    Category: ${p.category ?? '____'}`,
    `  Residence: ${p.area ?? '____'}${p.state ? ', ' + p.state : ''}`,
    `  Occupation: ${(p.occupation || '____').replace('_', ' ')}    Annual family income: ₹${p.annual_income?.toLocaleString('en-IN') ?? '____'}`,
    '', `Benefit applied for: ${s.benefit}`, '', 'Documents attached:',
    ...s.docs.map(d => `  [ ] ${DOCS[d]}`), '', `Where to submit: ${WHERE[s.where]}  ·  Official site: ${s.url}`,
    '', 'Declaration: I declare that the information given above is true to the best of my knowledge.',
    '', 'Signature / Thumb impression: ____________________',
  ];
  return lines.join('\n');
}
