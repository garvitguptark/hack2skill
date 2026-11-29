import { FIELDS, DOCS, WHERE, SCHEMES, understand, understandWithLLM, understandViaProxy, answer, infer, nextQuestion, match, plan, draftApplication } from './engine.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};
// Shared Gemini proxy (api/understand.js on Vercel). Same-origin when the site itself runs on Vercel;
// set VERCEL_URL after deploying so the GitHub Pages copy can use it too. Offline parser otherwise.
const VERCEL_URL = '';
const PROXY = location.hostname.endsWith('.vercel.app') ? '/api/understand' : VERCEL_URL ? VERCEL_URL + '/api/understand' : null;
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const LABEL = {
  state: 'State', age: 'Age', gender: 'Gender', occupation: 'Work', area: 'Lives in', annual_income: 'Family income', land_acres: 'Land (acres)',
  is_bpl: 'BPL card', category: 'Category', has_pucca_house: 'Pucca house', has_lpg: 'LPG connection', has_bank_account: 'Bank account',
  is_taxpayer: 'Pays income tax', is_pregnant: 'Pregnant', girl_child_under10: 'Daughter under 10',
};
const T = {
  en: { hello: 'Namaste. Tell me about yourself: your age, work, where you live, your family and income. Type or use the mic, in English or Hindi.',
        done: (n, v, k) => `That's everything I need. You qualify for ${n} schemes worth about ${v} in the first year, and you can claim them in ${k} visit${k === 1 ? '' : 's'}. Your plan is on the right. Open any scheme's draft for a pre-filled application.`,
        none: 'I could not confirm any scheme yet. Tell me a little more about your work, income and family.', skip: "No problem, I'll skip that.",
        ph: 'Describe yourself and your family', listening: 'Listening' },
  hi: { hello: 'नमस्ते। अपने बारे में बताइए: उम्र, काम, कहाँ रहते हैं, परिवार और कमाई। हिंदी या अंग्रेज़ी में लिखें या माइक दबाकर बोलें।',
        done: (n, v, k) => `मुझे सब जानकारी मिल गई। आप ${n} योजनाओं के पात्र हैं, जिनकी पहले साल की कुल कीमत लगभग ${v} है, और ${k} जगह जाकर सब मिल सकता है। आपकी योजना दाईं ओर है। किसी भी योजना का भरा हुआ आवेदन "Draft" में देखें।`,
        none: 'अभी कोई योजना पक्की नहीं हुई। अपने काम, कमाई और परिवार के बारे में थोड़ा और बताइए।', skip: 'कोई बात नहीं, इसे छोड़ देते हैं।',
        ph: 'अपने और अपने परिवार के बारे में बताइए', listening: 'सुन रहा हूँ' },
};
const EXAMPLES = [
  { title: 'Sunita, 34', sub: 'Widow, sells vegetables, village in Madhya Pradesh',
    text: 'I am Sunita, 34, a widow in a village in Madhya Pradesh. I sell vegetables on a thela and earn about 6000 a month. We cook on a chulha and live in a kutcha house. I have a daughter aged 7 and a BPL ration card.' },
  { title: 'रामलाल, 52', sub: 'Small farmer near Dewas, in Hindi',
    text: 'मैं रामलाल हूँ, 52 साल का किसान, मध्य प्रदेश में देवास के पास गाँव में रहता हूँ। मेरे पास 2 एकड़ ज़मीन है। कमाई 8000 महीना है।' },
  { title: 'Aman, 22', sub: 'Finished Class 12, looking for work in Indore',
    text: "I'm 22, finished class 12 last year and have no job. I live in Indore with my parents, family income 2 lakh a year." },
];

let S;
const lang = () => store.get('lang') || 'en';
function reset() {
  S = { profile: {}, inferred: {}, skipped: new Set(), asking: null, asked: 0, finished: false };
  $('log').innerHTML = ''; $('trace').innerHTML = ''; $('status').textContent = '';
  bot(T[lang()].hello);
  $('examples').hidden = false;
  render();
}

function bot(text, ask) {
  const d = el('div', 'msg bot', text);
  if (ask) d.append(el('span', 'ask', ask));
  $('log').append(d); $('log').scrollTop = 1e9;
  if (store.get('speak') === '1' && 'speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(ask || text); u.lang = lang() === 'hi' ? 'hi-IN' : 'en-IN';
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
}
function user(text) { $('log').append(el('div', 'msg user', text)); $('log').scrollTop = 1e9; }
function trace(tool, detail, cls = '') {
  const li = el('li', cls); li.append(el('code', null, tool), el('span', null, detail));
  $('trace').append(li);
}
const fmt = (k, v) => k === 'annual_income' ? inr(v) + ' / yr' : v === true ? 'Yes' : v === false ? 'No' : String(v).replace('_', ' ').replace(/^\w/, c => c.toUpperCase());
const pause = ms => new Promise(r => setTimeout(r, ms));

async function onMessage(text) {
  if (!text.trim()) return;
  user(text);
  $('examples').hidden = true;
  $('status').textContent = 'thinking';
  const t0 = performance.now();
  let facts;
  const key = store.get('gemini');
  if (S.asking) facts = answer(S.asking, text);
  else if (key || PROXY) {
    try { facts = key ? await understandWithLLM(text, key) : await understandViaProxy(text, PROXY); trace('llm.understand', `Gemini extracted ${Object.keys(facts).length} facts`); }
    catch (e) { facts = understand(text); trace('llm.fallback', `${e.message}, used the offline parser`); }
  } else facts = understand(text);

  const fresh = Object.entries(facts).filter(([k, v]) => S.profile[k] !== v);
  for (const [k, v] of fresh) S.profile[k] = v;
  trace('understand', fresh.length ? fresh.map(([k, v]) => `${LABEL[k] || k}: ${fmt(k, v)}`).join(', ') : 'No new facts');
  if (S.asking && S.profile[S.asking] === undefined) { S.skipped.add(S.asking); bot(T[lang()].skip); }
  S.asking = null;
  await pause(250);
  await think(t0);
}

async function think(t0) {
  const { profile, inferred } = infer(S.profile);
  for (const [k, why] of Object.entries(inferred)) if (!(k in S.inferred)) trace('infer', `${LABEL[k]}: ${fmt(k, profile[k])}, because ${why}`);
  S.inferred = inferred;
  const { eligible, possible } = match(profile);
  trace('match_schemes', `${SCHEMES.length} rules checked: ${eligible.length} eligible, ${possible.length} undecided`);
  render(profile);
  const q = S.asked < 8 ? nextQuestion(profile, S.skipped) : null;
  const ms = () => `${Math.round(performance.now() - t0)} ms`;
  if (q) {
    S.asking = q; S.asked++;
    const decides = possible.filter(s => JSON.stringify(s).includes(`"${q}"`)).map(s => s.name);
    trace('plan.next_question', `Ask about ${LABEL[q].toLowerCase()}. It decides ${decides.slice(0, 2).join(', ')}${decides.length > 2 ? ` and ${decides.length - 2} more` : ''}`, 'ask');
    $('status').textContent = ms();
    await pause(200);
    bot('', FIELDS[q].q[lang()]);
    return;
  }
  const p = plan(profile, eligible);
  trace('plan.visits', `${eligible.length} schemes grouped into ${p.steps.length} visits, ${p.visitsSaved} trips saved`);
  trace('plan.documents', `${Object.keys(p.docs).length} documents, deduplicated`);
  S.finished = true;
  render(profile, p);
  $('status').textContent = ms();
  bot(eligible.length ? T[lang()].done(eligible.length, inr(p.total), p.steps.length) : T[lang()].none);
}

// NumberFlow rolls the digits of the summary figures. It loads lazily from the CDN,
// so offline (or if the CDN fails) the figures fall back to plain text.
const numberFlow = import('https://cdn.jsdelivr.net/npm/number-flow@0.6.2/+esm').then(() => {
  for (const id of ['s-total', 's-count', 's-visits']) $(id).locales = 'en-IN';
  $('s-total').format = { style: 'currency', currency: 'INR', maximumFractionDigits: 0 };
  return true;
}).catch(() => false);
async function setNum(id, value) {
  const node = $(id);
  if (await numberFlow && typeof node.update === 'function') node.update(value);
  else node.textContent = id === 's-total' ? inr(value) : value;
}

function render(profile = S.profile, p) {
  const { eligible, possible } = match(profile);
  p ||= plan(profile, eligible);
  const started = Object.keys(S.profile).length > 0;
  setNum('s-total', p.total);
  setNum('s-count', eligible.length);
  setNum('s-visits', eligible.length ? p.steps.length : 0);

  // Profile
  const facts = Object.entries(profile).filter(([k]) => LABEL[k]);
  const dl = $('facts'); dl.innerHTML = '';
  $('facts-count').textContent = facts.length ? `${facts.length} facts` : '';
  if (!facts.length) dl.append(el('p', 'empty', 'Nothing yet'));
  for (const [k, v] of facts) {
    const dd = el('dd', null, fmt(k, v));
    if (k in S.inferred) { const m = el('em', null, 'inferred'); m.title = S.inferred[k]; dd.prepend(m); }
    dl.append(el('dt', null, LABEL[k]), dd);
  }

  // Schemes, ranked by value
  const ul = $('schemes'); ul.innerHTML = '';
  $('schemes-count').textContent = started ? `${eligible.length} eligible${S.finished || !possible.length ? '' : `, ${possible.length} undecided`}` : '';
  if (!started) ul.append(el('p', 'empty', 'Schemes appear here as the agent confirms them'));
  const max = Math.max(1, ...eligible.map(s => s.value));
  for (const s of eligible) {
    const li = el('li', 'scheme');
    const main = el('div');
    const name = el('div', 's-name', s.name); name.append(el('span', 's-hi', s.hi));
    main.append(name, el('div', 's-benefit', s.benefit), el('div', 's-where', WHERE[s.where]));
    const val = el('div', 's-value', inr(s.value)); const bar = el('i'); bar.style.setProperty('--w', `${Math.max(4, 100 * s.value / max)}%`); val.append(bar);
    const b = el('button', 's-draft', 'Draft'); b.onclick = () => openDraft(profile, s);
    li.append(main, val, b); ul.append(li);
  }
  if (started && !S.finished && possible.length) {
    ul.append(el('li', 'group', 'Still checking'));
    for (const s of possible) { const li = el('li', 'scheme maybe'); li.append(el('div', 's-name', s.name)); ul.append(li); }
  }

  // Visit plan as a route
  const route = $('route'); route.innerHTML = '';
  $('plan-count').textContent = S.finished && p.steps.length ? `${p.steps.length} visits instead of ${eligible.length}` : '';
  if (!S.finished || !p.steps.length) route.append(el('p', 'empty', 'Built when the interview is done'));
  else {
    p.steps.forEach((st, i) => {
      const li = el('li'); li.append(el('span', 'stop'));
      const head = el('div'); head.append(el('span', 'n', String(i + 1).padStart(2, '0')), el('span', 'where', WHERE[st.where]));
      li.append(head, el('p', null, st.schemes.map(s => s.name).join(', ')));
      if (st.note) li.append(el('p', 'note', 'Go here first. Every other benefit is paid into this account'));
      if (i === p.steps.length - 1 && p.auto.length) li.classList.add('has-auto');
      route.append(li);
    });
    if (p.auto.length) {
      const li = el('li', 'auto'); li.append(el('span', 'stop'));
      const head = el('div'); head.append(el('span', 'n', '··'), el('span', 'where', 'No visit needed'));
      li.append(head, el('p', null, `${p.auto.map(s => s.name).join(', ')}, paid automatically once the steps above are approved`));
      route.append(li);
    }
  }

  // Documents, deduplicated
  const docs = $('docs'); docs.innerHTML = '';
  const entries = Object.entries(p.docs).sort((a, b) => b[1].length - a[1].length);
  $('docs-count').textContent = S.finished && entries.length ? `${entries.length} documents` : '';
  if (!S.finished || !entries.length) docs.append(el('p', 'empty', 'One checklist across every scheme'));
  else for (const [d, names] of entries) {
    const label = el('label', 'doc'); const box = el('input'); box.type = 'checkbox';
    const small = el('small', null, names.length > 1 ? `${names.length} schemes` : '1 scheme');
    small.title = names.join(', ');
    label.append(box, el('span', null, DOCS[d]), small);
    docs.append(label);
  }
}

function openDraft(profile, s) {
  const text = draftApplication(profile, s);
  $('draft-title').textContent = s.name;
  $('draft-body').textContent = text;
  $('draft-wa').href = 'https://wa.me/?text=' + encodeURIComponent(text);
  $('draft-dl').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    a.download = `saarthi-${s.id}.txt`; a.click(); URL.revokeObjectURL(a.href);
  };
  $('draft').showModal();
}

// ---------- wiring ----------
$('composer').onsubmit = e => { e.preventDefault(); const v = $('input').value; $('input').value = ''; onMessage(v); };
$('reset').onclick = reset;
for (const ex of EXAMPLES) {
  const b = el('button', 'example'); b.type = 'button'; b.title = ex.text;
  b.append(el('b', null, ex.title), el('span', null, ex.sub));
  b.onclick = () => onMessage(ex.text); $('examples').append(b);
}
function setLang(l) {
  store.set('lang', l);
  $('lang-en').setAttribute('aria-pressed', l === 'en'); $('lang-hi').setAttribute('aria-pressed', l === 'hi');
  $('input').placeholder = T[l].ph; document.documentElement.lang = l;
  if (S && !Object.keys(S.profile).length) reset(); // greet again in the new language if nothing was said yet
}
$('lang-en').onclick = () => setLang('en'); $('lang-hi').onclick = () => setLang('hi');
const speakBtn = () => $('speak').setAttribute('aria-pressed', store.get('speak') === '1');
$('speak').onclick = () => { store.set('speak', store.get('speak') === '1' ? '0' : '1'); speakBtn(); };
const modelLabel = () => { $('model-label').textContent = store.get('gemini') ? 'Model: Gemini (your key)' : PROXY ? 'Model: Gemini' : 'Model: offline'; };
$('settings-btn').onclick = () => { $('key').value = store.get('gemini') || ''; $('settings').showModal(); };
$('settings').onclose = () => {
  const v = $('settings').returnValue;
  if (v === 'save') store.set('gemini', $('key').value.trim() || null);
  if (v === 'clear') store.set('gemini', null);
  modelLabel();
};
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SR) $('mic').hidden = true;
else $('mic').onclick = () => {
  const r = new SR(); r.lang = lang() === 'hi' ? 'hi-IN' : 'en-IN'; r.interimResults = false;
  $('mic').classList.add('live'); $('input').placeholder = T[lang()].listening;
  r.onresult = e => onMessage(e.results[0][0].transcript);
  r.onend = () => { $('mic').classList.remove('live'); $('input').placeholder = T[lang()].ph; };
  r.start();
};

setLang(lang()); speakBtn(); modelLabel(); reset();
