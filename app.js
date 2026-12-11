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
  let closeTimer;
  let generation = 0;
  let ready = false;
  let busy = false;
  function renderButtons() {
    buttons.forEach(button => { button.disabled = !ready || busy; });
  }
  function showStatus(message, error = false) {
    status.textContent = message;
    status.className = error ? 'error' : '';
  }
  function showError(error) {
    showStatus(error && error.message ? error.message : String(error), true);
  }
  if (!window.Missive || window.self === window.top) return;
  const Missive = window.Missive;
  async function selectionChanged(ids) {
    clearTimeout(closeTimer);
    const version = ++generation;
    subject.hidden = false;
    hint.hidden = false;
    ready = false;
    busy = false;
    renderButtons();
    showStatus('');
    subject.textContent = 'No conversation selected';
    if (!Array.isArray(ids) || ids.length === 0) {
      hint.textContent = 'Select a conversation to continue.';
      return;
    }
    if (ids.length !== 1) {
      subject.textContent = 'Multiple conversations selected';
      hint.textContent = 'Select just one conversation to continue.';
      return;
    }
    subject.textContent = 'Loading conversation…';
    hint.textContent = 'Loading…';
    try {
      const conversations = await Missive.fetchConversations(ids);
      if (version !== generation) return;
      if (!Array.isArray(conversations) || conversations.length !== 1 || conversations[0].id !== ids[0]) {
        throw new Error('Could not load this conversation. Select it again to retry.');
      }
      subject.textContent = conversations[0].subject || '(No subject)';
      hint.textContent = 'Adds a shared label to this conversation.';
      hint.hidden = single;
      ready = true;
    } catch (error) {
      if (version !== generation) return;
      subject.textContent = 'Conversation unavailable';
      hint.textContent = 'Select the conversation again to retry.';
      showError(error);
    }
    renderButtons();
  }
  async function mark(kind) {
    if (!ready || busy) return;
    clearTimeout(closeTimer);
    subject.hidden = false;
    const version = generation;
    busy = true;
    renderButtons();
    showStatus('');
    try {
      // Current-selection API: dispatch immediately, without an intervening fetch.
      // The documented API provides no persisted-write acknowledgement.
      await Missive.addLabels([LABELS[kind]]);
      if (version !== generation) return;
      if (single) {
        subject.hidden = true;
        const title = subject.textContent;
        showStatus(kind === 'look'
          ? `👀 Marked: ${title}. Agent picks it up within ~1 min`
          : `✅ Done: ${title}`);
        if (typeof Missive.closeSelf === 'function') {
          closeTimer = setTimeout(() => {
            if (version !== generation) return;
            try {
              Missive.closeSelf();
            } catch {
              hint.hidden = false;
              hint.textContent = "Close the sidebar manually.";
            }
          }, 1500);
        }
        return;
      }
      showStatus(kind === 'look'
        ? 'Marked 👀. Agent will pick it up within ~1 min'
        : 'Marked done ✅');
    } catch (error) {
      if (version === generation) showError(error);
    } finally {
      if (version === generation) {
        busy = false;
        renderButtons();
      }
    }
  }
  // Missive documents no rail-open event. Only the button can dispatch a write.
  buttons.forEach(button => button.addEventListener('click', () => mark(button.id)));
  hint.textContent = 'Select a conversation to continue.';
  try {
    Missive.on('change:conversations', selectionChanged, { retroactive: true });
  } catch (error) {
    ready = false;
    renderButtons();
    showError(error);
  }
})();
