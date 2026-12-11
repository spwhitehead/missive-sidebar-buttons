const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');

const code = fs.readFileSync('app.js', 'utf8');
const labels = {
  look: '26509ba7-95df-40d4-819a-28f2474bc52c',
  done: '508a15c7-fd60-4a20-8133-16a338eb7409'
};

function panel(page, mode) {
  const html = fs.readFileSync(page + '.html', 'utf8');
  assert.match(html, /<script src="app.js"><\/script>/);
  const buttons = [...html.matchAll(/<button id="(\w+)"[^>]*disabled>/g)].map(([, id]) => ({
    id, disabled: true,
    addEventListener(event, fn) { this[event] = fn; }
  }));
  const nodes = { subject: {}, status: {}, hint: { textContent: html.match(/id="hint">([^<]+)/)[1] } };
  const state = { buttons, ...nodes, writes: [], closes: 0 };
  const api = state.api = {
    on(name, callback, options) {
      assert.equal(name, 'change:conversations');
      assert.equal(options.retroactive, true);
      state.select = callback;
      state.loaded = callback(['first']);
    },
    fetchConversations: async ([id]) => [{ id, subject: 'Subject ' + id }],
    addLabels(ids) { state.writes.push([...ids]); },
    closeSelf() { state.closes++; }
  };
  const window = { Missive: mode === 'absent' ? undefined : api, self: {} };
  window.top = mode === 'outside' ? window.self : {};
  vm.runInNewContext(code, {
    window,
    document: { getElementById: id => nodes[id], querySelectorAll: () => buttons },
    setTimeout(fn, ms) { assert.equal(ms, 1500); state.timer = fn; return fn; },
    clearTimeout(fn) { if (state.timer === fn) state.timer = undefined; }
  });
  return state;
}

for (const page of Object.keys(labels)) {
  test(page + ' requires a fresh click even on initial load and reload', async () => {
    const p = panel(page);
    const [button] = p.buttons;
    await p.loaded;
    assert.deepEqual(p.writes, []);
    assert.equal(button.disabled, false);
    await button.click();
    assert.deepEqual(p.writes, [[labels[page]]]);
    assert.match(p.status.textContent, /Subject first/);
    assert.ok(p.timer);
    await p.select(['second']);
    assert.equal(p.timer, undefined);
    assert.equal(p.subject.textContent, 'Subject second');
    assert.equal(p.subject.hidden, false);
    assert.equal(p.writes.length, 1);
    await Promise.all([button.click(), button.click()]);
    assert.deepEqual(p.writes, [[labels[page]], [labels[page]]]);
    p.timer();
    assert.equal(p.closes, 1);
    const reopened = panel(page);
    await reopened.loaded;
    assert.deepEqual(reopened.writes, []);
    for (const ids of [[], ['a', 'b']]) {
      await reopened.select(ids);
      assert.equal(reopened.buttons[0].disabled, true);
      await reopened.buttons[0].click();
      assert.deepEqual(reopened.writes, []);
    }
  });
  test(page + ' handles missing API and standalone visits', () => {
    for (const mode of ['absent', 'outside']) {
      const p = panel(page, mode);
      assert.equal(p.hint.textContent, 'Open this inside Missive');
      assert.equal(p.buttons[0].disabled, true);
      assert.equal(p.select, undefined);
    }
  });
}

test('stale reads and writes cannot replace or close a new selection', async () => {
  const p = panel('look');
  await p.loaded;
  const read = p.select(['old']);
  await p.buttons[0].click();
  await Promise.all([read, p.select(['new'])]);
  assert.equal(p.writes.length, 0);
  assert.equal(p.subject.textContent, 'Subject new');
  const write = p.buttons[0].click();
  await Promise.all([write, p.select(['next'])]);
  assert.equal(p.status.textContent, '');
  assert.equal(p.timer, undefined);
  assert.equal(p.subject.textContent, 'Subject next');
});

test('original panel retains both actions and stays open', async () => {
  const p = panel('index');
  await p.loaded;
  for (const button of p.buttons) await button.click();
  assert.deepEqual(p.writes, [[labels.look], [labels.done]]);
  assert.equal(p.timer, undefined);
});
