# Environments and env vars

The site runs on Vercel (team `uaic-wdcc`, project `uaic`). Each environment has
its own database, S3 folder and secrets:

| Environment | Where                                 | Database  | `S3_PREFIX` |
| ----------- | ------------------------------------- | --------- | ----------- |
| Production  | `uaic.wdcc.co.nz` (Vercel Production) | uaic-prod | `prod`      |
| QA          | `develop` branch (#487)               | uaic-qa   | `qa`        |
| PR previews | Vercel Preview                        | uaic-dev  | `dev`       |
| Local       | your `.env`                           | uaic-dev  | `dev`       |

Use the UAIC Vercel login for changes, e.g.
`vercel --global-config ~/.vercel-uaic env add <NAME> production`.
`NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing
one.

## Where each value comes from

Most values are marked Sensitive on Vercel and can't be read back. There's no
password manager - if a value is lost, get or regenerate it at its source and
set it again. Every source below is reached with "Sign in with Google" as
`uaic@projects.wdcc.co.nz` (see `docs/handover/accounts.md`), except AWS.

| Variable                                                             | Production                        | Preview / local                                          | Source                                                                                               |
| -------------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `DATABASE_URI`                                                       | `uaic-prod-app` -> uaic-prod      | `uaic-dev-app` -> uaic-dev                               | MongoDB Atlas, project `UAIC`. Lost? Reset the login's password (`atlas dbusers update`).            |
| `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`                               | own values                        | shared dev values                                        | Random. Regenerate with `openssl rand -base64 48` - prod's logs everyone out (admin and members).    |
| `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | same everywhere                   | same everywhere                                          | WDCC's AWS account - ask the WDCC execs.                                                             |
| `S3_PREFIX`                                                          | `prod`                            | `dev`                                                    | Fixed values - see `docs/media-cdn.md`.                                                              |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                           | same client                       | same client                                              | Google Cloud project `uaic` (`uaic-be7bb`) -> APIs & Services -> Credentials -> OAuth client "UAIC". |
| `BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL`                     | `https://uaic.wdcc.co.nz`         | unset (uses the request's URL) / `http://localhost:3000` | -                                                                                                    |
| `NEXT_PUBLIC_STRIPE_PUBLIC_KEY`, `STRIPE_SECRET_KEY`                 | sandbox test keys (#497 for live) | sandbox test keys                                        | Stripe "UAIC sandbox" -> Developers -> API keys.                                                     |
| `STRIPE_WEBHOOK_SECRET`                                              | from the prod webhook endpoint    | unset / `stripe listen`                                  | Stripe -> Developers -> Webhooks -> `https://uaic.wdcc.co.nz/api/webhooks/stripe` -> Signing secret. |
| `RESEND_API_KEY`                                                     | shared key                        | shared key                                               | Resend -> API Keys. On previews all mail goes to `EMAIL_RECIPIENT` (#437).                           |
| `NEXT_PUBLIC_ONSITE_REGISTRATION`                                    | unset (off)                       | `true`                                                   | Fixed values - read by the code once #473 lands.                                                     |

`EMAIL_RECIPIENT`: the team's test inbox. Locally it's the default recipient for the
test email script. On Vercel Preview every email is sent there instead of to the real
recipient, and if it's unset preview emails aren't sent at all (#437).

Local-only: `TEST_MEMBER_EMAIL` / `TEST_MEMBER_PASSWORD` (written by `pnpm seed-test-member`).

## Third-party settings tied to a URL

Adding an environment with its own URL (e.g. QA in #487) also needs:

- **Google OAuth client:** the environment's
  `https://<host>/api/auth/callback/google` under **Authorised redirect URIs**
  (not JavaScript origins). Currently: production and `http://localhost:3000`.
- **Stripe:** a webhook endpoint for `https://<host>/api/webhooks/stripe`
  listening for `payment_intent.succeeded`, and its signing secret as that
  environment's `STRIPE_WEBHOOK_SECRET`.

## QA and releases

All work goes to `develop`, which deploys to QA. Production only changes when
`develop` is released to `main`.

```text
PR -> develop -> QA site            (PRs, dependabot and CI all target develop)
         |
      release: push develop to main
         v
       main -> uaic.wdcc.co.nz
```

- **Open PRs against `develop`** (the default branch). Squash-merge as usual.
- **Everything goes through `develop`, hotfixes included.** Never commit to
  `main` directly, so a release is always a fast-forward and the two branches
  never drift apart.
- **To release**, check the change on QA, then move `main` to the commit you
  tested (needs admin, since `main` is protected):

  ```bash
  git fetch origin
  git push origin origin/develop:main
  ```

  If that's rejected as non-fast-forward, someone committed to `main` directly -
  merge `main` into `develop` first, check QA again, then retry.

QA is a Vercel Preview deployment of `develop` with a fixed branch URL,
`https://uaic-git-develop-uaic-wdcc.vercel.app` (check the exact host under the
project's Domains after the first deploy). It uses the Preview env vars unless a
`develop` branch-specific value overrides them.

### One-off setup

1. Create `develop` from `main` and make it the default branch:
   `git push origin origin/main:refs/heads/develop`, then GitHub -> Settings ->
   General -> Default branch -> `develop`. Add the same branch protection as
   `main` (Settings -> Branches), and retarget open PRs with
   `gh pr edit <number> --base develop`.
2. In Vercel -> Settings -> Environment Variables, add these for **Preview**,
   **branch `develop`** only:

   | Variable                                         | Value                                               |
   | ------------------------------------------------ | --------------------------------------------------- |
   | `DATABASE_URI`                                   | uaic-qa connection string                           |
   | `S3_PREFIX`                                      | `qa`                                                |
   | `BETTER_AUTH_URL`, `NEXT_PUBLIC_BETTER_AUTH_URL` | the QA URL                                          |
   | `STRIPE_WEBHOOK_SECRET`                          | from the QA webhook endpoint (step 5)               |
   | `EMAIL_RECIPIENT`                                | the team test inbox - all QA email goes here (#437) |

   Stripe test keys and `NEXT_PUBLIC_ONSITE_REGISTRATION=true` come from the
   general Preview values. Check precedence in the dashboard after saving.

3. Seed uaic-qa from production, then move its media into the `qa/` folder
   before anyone edits images on QA (see `docs/media-cdn.md`):
   `pnpm copy-database -- --from uaic-prod --to uaic-qa --content`, then
   `pnpm move-media-to-env` with `DATABASE_URI` pointing at uaic-qa (it picks
   the folder from the database name - run with `-- --dry-run` first).
4. Add `https://<qa host>/api/auth/callback/google` to the Google OAuth client
   (see "Third-party settings tied to a URL").
5. Add a Stripe test-mode webhook endpoint for `https://<qa host>/api/webhooks/stripe`
   and copy its signing secret into step 2.
6. Redeploy `develop`, then sign in with Google, register for an event and pay
   with test card `4242 4242 4242 4242`.
