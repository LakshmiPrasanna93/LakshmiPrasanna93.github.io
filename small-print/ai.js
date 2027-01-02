// Decides whether the AI reading can run, wherever the page is hosted. It runs in Ollama when the page is served by
// local/server.js on the reader's own computer. Anywhere else the page uses its wording rules, and says why.
// The contract is never sent to a website. Running the model inside the browser was tried and left out:
// see evaluation/browser-model/results.md.
(function () {
const HOME = /^(127\.0\.0\.1|localhost)$/;

// { where: 'laptop' | 'none', message, setup }. setup is true when installing the laptop version would help.
async function find() {
  if (HOME.test(location.hostname)) {
    try {
      const s = await (await fetch('status')).json();
      if (s.app === 'small-print') return { where: s.ready ? 'laptop' : 'none', message: s.message };
    } catch { /* served by something else */ }
  }
  return { where: 'none', message: 'The AI runs on your own computer, so your contract is never sent to a website.', setup: true };
}

// Sends 'start', 'part' and 'done'. Throws with a message for the reader, and returns quietly when stopped.
async function read({ text, role, send, signal }) {
  try {
    const r = await fetch('check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, role }), signal });
    if (!r.ok) throw new Error((await r.json()).message);
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let rest = '', ended = false; ;) {
      const { value, done } = await reader.read();
      if (done) { if (!ended) throw new Error('The connection was lost. Check that the Small Print window is still open.'); return; }
      const lines = (rest + value).split('\n'); rest = lines.pop();
      for (const e of lines.map((l) => JSON.parse(l))) {
        if (e.type === 'error') throw new Error(e.message);
        if (e.type === 'done') ended = true;
        if (!signal.aborted) send(e);
      }
    }
  } catch (e) {
    if (signal.aborted) return;
    throw e instanceof TypeError ? new Error("Small Print isn't answering. Check that its window is still open.") : e;
  }
}
window.AI = { find, read };
})();
