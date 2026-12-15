# term-web

Next.js 16 frontend for **TERM — Total Enterprise Risk Manager** (modern rewrite of term.swissnor.com).
Plain JavaScript and Tailwind CSS 4. All data comes from [term-api](../term-api).

## Setup

```bash
cp .env.example .env.local   # API_URL=http://localhost:4000
npm install
npm run dev                  # http://localhost:3000 (start term-api first)
```

## How it fits together

- The browser only talks to this app. `next.config.js` forwards `/api/*` to the Express API, so the
  httpOnly session cookie is first-party and there's no CORS setup.
- `src/proxy.js` reads the session cookie *without verifying it*, only to redirect quickly (to login,
  to 2FA setup, away from admin pages). The API verifies every request.
- Server components call `requireViewer()` (`src/lib/viewer.js`), which asks the API `/api/auth/me` with the user's cookies.

## Pages

- `/login`: username or email + password
- `/login/verify`: authenticator code or recovery code
- `/`: home, with the old TERM modules listed as "coming soon"
- `/account/security`: 2FA setup (QR, manual key, recovery codes), new recovery codes, turning 2FA off, changing password
- `/admin/users`: manage users (admin+), with license count, roles, enable/disable, 2FA reset
- `/admin/companies`: companies and license limits (superadmin)
