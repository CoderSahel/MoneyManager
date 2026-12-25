const host = location.hostname === 'localhost'
  ? 'http://localhost:8080'
  : 'https://moneymanager-api-sahel.onrender.com';
const button = document.getElementById('run');
const status = document.getElementById('status');
const result = document.getElementById('result');
const money = (value) => Number(value).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });

async function call(method, path, body, token) {
  const response = await fetch(`${host}/api/v1.0${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(180000),
  });
  if (!response.ok) throw new Error(`The API answered ${response.status}`);
  return response.json();
}

async function run() {
  const account = { email: `${crypto.randomUUID()}@example.com`, password: crypto.randomUUID() };
  await call('POST', '/register', { fullName: 'Demo visitor', ...account });
  const { token } = await call('POST', '/login', account);
  const salary = await call('POST', '/categories', { name: 'Salary', type: 'income' }, token);
  const home = await call('POST', '/categories', { name: 'Home', type: 'expense' }, token);
  await call('POST', '/incomes', { name: 'Salary', categoryId: salary.id, amount: 50000 }, token);
  await call('POST', '/expenses', { name: 'Rent', categoryId: home.id, amount: 18000 }, token);
  await call('POST', '/expenses', { name: 'Groceries', categoryId: home.id, amount: 4250.5 }, token);
  return call('GET', '/dashboard', null, token);
}

function show(dashboard) {
  result.tBodies[0].replaceChildren(...dashboard.recentTransactions.map((entry) => {
    const row = document.createElement('tr');
    row.insertCell().textContent = entry.name;
    const amount = row.insertCell();
    amount.className = `num ${entry.type}`;
    amount.textContent = (entry.type === 'expense' ? '−' : '+') + money(entry.amount);
    return row;
  }));
  document.getElementById('balance').textContent = money(dashboard.totalBalance);
  result.hidden = false;
}

button.addEventListener('click', async () => {
  button.disabled = true;
  result.hidden = true;
  status.textContent = 'Calling the API…';
  const slow = setTimeout(() => {
    status.textContent = 'The free server is waking up. This can take a minute or more.';
  }, 4000);
  try {
    show(await run());
    status.textContent = 'Done. These figures came from the API.';
  } catch (error) {
    status.textContent = `That did not work. Please try again in a minute. (${error.message})`;
  } finally {
    clearTimeout(slow);
    button.disabled = false;
  }
});
