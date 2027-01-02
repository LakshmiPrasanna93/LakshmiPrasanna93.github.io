// The AI reading, shared by every place Small Print runs: how a contract is split, what the model is asked,
// and what is kept of its answers. local/server.js asks the model, and ai.js connects the page to it.
(function () {
const { sentences } = typeof module !== 'undefined' ? require('./engine.js') : window.Print;
const MODEL = 'Qwen3 4B';

// The question for a tenant, member or customer is word for word the one that was tested in evaluation/pointing.
const TESTED = 'They are the customer, tenant or member, not the company or landlord.';
const PROMPT = `You help a person decide which lines of a contract to read closely before they sign it. ${TESTED}
Point to a line if it can cost the signer money, take away their options, or leaves something important open, so that the text alone does not settle what applies to them.
Do not point to a line that protects the signer, or that is an ordinary rule or practical information.

You get one line. Answer in JSON.
note: a few words on what the line does to the signer.
point: "yes" or "no".`;
const ROLES = {
  customer: { label: 'Tenant, member or customer', says: TESTED },
  freelancer: { label: 'Freelancer or supplier', says: 'They are the freelancer or supplier doing the work, not the client.' },
  employee: { label: 'Employee', says: 'They are the employee, not the employer.' },
  owner: { label: 'Landlord or owner', says: 'They are the landlord or owner letting the property, not the tenant.' },
};
const question = (role) => PROMPT.replace(TESTED, ROLES[role].says);
const SCHEMA = { type: 'object', properties: { note: { type: 'string' }, point: { type: 'string', enum: ['yes', 'no'] } }, required: ['note', 'point'] };
const MAX_ANSWER = 300;
// Some ways of running the model put an empty <think></think> before the answer, even with thinking turned off.
const parse = (raw) => { try { const a = JSON.parse(raw.replace(/^\s*<think>\s*<\/think>\s*/, '')); return ['yes', 'no'].includes(a.point) ? a.point === 'yes' : null; } catch { return null; } };

// Splits a contract into short parts, close to the one to three sentence lines the model was tested on.
// Every part is a range of the original text, so the page always shows the contract's own words.
const MAX = 400;

function parts(text) {
  const out = [];
  for (const s of sentences(text)) {
    const last = out[out.length - 1];
    if (last) {
      const gap = text.slice(last.end, s.start), before = text.slice(last.start, last.end);
      const sameLine = !gap.includes('\n');
      // A line copied from a PDF often breaks in the middle of a sentence.
      const wrapped = /^[^\S\n]*\r?\n[^\S\n]*$/.test(gap) && !/[.;:!?]["”’)]*\s*$/.test(before) && /^[a-z(]/.test(s.text);
      const startsNewClause = sameLine && /^\(?(?:\d+(?:\.\d+)*|[a-z])[.)]\s/i.test(s.text);
      if (wrapped || (sameLine && !startsNewClause && last.count < 3 && s.end - last.start <= MAX)) {
        last.end = s.end;
        if (!wrapped) last.count++;
        continue;
      }
    }
    out.push({ start: s.start, end: s.end, count: 1 });
  }
  return out.map(({ start, end }) => ({ start, end, ...(isHeading(text.slice(start, end)) ? { heading: true } : {}) }));
}

// Titles and section names aren't worth asking about. A short line can also be a real term ("No refunds"),
// so anything that could say something about money, time, permission or limits is read like the rest.
const SAYS_NO = /\b(?:no|non|not|never|nil|without|only|must|required|compulsory|mandatory|forfeit\w*|waived?)\b|[₹$€£%\d]/i;
const SAYS_MORE = /\b(?:may|will|shall|can|cannot|is|are|was|be|has|have|does|do|pay\w*|paid|fees?|charg\w*|refund\w*|deposits?|rent|costs?|prices?|due|penalt\w*|cancel\w*|renew\w*|notice|expir\w*|requir\w*|subject|lose|loss|lost|interest|max\w*|min\w*|limit\w*|within|up to|per|each|every|extra|late|early|automatic\w*|free|before|after|until|unless|if|when|hours?|days?|weeks?|months?|years?|own risk|final|strictly|prohibited|banned|allowed)\b/i;
function isHeading(line) {
  const t = line.trim();
  if (/_{4,}/.test(t) && !/[.;]/.test(t)) return true; // a signature line
  if (/\n/.test(t) || /[.;:!?]$/.test(t)) return false;
  const words = t.split(/\s+/).length;
  if (t === t.toUpperCase() && words <= 8 && !SAYS_NO.test(t.replace(/^(?:part|section|schedule|annex)\s+\w+/i, ''))) return true;
  return words <= 8 && !/^(?:[-•*(]|\d|\w[.)])/.test(t) && !SAYS_NO.test(t) && !SAYS_MORE.test(t);
}

// Reads a contract part by part. ask(system, user) returns the model's raw answer.
// Only yes, no or unread is passed on. The model's own words are dropped here.
async function readAll({ text, role, ask, send, signal }) {
  const list = parts(text);
  send({ type: 'start', parts: list });
  let failures = 0;
  for (const [i, p] of list.entries()) {
    if (signal.aborted) return;
    if (p.heading) { send({ type: 'part', i, point: false, seconds: 0 }); continue; }
    const started = Date.now(), line = text.slice(p.start, p.end).replace(/\s*\n\s*/g, ' ');
    let point = null;
    try { point = parse(await ask(question(role), `Line:\n${line}`)); failures = 0; } catch (e) {
      if (signal.aborted) return;
      if (++failures === 3) throw new Error('The model stopped answering.');
    }
    if (signal.aborted) return;
    send({ type: 'part', i, point, seconds: (Date.now() - started) / 1000 });
  }
  send({ type: 'done' });
}

const api = { MODEL, ROLES, question, SCHEMA, MAX_ANSWER, parse, parts, isHeading, readAll };
if (typeof module !== 'undefined') module.exports = api; else window.Reader = api;
})();
