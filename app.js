(() => {
  'use strict';
  const LABELS = {
    look: '26509ba7-95df-40d4-819a-28f2474bc52c',
    done: '508a15c7-fd60-4a20-8133-16a338eb7409'
  };
  const subject = document.getElementById('subject');
  const hint = document.getElementById('hint');
  const status = document.getElementById('status');
  const buttons = [...document.querySelectorAll('button')];
  const single = buttons.length === 1;
  const button = buttons[0];
  const initialLabel = button.textContent;
  if (!window.Missive || window.self === window.top) return;
  const Missive = window.Missive;
  const observe = single && !!window.IntersectionObserver;
  let visible = !observe;
  let hiddenAt;
  let openTimer;
  let closeTimer;
  let subjectTimer;
  let selection;
  let action;

  function renderButtons() {
    const enabled = visible && !openTimer && !action && selection?.ready;
    buttons.forEach(item => { item.disabled = !enabled; });
  }
  function showStatus(message, error = false) {
    status.textContent = message;
    status.className = error ? 'error' : '';
  }
  function resetAction() {
    clearTimeout(closeTimer);
    action = undefined;
    subject.hidden = hint.hidden = false;
    showStatus('');
  }
  function confirmation() {
    const title = selection.title || 'this conversation';
    showStatus(button.id === 'look'
      ? `👀 Marked: ${title}. Agent picks it up within ~1 min`
      : `✅ Done: ${title}`);
  }

  async function selectionChanged(ids) {
    const id = Array.isArray(ids) && ids.length === 1 && ids[0];
    if (single && id && selection?.id === id) return;
    if (single && visible && selection && !openTimer) {
      button.textContent = button.id === 'look' ? '👀 Mark this one' : '✅ Mark this one';
    }
    resetAction();
    clearTimeout(subjectTimer);
    const current = selection = { id, ready: false };
    renderButtons();
    if (!id) {
      const multiple = Array.isArray(ids) && ids.length > 1;
      subject.textContent = multiple ? 'Multiple conversations selected' : 'No conversation selected';
      hint.textContent = 'Select just one conversation to continue.';
      return;
    }
    subject.textContent = 'Loading conversation…';
    hint.textContent = single ? 'Tip: next time, just click the icon.' : 'Loading…';
    if (single) {
      subjectTimer = setTimeout(() => {
        current.ready = true;
        subject.textContent = current.title || 'Selected conversation';
        renderButtons();
      }, 1000);
    }
    try {
      const conversations = await Missive.fetchConversations([id]);
      if (selection !== current) return;
      if (!Array.isArray(conversations) || conversations.length !== 1 || conversations[0]?.id !== id) {
        throw new Error('Could not load this conversation.');
      }
      current.title = conversations[0].subject || '(No subject)';
      subject.textContent = current.title;
      if (!single) hint.textContent = 'Adds a shared label to this conversation.';
      if (action?.sent) confirmation();
      current.ready = true;
    } catch (error) {
      if (selection !== current) return;
      subject.textContent = 'Conversation unavailable';
      if (single) current.ready = true;
      else {
        hint.textContent = 'Select the conversation again to retry.';
        showStatus(error.message || String(error), true);
      }
    }
    clearTimeout(subjectTimer);
    renderButtons();
  }

  async function mark(kind, automatic = false) {
    if (!visible || action || openTimer || !selection?.id || (!automatic && !selection.ready)) return;
    const pending = action = { sent: false };
    renderButtons();
    showStatus('');
    try {
      // Dispatch against Missive's current selection before awaiting anything.
      await Missive.addLabels([LABELS[kind]]);
      if (action !== pending) return;
      if (!single) {
        showStatus(kind === 'look'
          ? 'Marked 👀. Agent will pick it up within ~1 min'
          : 'Marked done ✅');
        action = undefined;
        renderButtons();
        return;
      }
      pending.sent = true;
      subject.hidden = hint.hidden = true;
      confirmation();
      closeTimer = setTimeout(async () => {
        if (action !== pending || !visible) return;
        try {
          await Missive.closeSelf();
        } catch {
          if (action !== pending) return;
          hint.hidden = false;
          hint.textContent = 'Close the sidebar manually.';
        }
      }, 1200);
    } catch (error) {
      if (action !== pending) return;
      action = undefined;
      showStatus(error.message || String(error), true);
      renderButtons();
    }
  }

  function intersectionChanged(entries) {
    for (const entry of entries) {
      const time = entry.time ?? performance.now();
      if (entry.intersectionRatio === 0) {
        if (!visible && hiddenAt !== undefined) continue;
        visible = false;
        hiddenAt = time;
        clearTimeout(openTimer);
        openTimer = undefined;
      } else if (!visible) {
        visible = true;
        // First visible observation may be a restored panel. Ignore short occlusions.
        if (hiddenAt !== undefined && time - hiddenAt >= 150) {
          resetAction();
          button.textContent = initialLabel;
          if (selection?.id) hint.textContent = 'Tip: next time, just click the icon.';
          openTimer = setTimeout(() => {
            openTimer = undefined;
            renderButtons();
            mark(button.id, true);
          }, 300);
        }
      }
    }
    renderButtons();
  }

  buttons.forEach(item => item.addEventListener('click', () => mark(item.id)));
  hint.textContent = 'Select a conversation to continue.';
  try {
    Missive.on('change:conversations', selectionChanged, { retroactive: true });
    if (observe) {
      new window.IntersectionObserver(intersectionChanged, {
        threshold: [0, Number.EPSILON]
      }).observe(document.body);
    }
  } catch (error) {
    visible = false;
    renderButtons();
    showStatus(error.message || String(error), true);
  }
})();
