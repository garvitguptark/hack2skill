# Saarthi: an AI agent that gets Indian families the benefits they're owed

**Build2036 · Frontier 06: The Rise of New India** (civic governance, built first for Indore & Madhya Pradesh)

**Live demo:** https://hack2skill-lake.vercel.app (with Gemini) · offline copy: https://garvitguptark.github.io/hack2skill/

Crores of eligible Indian families never claim the central welfare schemes meant for them. The schemes exist, but the path is opaque: 18+ schemes, each with its own rules, documents and office. Existing portals make the citizen fill a long form and then hand them a list.

Saarthi is an **agent**, not a form. You describe your life in one message, in English, Hindi or Hinglish, typed or spoken. Saarthi then:

1. **Understands** the message into a structured profile (offline parser, or Gemini when a key is added).
   Indore/MP cities and Hindi place names are recognised, so an MP resident is matched to state schemes too.
2. **Infers** facts that follow from others (for example, income under ₹3 lakh means not a taxpayer).
3. **Matches** the profile against 22 scheme rule-sets (18 central plus 4 Madhya Pradesh: Ladli Behna, CM Kisan Kalyan, Seekho Kamao, Sambal 2.0), classifying each as eligible, not eligible or undecided.
4. **Plans its next question**: it asks only the single question that settles the most undecided rupee value. That averages about 5 follow-up questions, against 15 fields in a form.
5. **Builds a minimum-visit action plan**: it groups schemes by office and puts the Jan Dhan bank account first, because every other payout needs it.
6. **Deduplicates documents** across all schemes into one checklist.
7. **Drafts the applications**: a pre-filled draft per scheme, downloadable or shareable on WhatsApp.

Every tool call shows in a live **agent trace**, so the reasoning is auditable.

## Benchmark (`node test.mjs`)

There are 24 hand-written citizen personas (English, Hindi, Hinglish; 6 from Indore/MP; farmers, vendors, artisans, students, elderly, pregnant women, urban salaried). A simulated citizen answers the agent's questions from a ground-truth profile. The agent's final decision is compared with an oracle that knows every field.

| Metric | Result |
|---|---|
| Fact extraction accuracy from the first message | 98.5% (132 facts) |
| Eligibility precision / recall vs. full-information oracle | 100% / 100% |
| Personas with the exact correct scheme set | 24 / 24 |
| Avg follow-up questions | 5.13 (a full form asks 15) |
| Agent compute time | under 1 ms per conversation, fully on-device |

These personas are a development set written alongside the rules. Field testing with real users is the next step.

## Run locally

```bash
python3 -m http.server 8000   # then open http://localhost:8000
node test.mjs                 # benchmark + self-checks
```

No build step, no dependencies, no server. It's a static site that works on low-end phones and slow networks. Optional: click **AI: offline** and paste a Gemini API key so an LLM reads free-form messages in any Indian language. The key stays in your browser.

## Shared Gemini (optional, Vercel)

`api/understand.js` is a Vercel function that reads a citizen's first message with Gemini using a key kept in the `GEMINI_API_KEY` environment variable, so visitors never see it. It accepts only known profile fields, caps input at 2,000 characters and rate-limits each IP. When the site runs on Vercel the app uses it automatically; any failure falls back to the offline parser.

## Files

| File | What it is |
|---|---|
| `engine.js` | Agent core: scheme rules, NLU, inference, question planner, visit planner, drafts. Runs in browser and Node. |
| `app.js` | Chat UI, agent trace, voice in (Web Speech API), voice out, drafts. |
| `index.html` | Layout and styles. |
| `api/understand.js` | Vercel function: Gemini with a server-side key. |
| `test.mjs` | Benchmark and regression checks. |
| `Saarthi_Build2036.pdf` | Submission deck. |

## Disclaimer

Eligibility rules are simplified from official central-scheme guidelines (pmkisan.gov.in, pmjay.gov.in, pmuy.gov.in, pmayg.nic.in, and others). Saarthi helps citizens prepare; the issuing department decides final eligibility.
