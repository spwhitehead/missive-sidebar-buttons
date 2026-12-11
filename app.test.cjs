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
  const buttons = [...html.matchAll(/<button id="(\w+)"[^>]*disabled>([^<]+)/g)].map(([, id, textContent]) => ({
    id, textContent, disabled: true,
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
  let now = 0;
  const timers = new Set();
  const body = {};
  window.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; }
    observe(target) {
      assert.equal(target, body);
      state.show = ratio => this.callback([{ intersectionRatio: ratio, time: now }]);
    }
  };
  state.advance = async ms => {
    const end = now + ms;
    await new Promise(resolve => setImmediate(resolve));
    while (true) {
      const next = [...timers].sort((a, b) => a.at - b.at)[0];
      if (!next || next.at > end) break;
      now = next.at;
      timers.delete(next);
      next.fn();
      await new Promise(resolve => setImmediate(resolve));
    }
    now = end;
  };
  state.open = async () => {
    state.show(0);
    await state.advance(200);
    state.show(1);
  };
  state.timers = timers;
  vm.runInNewContext(code, {
    window,
    document: { body, getElementById: id => nodes[id], querySelectorAll: () => buttons },
    setTimeout(fn, ms) {
      const timer = { fn, at: now + ms };
      timers.add(timer);
      return timer;
    },
    clearTimeout(timer) { timers.delete(timer); }
  });
  return state;
}

for (const page of Object.keys(labels)) {
  test(page + ' opens once, confirms and closes after 1200 ms', async () => {
    const p = panel(page);
    await p.open();
    p.show(0.5);
    await p.advance(299);
    assert.deepEqual(p.writes, []);
    await p.advance(1);
    assert.deepEqual(p.writes, [[labels[page]]]);
    assert.equal(p.status.textContent, page === 'look'
      ? '👀 Marked: Subject first. Agent picks it up within ~1 min'
      : '✅ Done: Subject first');
    await p.advance(1199);
    assert.equal(p.closes, 0);
    await p.advance(1);
    assert.equal(p.closes, 1);
  });
  test(page + ' first visible load needs a click and blocks duplicates', async () => {
    const p = panel(page);
    p.show(1);
    await p.advance(2000);
    const [button] = p.buttons;
    assert.equal(button.textContent, page === 'look' ? '👀 Mark this conversation' : '✅ Mark done');
    assert.equal(p.hint.textContent, 'Tip: next time, just click the icon.');
    assert.equal(button.disabled, false);
    assert.deepEqual(p.writes, []);
    await Promise.all([button.click(), button.click()]);
    await button.click();
    assert.deepEqual(p.writes, [[labels[page]]]);
  });
  test(page + ' visible switch cancels close and requires a click', async () => {
    const p = panel(page);
    await p.open();
    await p.advance(350);
    await p.select(['second']);
    await p.advance(2000);
    assert.equal(p.closes, 0);
    assert.equal(p.subject.textContent, 'Subject second');
    assert.equal(p.subject.hidden, false);
    assert.match(p.buttons[0].textContent, /Mark this one/);
    assert.equal(p.writes.length, 1);
    await p.buttons[0].click();
    assert.deepEqual(p.writes, [[labels[page]], [labels[page]]]);
  });
  test(page + ' ignores flicker but writes again on real reopen', async () => {
    const p = panel(page);
    await p.open();
    await p.advance(300);
    p.show(0);
    await p.advance(149);
    p.show(1);
    await p.advance(400);
    assert.equal(p.writes.length, 1);
    await p.open();
    await p.advance(300);
    assert.deepEqual(p.writes, [[labels[page]], [labels[page]]]);
  });
  test(page + ' keeps empty and multiple selections open', async () => {
    for (const ids of [[], ['a', 'b']]) {
      const p = panel(page);
      await p.open();
      await p.select(ids);
      await p.advance(2000);
      assert.equal(p.buttons[0].disabled, true);
      assert.match(p.hint.textContent, /Select just one/);
      await p.buttons[0].click();
      assert.deepEqual(p.writes, []);
      assert.equal(p.closes, 0);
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
  p.show(1);
  const read = p.select(['old']);
  await p.buttons[0].click();
  await Promise.all([read, p.select(['new'])]);
  assert.equal(p.writes.length, 0);
  assert.equal(p.subject.textContent, 'Subject new');
  const write = p.buttons[0].click();
  await Promise.all([write, p.select(['next'])]);
  assert.equal(p.status.textContent, '');
  assert.equal(p.timers.size, 0);
  assert.equal(p.subject.textContent, 'Subject next');
});

test('original panel retains both actions and stays open', async () => {
  const p = panel('index');
  await p.loaded;
  for (const button of p.buttons) await button.click();
  assert.deepEqual(p.writes, [[labels.look], [labels.done]]);
  assert.equal(p.timers.size, 0);
});

for (const offset of [-5, 275]) {
  test('uses selection arriving ' + offset + ' ms relative to open', async () => {
    const p = panel('look');
    let subjectAtDispatch;
    const addLabels = p.api.addLabels;
    p.api.addLabels = ids => {
      subjectAtDispatch = p.subject.textContent;
      addLabels(ids);
    };
    p.show(0);
    await p.advance(200);
    if (offset > 0) p.show(1);
    await p.advance(Math.max(0, offset));
    await p.select(['queued']);
    if (offset < 0) {
      await p.advance(-offset);
      p.show(1);
    }
    await p.advance(300);
    assert.deepEqual(p.writes, [[labels.look]]);
    assert.equal(subjectAtDispatch, 'Subject queued');
    assert.match(p.status.textContent, /Subject queued/);
  });
}

test('closing during the collection window cancels the write', async () => {
  const p = panel('done');
  await p.open();
  await p.advance(250);
  p.show(0);
  await p.advance(2000);
  assert.deepEqual(p.writes, []);
  assert.equal(p.closes, 0);
});

test('a slow subject cannot delay dispatch and updates the confirmation when available', async () => {
  const p = panel('done');
  await p.open();
  let resolve;
  p.api.fetchConversations = () => new Promise(done => { resolve = done; });
  const read = p.select(['slow']);
  await p.advance(1050);
  assert.deepEqual(p.writes, [[labels.done]]);
  resolve([{ id: 'slow', subject: 'Late subject' }]);
  await read;
  assert.equal(p.status.textContent, '✅ Done: Late subject');
  await p.advance(450);
  assert.equal(p.closes, 1);
});

test('first visible button is usable after one second even if the subject stalls', async () => {
  const p = panel('look');
  await p.loaded;
  p.api.fetchConversations = () => new Promise(() => {});
  p.select(['slow']);
  p.show(1);
  await p.advance(1000);
  assert.equal(p.buttons[0].disabled, false);
  assert.deepEqual(p.writes, []);
  await p.buttons[0].click();
  assert.deepEqual(p.writes, [[labels.look]]);
});

test('a selection change after the open window never starts another automatic write', async () => {
  const p = panel('done');
  await p.open();
  await p.select([]);
  await p.advance(301);
  await p.select(['later']);
  await p.advance(1500);
  assert.deepEqual(p.writes, []);
  await p.buttons[0].click();
  assert.deepEqual(p.writes, [[labels.done]]);
});
