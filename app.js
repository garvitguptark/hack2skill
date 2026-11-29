import { FIELDS, DOCS, WHERE, SCHEMES, understand, understandWithLLM, answer, infer, nextQuestion, match, plan, draftApplication } from './engine.js';

const $ = id => document.getElementById(id);
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const LABEL = {
  age: 'Age', gender: 'Gender', occupation: 'Work', area: 'Lives in', annual_income: 'Income / yr', land_acres: 'Land (acres)', is_bpl: 'BPL card',
  category: 'Category', has_pucca_house: 'Pucca house', has_lpg: 'LPG', has_bank_account: 'Bank account', is_taxpayer: 'Taxpayer',
  is_pregnant: 'Pregnant', girl_child_under10: 'Daughter < 10', state: 'State',
};
const T = {
  en: { hello: "Namaste! I'm Saarthi. Tell me a little about yourself: age, work, where you live, family, income. Type or tap the mic, in English or Hindi.",
        done: (n, v, k) => `Done. You qualify for ${n} schemes worth about ${v} a year, claimable in ${k} visit${k === 1 ? '' : 's'}. See your plan on the right; tap "Draft" on any scheme for a pre-filled application.`,
        none: 'I could not confirm any scheme yet. Tell me a bit more about your work, income and family.', skip: "No problem, I'll skip that.",
        ph: 'Tell me about yourself and your family…', listening: 'Listening…' },
  hi: { hello: 'नमस्ते! मैं सारथी हूँ। अपने बारे में बताइए: उम्र, काम, कहाँ रहते हैं, परिवार, कमाई। हिंदी या अंग्रेज़ी में लिखें या माइक दबाकर बोलें।',
        done: (n, v, k) => `हो गया। आप ${n} योजनाओं के पात्र हैं, जिनकी कुल कीमत लगभग ${v} सालाना है, और ${k} जगह जाकर सब मिल सकता है। दाईं ओर अपनी योजना देखें; किसी भी योजना पर "Draft" दबाकर भरा हुआ आवेदन पाएं।`,
        none: 'अभी कोई योजना पक्की नहीं हुई। अपने काम, कमाई और परिवार के बारे में थोड़ा और बताइए।', skip: 'कोई बात नहीं, इसे छोड़ देते हैं।',
        ph: 'अपने और अपने परिवार के बारे में बताइए…', listening: 'सुन रहा हूँ…' },
};
const EXAMPLES = [
  'I am Sunita, 34, a widow in a village in Madhya Pradesh. I sell vegetables on a thela and earn about 6000 a month. We cook on a chulha and live in a kutcha house. I have a daughter aged 7 and a BPL ration card.',
  'मैं रामलाल हूँ, 52 साल का किसान, मध्य प्रदेश में देवास के पास गाँव में रहता हूँ। मेरे पास 2 एकड़ ज़मीन है। कमाई 8000 महीना है।',
  "I'm 22, finished class 12 last year and have no job. I live in Indore with my parents, family income 2 lakh a year.",
];

let S;
function reset() {
  S = { profile: {}, inferred: {}, skipped: new Set(), asking: null, asked: 0, finished: false };
  $('log').innerHTML = ''; $('trace').innerHTML = '';
  bot(T[lang()].hello);
  render();
  $('examples').hidden = false;
}
const lang = () => store.get('lang') || 'en';

function bot(text, ask) {
  const d = document.createElement('div');
  d.className = 'msg bot';
  d.textContent = text;
  if (ask) { const a = document.createElement('span'); a.className = 'ask'; a.textContent = ask; d.append(a); }
  $('log').append(d); $('log').scrollTop = 1e9;
  if (store.get('speak') === '1' && 'speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(ask || text); u.lang = lang() === 'hi' ? 'hi-IN' : 'en-IN';
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  }
}
function user(text) {
  const d = document.createElement('div'); d.className = 'msg user'; d.textContent = text; $('log').append(d); $('log').scrollTop = 1e9;
}
function trace(tool, detail, cls = '') {
  const li = document.createElement('li'); li.className = cls;
  li.innerHTML = `<code></code><span></span>`;
  li.firstChild.textContent = tool; li.lastChild.textContent = detail;
  $('trace').append(li); $('trace').scrollTop = 1e9;
}
const fmt = (k, v) => k === 'annual_income' ? inr(v) : v === true ? 'yes' : v === false ? 'no' : String(v).replace('_', ' ');
const pause = ms => new Promise(r => setTimeout(r, ms));

async function onMessage(text) {
  if (!text.trim()) return;
  user(text);
  $('examples').hidden = true;
  $('status').textContent = 'thinking…';
  const t0 = performance.now();
  let facts;
  const key = store.get('gemini');
  if (S.asking) facts = answer(S.asking, text);
  else if (key) {
    try { facts = await understandWithLLM(text, key); trace('llm.understand', 'Gemini extracted ' + Object.keys(facts).length + ' facts'); }
    catch (e) { facts = understand(text); trace('llm.fallback', e.message + ', used offline parser'); }
  } else facts = understand(text);

  const fresh = Object.entries(facts).filter(([k, v]) => S.profile[k] !== v);
  for (const [k, v] of fresh) S.profile[k] = v;
  trace('understand', fresh.length ? fresh.map(([k, v]) => `${LABEL[k] || k}=${fmt(k, v)}`).join(', ') : 'no new facts');
  if (S.asking && S.profile[S.asking] === undefined) { S.skipped.add(S.asking); bot(T[lang()].skip); }
  S.asking = null;
  await pause(250);
  await think(t0);
}

async function think(t0) {
  const { profile, inferred } = infer(S.profile);
  for (const [k, why] of Object.entries(inferred)) if (!(k in S.inferred)) trace('infer', `${LABEL[k]}=${fmt(k, profile[k])} (${why})`);
  S.inferred = inferred;
  const { eligible, possible } = match(profile);
  trace('match_schemes', `${SCHEMES.length} rules → ${eligible.length} eligible, ${possible.length} undecided`);
  render(profile);
  const q = S.asked < 8 ? nextQuestion(profile, S.skipped) : null;
  if (q) {
    S.asking = q; S.asked++;
    const unlocks = possible.filter(s => JSON.stringify(s).includes(`"${q}"`)).map(s => s.name);
    trace('plan.next_question', `ask ${LABEL[q]}: decides ${unlocks.slice(0, 3).join(', ')}${unlocks.length > 3 ? ` +${unlocks.length - 3}` : ''}`, 'ask');
    $('status').textContent = `${Math.round(performance.now() - t0)} ms`;
    await pause(200);
    bot('', FIELDS[q].q[lang()]);
    return;
  }
  const p = plan(profile, eligible);
  trace('plan.visits', `${eligible.length} schemes → ${p.steps.length} visits (${p.visitsSaved} trips saved)`);
  trace('plan.documents', `${Object.keys(p.docs).length} unique documents`);
  S.finished = true;
  render(profile, p);
  $('status').textContent = `${Math.round(performance.now() - t0)} ms`;
  bot(eligible.length ? T[lang()].done(eligible.length, inr(p.total), p.steps.length) : T[lang()].none);
}

function render(profile = S.profile, p) {
  const { eligible, possible } = match(profile);
  p ||= plan(profile, eligible);
  $('s-total').textContent = inr(p.total);
  $('s-count').textContent = eligible.length;
  $('s-visits').textContent = p.steps.length;

  const facts = Object.entries(profile).filter(([k]) => LABEL[k]);
  $('facts').innerHTML = facts.length ? '' : '<span class="empty">Nothing yet.</span>';
  for (const [k, v] of facts) {
    const s = document.createElement('span'); s.className = 'fact' + (k in S.inferred ? ' inf' : '');
    s.innerHTML = '<i></i> <b></b>'; s.firstChild.textContent = LABEL[k]; s.lastChild.textContent = fmt(k, v);
    if (k in S.inferred) s.title = 'Inferred: ' + S.inferred[k];
    $('facts').append(s);
  }

  $('cards').innerHTML = eligible.length || possible.length ? '' : '<span class="empty">Schemes appear here as the agent confirms them.</span>';
  // Before the first message every scheme is "undecided"; showing all of them is noise.
  const shown = facts.length ? [...eligible, ...(S.finished ? [] : possible)] : [];
  if (!shown.length) $('cards').innerHTML = '<span class="empty">Schemes appear here as the agent confirms them.</span>';
  for (const s of shown) {
    const ok = eligible.includes(s);
    const c = document.createElement('article'); c.className = 'card' + (ok ? '' : ' maybe');
    c.innerHTML = `<span class="badge">${ok ? 'Eligible' : 'Checking'}</span><span class="t"></span><span class="hi"></span><span class="b"></span><div class="row"><span>${WHERE[s.where]}</span>${ok ? '<button>Draft</button>' : ''}</div>`;
    c.querySelector('.t').textContent = s.name; c.querySelector('.hi').textContent = s.hi; c.querySelector('.b').textContent = s.benefit;
    if (ok) c.querySelector('button').onclick = () => openDraft(profile, s);
    $('cards').append(c);
  }

  const steps = $('steps'); steps.innerHTML = '';
  if (!S.finished || !p.steps.length) steps.innerHTML = '<span class="empty">Built once the interview is done.</span>';
  else for (const st of p.steps) {
    const li = document.createElement('li');
    li.innerHTML = '<b></b>: <span></span>';
    li.firstChild.textContent = WHERE[st.where];
    li.lastChild.textContent = st.schemes.map(s => s.name).join(', ');
    if (st.note) { const n = document.createElement('span'); n.className = 'note'; n.textContent = st.note; li.append(n); }
    steps.append(li);
  }
  if (S.finished && p.auto.length) {
    const li = document.createElement('li'); li.innerHTML = '<b>No visit needed</b>: <span></span>';
    li.lastChild.textContent = p.auto.map(s => s.name).join(', ') + ' (paid automatically once the above is approved)';
    steps.append(li);
  }
  const docs = $('docs'); docs.innerHTML = '';
  const entries = Object.entries(p.docs).sort((a, b) => b[1].length - a[1].length);
  if (!S.finished || !entries.length) docs.innerHTML = '<li class="empty">Deduplicated across all schemes.</li>';
  else for (const [d, names] of entries) {
    const li = document.createElement('li'); li.innerHTML = '<span></span><small></small>';
    li.firstChild.textContent = '☐ ' + DOCS[d]; li.lastChild.textContent = names.length > 2 ? `for ${names.length} schemes` : names.join(', ');
    docs.append(li);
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
  const b = document.createElement('button'); b.className = 'chip'; b.textContent = ex.length > 64 ? ex.slice(0, 62) + '…' : ex; b.title = ex;
  b.onclick = () => onMessage(ex); $('examples').append(b);
}
function setLang(l) {
  store.set('lang', l);
  $('lang-en').setAttribute('aria-pressed', l === 'en'); $('lang-hi').setAttribute('aria-pressed', l === 'hi');
  $('input').placeholder = T[l].ph; document.documentElement.lang = l;
  if (S && !Object.keys(S.profile).length) reset(); // re-greet in the new language if nothing was said yet
}
$('lang-en').onclick = () => setLang('en'); $('lang-hi').onclick = () => setLang('hi');
const speakBtn = () => { const on = store.get('speak') === '1'; $('speak').textContent = on ? 'Voice on' : 'Voice off'; $('speak').setAttribute('aria-pressed', on); };
$('speak').onclick = () => { store.set('speak', store.get('speak') === '1' ? '0' : '1'); speakBtn(); };
const aiBtn = () => { $('settings-btn').textContent = store.get('gemini') ? 'AI: Gemini' : 'AI: offline'; };
$('settings-btn').onclick = () => { $('key').value = store.get('gemini') || ''; $('settings').showModal(); };
$('settings').onclose = () => {
  const v = $('settings').returnValue;
  if (v === 'save') store.set('gemini', $('key').value.trim() || null);
  if (v === 'clear') store.set('gemini', null);
  aiBtn();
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

setLang(lang()); speakBtn(); aiBtn(); reset();
