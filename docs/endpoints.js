const today = () => new Date().toLocaleDateString('en-CA');
const monthStart = () => `${today().slice(0, 8)}01`;
const samples = {
  income: [['Salary', 30000, 90000], ['Freelance project', 5000, 25000], ['Interest', 100, 2000]],
  expense: [['Groceries', 200, 4000], ['Rent', 8000, 20000], ['Train ticket', 100, 1500], ['Electricity bill', 500, 3000]],
};
const entry = (type) => {
  const [name, low, high] = pick(samples[type]);
  return { name, categoryId: state[`${type}Category`] ?? 1, amount: between(low, high), date: today() };
};
const entryFields = [
  ['name', 'required', 'What the entry is'],
  ['categoryId', 'required', 'One of your categories, of the same type'],
  ['amount', 'required', 'More than 0, up to 2 decimals'],
  ['date', 'optional', 'YYYY-MM-DD, today if left out'],
  ['icon', 'optional', 'Emoji or image link'],
];
const article = (type) => (type === 'income' ? 'income' : 'an expense');
const login = () => (state.token ? null : 'Run "Create an account" and "Log in" first.');
const needsCategory = (type) => () => login()
  ?? (state[`${type}Category`] ? null : `Run "Create a category" with type "${type}" first, then generate the JSON again.`);
const needsEntry = (type) => () => login() ?? (state[`${type}Id`] ? null : `Run "Add ${article(type)}" first.`);
const idParam = (key, about) => ({ about, value: () => state[key] });

const API = {
  base: location.hostname === 'localhost'
    ? 'http://localhost:8080/api/v1.0'
    : 'https://moneymanager-api-sahel.onrender.com/api/v1.0',
  health: '/health',
  auth: { header: 'Authorization', prefix: 'Bearer ' },
  groups: [
    { name: 'Account', endpoints: [
      { id: 'register', method: 'POST', path: '/register', title: 'Create an account',
        use: 'The first step for a new user. The password is stored only as a hash and is never sent back.',
        body: () => ({ fullName: pick(['Asha Rao', 'Rahul Sen', 'Meera Das']), email: `user-${shortId()}@example.com`, password: `pass-${shortId()}` }),
        fields: [['fullName', 'required', 'Up to 100 characters'], ['email', 'required', 'Must not be in use already'], ['password', 'required', '8 to 72 characters'], ['profileImageUrl', 'optional', 'Link to a picture']],
        note: 'Use made-up details. This is a public demo.',
        remember: (answer, sent) => {
          Object.assign(state, { email: sent.email, password: sent.password });
          for (const key of ['token', 'incomeCategory', 'expenseCategory', 'incomeId', 'expenseId']) delete state[key];
        } },
      { id: 'login', method: 'POST', path: '/login', title: 'Log in',
        use: 'Swaps the email and password for a token. The token proves who you are on every other request.',
        body: () => ({ email: state.email ?? 'user@example.com', password: state.password ?? 'your-password' }),
        fields: [['email', 'required', 'The email you registered'], ['password', 'required', 'The password you registered']],
        needs: () => (state.email ? null : 'Run "Create an account" first, then generate the JSON again.'),
        note: 'After a successful login, this page adds the token to your next requests.',
        remember: (answer) => { state.token = answer.token; } },
      { id: 'profile', method: 'GET', path: '/profile', title: 'Get my profile', auth: true, needs: login,
        use: 'Shows the logged-in user\'s name and email, for example on a settings screen.' },
      { id: 'activate', method: 'GET', path: '/activate', title: 'Activate an account',
        use: 'The link in the welcome email opens this. It is needed only when the server has email turned on.',
        params: { token: { about: 'code from the email', value: () => 'code-from-email' } },
        note: 'Email is off on this demo, so accounts are active at once and any code here gives 404.' },
    ] },
    { name: 'Categories', endpoints: [
      { id: 'category-create', method: 'POST', path: '/categories', title: 'Create a category', auth: true, needs: login,
        use: 'Groups entries, such as Salary or Food. You need an income category to add income, and an expense category to add expenses.',
        body: () => {
          const type = state.expenseCategory && !state.incomeCategory ? 'income' : 'expense';
          return { name: `${pick(type === 'income' ? ['Salary', 'Freelance', 'Savings'] : ['Food', 'Travel', 'Home'])} ${between(1, 999)}`, type, icon: type === 'income' ? '💼' : '🛒' };
        },
        fields: [['name', 'required', 'Must be new for you'], ['type', 'required', '"income" or "expense"'], ['icon', 'optional', 'Emoji or image link']],
        remember: (answer) => { state[`${answer.type}Category`] = answer.id; state.lastCategory = answer.id; } },
      { id: 'categories', method: 'GET', path: '/categories', title: 'List my categories', auth: true, needs: login,
        use: 'Fills a category menu or a settings page.' },
      { id: 'categories-type', method: 'GET', path: '/categories/{type}', title: 'List by type', auth: true, needs: login,
        use: 'Shows only the categories that fit the form, for example income categories on an "Add income" screen.',
        params: { type: { about: 'income or expense', value: () => 'expense' } } },
      { id: 'category-update', method: 'PUT', path: '/categories/{id}', title: 'Rename a category', auth: true,
        use: 'Changes the name or icon. The type stays the same, because entries depend on it.',
        params: { id: idParam('lastCategory', 'category id') },
        needs: () => login() ?? (state.lastCategory ? null : 'Run "Create a category" first.'),
        body: () => ({ name: `${pick(['Weekly food', 'Family', 'Work'])} ${between(1, 999)}`, icon: '⭐' }),
        fields: [['name', 'required', 'The new name'], ['icon', 'optional', 'Emoji or image link']] },
    ] },
    ...['income', 'expense'].map((type) => ({ name: type === 'income' ? 'Income' : 'Expenses', endpoints: [
      { id: `${type}-create`, method: 'POST', path: `/${type}s`, title: `Add ${article(type)}`, auth: true, needs: needsCategory(type),
        use: type === 'income' ? 'Records money you received, such as a salary.' : 'Records money you spent, such as groceries or rent.',
        body: () => entry(type), fields: entryFields,
        remember: (answer) => { state[`${type}Id`] = answer.id; } },
      { id: `${type}s`, method: 'GET', path: `/${type}s`, title: type === 'income' ? 'List income' : 'List expenses', auth: true, needs: login,
        use: `Shows the current month's ${type === 'income' ? 'income' : 'expenses'}.` },
      { id: `${type}-delete`, method: 'DELETE', path: `/${type}s/{id}`, title: `Delete ${article(type)}`, auth: true, needs: needsEntry(type),
        use: 'Removes a wrong entry. You can only delete your own.',
        params: { id: idParam(`${type}Id`, `${type} id`) },
        remember: () => { delete state[`${type}Id`]; } },
    ] })),
    { name: 'Reports', endpoints: [
      { id: 'dashboard', method: 'GET', path: '/dashboard', title: 'Get the dashboard', auth: true, needs: login,
        use: 'Everything a home screen needs in one request: total income, total expenses, balance and the latest entries.' },
      { id: 'filter', method: 'POST', path: '/filter', title: 'Search entries', auth: true, needs: login,
        use: 'Finds entries by date and keyword, such as all groceries this month, largest first.',
        body: () => ({ type: 'expense', startDate: monthStart(), endDate: today(), keyword: '', sortField: 'amount', sortOrder: 'desc' }),
        fields: [['type', 'required', '"income" or "expense"'], ['startDate', 'optional', 'YYYY-MM-DD'], ['endDate', 'optional', 'YYYY-MM-DD'], ['keyword', 'optional', 'Part of the name'], ['sortField', 'optional', '"date", "amount" or "name"'], ['sortOrder', 'optional', '"asc" or "desc"']] },
      ...['income', 'expense'].map((type) => (
        { id: `excel-${type}`, method: 'GET', path: `/excel/download/${type}`, title: `Download ${type} Excel`, auth: true, needs: login, file: `${type}.xlsx`,
          use: `Gives this month's ${type === 'income' ? 'income' : 'expenses'} as a spreadsheet, for an accountant or your own records.` })),
      ...['income', 'expense'].map((type) => (
        { id: `email-${type}`, method: 'GET', path: `/email/${type}-excel`, title: `Email me ${type} Excel`, auth: true, needs: login,
          use: 'Sends the same spreadsheet to the logged-in user\'s email address.',
          note: 'Email is off on this demo, so the answer is 503.' })),
    ] },
    { name: 'Server', endpoints: [
      { id: 'health', method: 'GET', path: '/health', title: 'Health check',
        use: 'Lets a hosting service check that the API is running.' },
    ] },
  ],
};
