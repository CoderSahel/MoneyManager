# Money Manager API

A REST API for tracking personal income and expenses. Users sign up, make categories, record entries, and get a dashboard, filters and Excel reports.

- **Project website, with an API console:** https://codersahel.github.io/MoneyManager/
- **Live API:** https://moneymanager-api-sahel.onrender.com/api/v1.0/health

The live API is a demo on a free host. It sleeps when idle, so the first request can take a minute or more. Its data is wiped on every restart, so don't put real information in it.

## Stack

Java 21, Spring Boot 3.5 (Web, Security, Data JPA, Mail), JWT logins, Apache POI for Excel. Runs on PostgreSQL, MySQL or in-memory H2.

## Run it

You need Java 21 or newer. No database is needed for a first try.

```bash
./mvnw spring-boot:run
```

The API is then at `http://localhost:8080/api/v1.0`. Run the tests with `./mvnw test`.

## Settings

All settings are environment variables, and all are optional.

| Variable | Purpose | Default |
|---|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Database (JDBC URL) | In-memory H2, wiped on restart |
| `JWT_SECRET` | Signs logins, at least 32 characters | Random at each start |
| `CORS_ALLOWED_ORIGINS` | Websites allowed to call the API, comma-separated | `localhost:5173`, `localhost:3000` |
| `MAIL_ENABLED` | Turns on activation, reminder and report emails | `false` |
| `BREVO_USERNAME`, `BREVO_PASSWORD`, `BREVO_FROM_EMAIL` | Mail account, needed if mail is on | Empty |
| `MONEY_MANAGER_BACKEND_URL` | Public address used in activation links | `http://localhost:8080` |
| `MONEY_MANAGER_FRONTEND_URL` | Link used in reminder emails | `http://localhost:5173` |
| `APP_TIME_ZONE` | Time zone for the nightly emails | `Asia/Kolkata` |
| `PORT` | Server port | `8080` |

For real use, set the database and `JWT_SECRET`. With mail off, new accounts are active straight away and nobody checks that the email address is real.

## Endpoints

All paths start with `/api/v1.0`. Send `Authorization: Bearer <token>` except where marked public.

| Method and path | What it does |
|---|---|
| `GET /health` | Health check (public) |
| `POST /register` | Create an account (public) |
| `GET /activate?token=` | Activate an account (public) |
| `POST /login` | Get a token (public) |
| `GET /profile` | Your profile |
| `POST /categories`, `GET /categories`, `GET /categories/{type}`, `PUT /categories/{id}` | Manage categories |
| `POST /incomes`, `GET /incomes`, `DELETE /incomes/{id}` | Income, current month |
| `POST /expenses`, `GET /expenses`, `DELETE /expenses/{id}` | Expenses, current month |
| `GET /dashboard` | Totals and latest entries |
| `POST /filter` | Search by type, dates, keyword and sort order |
| `GET /excel/download/income`, `GET /excel/download/expense` | Excel report |
| `GET /email/income-excel`, `GET /email/expense-excel` | Email yourself the report |

## Limits

- This is the backend only. There is no app screen in this repo.
- Entries can be added and deleted, but not edited.
- There is no password reset and no limit on login attempts.
