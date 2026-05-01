# Medblocks Device Readiness Command Center

A dependency-light prototype for Medblocks employee device checks with:

- employee login
- browser-based internet, microphone, camera, and lighting checks
- screenshot and short screen recording capture as session proof
- live-refresh admin dashboard with readiness analytics, filters, and risk monitoring

## Access model

- Employees: create their own account with a `@medblocks.com` email address
- Admin: protected seeded account only

Default seeded admin on first run:

- Email: `admin@medblocks.com`
- Password: `admin123`

You can override the seeded admin credentials with environment variables:

```bash
ADMIN_EMAIL=admin@medblocks.com ADMIN_PASSWORD='change-me-now' npm start
```

## Medblocks SSO

The app now supports provider-agnostic OpenID Connect SSO for employees.

When these environment variables are set, employee self-registration is disabled and employees sign in through your identity provider:

```bash
APP_BASE_URL=https://readiness.medblocks.com
OIDC_ISSUER_URL=https://YOUR-IDP/.well-known-compatible-issuer
OIDC_CLIENT_ID=your-client-id
OIDC_CLIENT_SECRET=your-client-secret
OIDC_PROVIDER_NAME="Medblocks SSO"
OIDC_SCOPES="openid profile email"
```

The callback URL to register in your identity provider is:

```text
https://readiness.medblocks.com/api/sso/callback
```

Supported deployment approach:

- Google Workspace via Google Identity / OIDC
- Microsoft Entra ID / Azure AD via OIDC
- Okta via OIDC

Behavior:

- Employees must use SSO when OIDC is enabled
- Local password login remains available for the protected admin account
- The admin email can also resolve to the admin role when that same email signs in through SSO

## Run locally

```bash
npm start
```

Then open [http://localhost:3000](http://localhost:3000).

If port `3000` is already in use:

```bash
PORT=3001 npm start
```

## Deploy with Docker

Build:

```bash
docker build -t medblocks-readiness .
```

Run:

```bash
docker run -p 3000:3000 medblocks-readiness
```

## Fastest public launch on Render

This repo now includes a Render blueprint at [render.yaml](/Users/sahilgupta/Documents/New project/render.yaml).

Recommended first live setup:

1. Push this project to GitHub.
2. Create a new [Render Web Service](https://render.com/docs/web-services) from that repo.
3. Render can build directly from your Dockerfile, or sync from `render.yaml`.
4. Set `ADMIN_PASSWORD` as a secret before the first production deploy.
5. Set `APP_BASE_URL` to your final public URL, such as `https://readiness.medblocks.com`.
6. Add your OIDC settings if you are enabling Medblocks SSO.
7. Keep the persistent disk mounted at `/app/storage` so uploaded evidence and JSON data survive restarts.
8. After deploy, attach your custom domain in Render and verify DNS.

Suggested Render production variables:

```text
HOST=0.0.0.0
PORT=10000
ADMIN_EMAIL=admin@medblocks.com
ADMIN_NAME=Medblocks Admin
ADMIN_PASSWORD=<secret>
APP_BASE_URL=https://readiness.medblocks.com
OIDC_ISSUER_URL=<issuer url>
OIDC_CLIENT_ID=<secret or id>
OIDC_CLIENT_SECRET=<secret>
OIDC_PROVIDER_NAME=Medblocks SSO
OIDC_SCOPES=openid profile email
```

Important deployment note:

- This current version is suitable for a first public launch in a single region.
- It is not yet a true multi-region global architecture because it still uses:
  - local JSON files for users/submissions
  - local disk for evidence
  - in-memory sessions

If you want real global scale, the next production upgrade should be:

1. Postgres for users and submissions
2. S3 or Cloudflare R2 for screenshots and recordings
3. Redis or database-backed sessions
4. WebSockets or SSE instead of polling
5. SSO for Medblocks employees

## Notes

- The browser will ask for camera, microphone, and screen-sharing permissions.
- Evidence files are stored under `storage/evidence/`.
- Submission metadata is stored in `storage/submissions.json`.
- This is a strong MVP, not a production-hardened deployment. For production you would typically replace:
  - self-managed passwords with SSO or your company identity provider
  - JSON-file storage with a database and object storage
  - in-memory sessions with durable session handling
  - polling with WebSockets or server-sent events for true large-scale real-time updates
  - client-side heuristics with richer media-quality analysis and compliance rules
