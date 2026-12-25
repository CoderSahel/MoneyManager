const api = (location.hostname === 'localhost'
  ? 'http://localhost:8080'
  : 'https://moneymanager-api-sahel.onrender.com') + '/api/v1.0';
const byId = (id) => document.getElementById(id);
const form = byId('entry');
const addButton = byId('add');
const message = byId('message');
const server = byId('server');
const money = (value) => Number(value).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let ready = null;
let account = null;
let session = null;
let entries = [];

async function call(method, path, body, token) {
  const response = await fetch(api + path, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) {
    const answer = await response.json().catch(() => ({}));
    throw Object.assign(new Error(answer.message ?? 'The server had a problem.'), { status: response.status });
  }
  return response.status === 204 ? null : response.json();
}

// The free server sleeps when nobody uses it, so wake it as soon as the page opens.
async function wakeServer() {
  const start = Date.now();
  const timer = setInterval(() => {
    const seconds = Math.round((Date.now() - start) / 1000);
    if (seconds >= 3) server.textContent = `Waking up the free server, usually about a minute (${seconds}s). You can fill in the form now.`;
  }, 1000);
  try {
    while (Date.now() - start < 240000) {
      try {
        const response = await fetch(`${api}/health`, { signal: AbortSignal.timeout(90000) });
        if (response.ok) {
          server.textContent = 'Live server is ready';
          server.classList.add('ready');
          return;
        }
      } catch { /* still starting */ }
      await wait(3000);
    }
    server.textContent = 'The live server is not answering right now.';
    throw new Error('The server is not answering. Please try again in a few minutes.');
  } finally {
    clearInterval(timer);
  }
}

function serverReady() {
  ready ??= wakeServer().catch((error) => { ready = null; throw error; });
  return ready;
}

async function openAccount() {
  const account = { email: `${crypto.randomUUID()}@example.com`, password: crypto.randomUUID() };
  await call('POST', '/register', { fullName: 'Demo visitor', ...account });
  const { token } = await call('POST', '/login', account);
  const categories = {};
  for (const [type, name] of [['income', 'Money in'], ['expense', 'Money out']]) {
    categories[type] = (await call('POST', '/categories', { name, type }, token)).id;
  }
  return { token, categories };
}

// Making an account is slow on the free server, so it starts when the visitor first touches the form.
function accountReady() {
  account ??= serverReady().then(openAccount).catch((error) => { account = null; throw error; });
  return account;
}

async function save(entry) {
  session = await accountReady();
  return call('POST', `/${entry.type}s`, {
    name: entry.name, amount: entry.amount, categoryId: session.categories[entry.type],
  }, session.token);
}

async function refresh() {
  const dashboard = await call('GET', '/dashboard', null, session.token);
  byId('in').textContent = money(dashboard.totalIncome);
  byId('out').textContent = money(dashboard.totalExpense);
  byId('balance').textContent = money(dashboard.totalBalance);
  byId('entries').replaceChildren(...entries.map((entry) => {
    const item = document.createElement('li');
    const name = Object.assign(document.createElement('span'), { className: 'name', textContent: entry.name });
    const amount = Object.assign(document.createElement('span'), {
      className: `amount ${entry.type}`,
      textContent: (entry.type === 'expense' ? '−' : '+') + money(entry.amount),
    });
    const remove = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Delete' });
    remove.setAttribute('aria-label', `Delete ${entry.name}`);
    remove.addEventListener('click', () => run('Deleting…', () => deleteEntry(entry)));
    item.append(name, amount, remove);
    return item;
  }));
}

async function addEntry() {
  const data = new FormData(form);
  const entry = { type: data.get('type'), name: data.get('name').trim(), amount: Number(data.get('amount')) };
  let note = `Saved "${entry.name}".`;
  let saved;
  try {
    saved = await save(entry);
  } catch (error) {
    if (error.status !== 401) throw error;
    // The server restarted and forgot this visitor, so start a new account.
    account = null;
    entries = [];
    saved = await save(entry);
    note += ' The server had restarted, so earlier entries were cleared.';
  }
  entries.unshift({ ...entry, id: saved.id });
  form.elements.name.value = '';
  form.elements.amount.value = '';
  await refresh();
  return note;
}

async function deleteEntry(entry) {
  await call('DELETE', `/${entry.type}s/${entry.id}`, null, session.token);
  entries = entries.filter((other) => other !== entry);
  await refresh();
  return `Deleted "${entry.name}".`;
}

let busy = false;
async function run(text, action) {
  if (busy) return;
  busy = true;
  addButton.disabled = true;
  message.textContent = text;
  try {
    message.textContent = await action();
  } catch (error) {
    message.textContent = error.name === 'TimeoutError' || error instanceof TypeError
      ? 'Could not reach the server. Please try again.'
      : error.message;
  } finally {
    busy = false;
    addButton.disabled = false;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await run(session ? 'Saving…' : 'Saving… The first one can take a few seconds.', addEntry);
  form.elements.name.focus();
});

form.addEventListener('focusin', () => accountReady().catch(() => {}), { once: true });
serverReady().catch(() => {});
