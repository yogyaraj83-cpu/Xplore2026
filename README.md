# Campus Events Website

## Features
- Four event cards and one shared registration form.
- Participant information is stored on the server in SQLite.
- The participant records API requires an administrator login.
- Search, refresh and logout controls on the admin page.

## Requirements
Install Node.js 18 or newer.

## Run locally

1. Open a terminal in this project folder.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Set two secret environment variables. Use your own strong values.

   **Windows PowerShell**
   ```powershell
   $env:ADMIN_PASSWORD="Choose-A-Strong-Admin-Password"
   $env:SESSION_SECRET="replace-this-with-a-long-random-secret"
   npm start
   ```

   **macOS / Linux**
   ```bash
   ADMIN_PASSWORD="Choose-A-Strong-Admin-Password" SESSION_SECRET="replace-this-with-a-long-random-secret" npm start
   ```

4. Open http://localhost:3000 for registration.
5. Open http://localhost:3000/participants.html for the admin login.

The database file `participants.db` is created automatically in the project folder.

## Important security notes
- Do not put the admin password in either HTML or JavaScript file.
- Do not publish this site using a static-only host (such as a plain GitHub Pages site): the server is required for private participant records.
- For a public deployment, use HTTPS, set `NODE_ENV=production`, use a strong unique `SESSION_SECRET`, and configure a persistent session store rather than Express's default in-memory session store.
- Restrict server/database backups because they contain personal information.


## Admin participant management
After signing in at `/participants.html`, use **Edit** to update participant details or **Delete** to permanently remove a registration after confirmation. Both operations require an authenticated administrator session.
