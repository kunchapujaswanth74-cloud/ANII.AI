# ANII AI — VS Code setup

A full-stack AI chat application using Node.js, Express, MySQL, and the OpenAI Responses API.

## Requirements

- Node.js 20 or newer
- MySQL 8.x (or a compatible MySQL server)
- Visual Studio Code
- An OpenAI API key with API billing/usage enabled

## 1. Open the project

Extract the ZIP file, then open the `ANII-AI` folder in Visual Studio Code.

## 2. Create the MySQL database

Start your MySQL server. Open MySQL Workbench or the MySQL command line and run all statements in `database.sql`.

The script creates the `anii_ai` database and the required tables.

Example command-line import:

```bash
mysql -u root -p < database.sql
```

## 3. Configure environment variables

Copy `.env.example` and name the copy `.env`.

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS/Linux:

```bash
cp .env.example .env
```

Open `.env` and fill in:
- `JWT_SECRET`: a long random secret (at least 32 characters)
- `OPENAI_API_KEY`: your API key
- `OPENAI_MODEL`: a model available to your API account (default `gpt-5.5`)
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: your MySQL connection details

Keep `.env` private. Do not upload it to GitHub or paste your API key into browser JavaScript.

## 4. Install dependencies

Open Terminal > New Terminal in VS Code. Ensure the terminal is in the project folder, then run:

```bash
npm install
```

## 5. Start ANII AI

```bash
npm start
```

Open this address in Chrome or Edge:

http://localhost:3000

Do not use Live Server for this project. Express serves the frontend and API from the same server.

## 6. Create an account

Choose **Create account**, enter your name, email, and a password of at least 8 characters, then log in. Your user account and chats are stored in MySQL.

## Troubleshooting

### Cannot connect to MySQL
- Make sure the MySQL service is running.
- Confirm DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, and DB_NAME in `.env`.
- Confirm that `database.sql` ran successfully.

### OpenAI API key rejected
- Check `OPENAI_API_KEY` in `.env`.
- Make sure the key belongs to an API account with access and available billing/usage.
- Restart `npm start` after changing `.env`.

### Model not found or unavailable
Set `OPENAI_MODEL` to a model your API account can use, then restart the server.

### Port already in use
Change `PORT=3000` to another port such as `PORT=3001`, then open `http://localhost:3001`. If you change the port, also update `APP_ORIGIN` to the same origin.

### Voice input unavailable
Voice input uses the browser's Web Speech API. Use a recent Chrome or Edge browser and allow microphone access. Browser support and language availability vary. Voice output uses the browser's speech synthesis.

## Security notes before public deployment

This is a local development starter, not a production-hardened service. Before publishing it:
- Serve it only over HTTPS.
- Use a strong unique JWT_SECRET and rotate secrets when needed.
- Add CSRF protection if you switch to cookie-based sessions; consider secure, httpOnly cookies rather than localStorage tokens.
- Add email verification, password reset, account lockout, and stronger abuse monitoring.
- Add upload scanning and stricter image-processing limits.
- Configure CORS to your exact deployed origin.
- Set up database backups and least-privilege database credentials.
- Review privacy, retention, and applicable legal requirements.

## API design

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/me`
- `GET /api/chats`
- `POST /api/chats`
- `PATCH /api/chats/:id`
- `DELETE /api/chats/:id`
- `GET /api/chats/:id/messages`
- `POST /api/chats/:id/messages`

AI text and image understanding are handled on the server using the OpenAI Responses API. The app saves user and assistant message text in MySQL. Uploaded image bytes are sent to the AI request but are not stored in the database.
