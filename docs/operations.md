# Operations

How the owner runs the app online: keys, release, going back, copies, restore. Why it is hosted this way
is in [decision record 0015](../decisions/0015-hosting-on-vercel-and-neon.md), and who processes which
data in [processors.md](processors.md).

**Never put a key into a file of this repository, a chat or a command.** All commands here ask for keys
and do not show them.

## Keys

| Key | Where it is | What it can do |
|---|---|---|
| `DATABASE_URL_OWNER`: address of the database with the owner role, without `-pooler` | GitHub environment `production`, keychain of the Mac, password manager | Everything in the database |
| `APP_DB_PASSWORD`: password of the role `app` | GitHub environment `production`, password manager. Vercel gets the finished address from the release | What the app can do |
| `VERCEL_TOKEN` | GitHub environment `production`, password manager | Everything in the Vercel account |
| Private key for the copies, `AGE-SECRET-KEY-...` | **Only** the password manager | Open the copies. Without it, no copy can be opened |

The first setup is described in
[setup.md of specification 012](../specs/012-hosting/setup.md). The environment `production` has to
accept only the branch `main`.

### Replace a key

Change it in the
[environment `production`](https://github.com/the-full-remote-company/finance-manager/settings/environments)
and in the password manager. Then:

| Key | What else to do |
|---|---|
| `VERCEL_TOKEN` | Nothing. When it expires, only releases stop, the app stays online. Delete the old one at [Vercel](https://vercel.com/account/tokens) |
| `DATABASE_URL_OWNER` | Reset the password of the owner role at Neon first. Afterwards run `pnpm backup:install` on the Mac with the new address, otherwise the daily copies stop |
| `APP_DB_PASSWORD` | Start a release. **The app has no database from the database step until the upload**, about a minute, and until the next successful release if this one fails. Going back to the version before does not work either, because it knows only the old password |

If a key was visible to somebody else, replace it at once.

## Release

1. At GitHub: [Actions, "Release to production"](https://github.com/the-full-remote-company/finance-manager/actions/workflows/release.yml),
   "Run workflow", branch `main`.
2. Wait for the green check. The summary of the run shows which version is online.

The action takes the latest `main`. It stops before it changes anything if

| Message | What to do |
|---|---|
| A required check is not green | Wait for it. If it has failed, open it and read why. "Re-run failed jobs" helps when the cause was not the code |
| The run does not belong to the latest `main` | Start a new release. "Re-run" of an old one never works after a merge |
| Registration should be open | See "Open the app for others" |

If it stops later, its summary says whether the previous version is still online. A failed database change
is undone completely, and the previous version stays online.

The log of the action is public. It shows the address of the app and the name of the Vercel account, but
no key and no data.

### Go back to the previous version

At Vercel, open the project `finance-manager` and click "Instant Rollback" on the production deployment.
Or in the Terminal, with the address that the summary of the failed release shows:

```bash
pnpm run vercel login
pnpm run vercel link --project finance-manager
pnpm run vercel rollback <address of the previous deployment>
```

- On the free plan, Vercel can only go back **one** version.
- **Changes of the database are not undone.** That is why they may only add at first
  ([README, "Database changes"](../README.md#database-changes)).
- After going back, Vercel keeps the old version until a new one is chosen. The next release does this by
  itself.

## Accounts

Registration is closed online, so accounts are made with a command:

```bash
pnpm account:create
```

It asks for the address of the database with the role `app`. Take `DATABASE_URL_OWNER` and replace the
part between `//` and `@` by `app:` and the value of `APP_DB_PASSWORD`. Prepare it in the password
manager, not in a file.

### Forgotten password

```bash
pnpm account:set-password
```

It asks for the same address, the e-mail address and the new password. All devices are signed out. After
10 wrong attempts, signing in is blocked for 15 minutes, also with the new password.

## Copies

The database at Neon can only go back 6 hours. So the Mac fetches a copy once a day and encrypts it before
it is written to the disk.

### Set up

Needs Docker and [`age`](https://github.com/FiloSottile/age). The disk of the Mac should be encrypted
(FileVault).

1. Install `age`:

   ```bash
   brew install age
   ```

2. Create the two keys. Save both lines in the password manager, then close the window of the Terminal.
   They are not saved anywhere else.

   ```bash
   age-keygen
   ```

3. Set up the daily copy. It asks for `DATABASE_URL_OWNER` and for the **public** key (`age1...`), and
   makes the first copy at once.

   ```bash
   pnpm backup:install
   ```

4. Restore this copy once (see below). Only then you know that the private key in the password manager fits.

### What happens every day

- macOS checks every hour, and after the login, whether the last copy is a day old. Then it makes a new one.
  If the Mac was asleep or off, this happens as soon as it is on again.
- **Docker has to be running.** In Docker Desktop, switch on "Start Docker Desktop when you sign in to your
  computer". The containers of the project do not have to run.
- Copies are deleted after **30 days**, but only after a new one was made. Nothing else keeps them longer:
  the folder is excluded from Time Machine.
- If the last copy is older than 7 days, macOS shows a notice once a day.

Copies are in `~/Library/Application Support/finance-manager/copies`. What the last attempt said is in
`last-attempt.log` in the folder above.

| Command | Effect |
|---|---|
| `pnpm backup:now` | Makes a copy at once |
| `pnpm backup:install` | Also for a new address, a new key, a new version of the script or a new Mac |
| `pnpm backup:uninstall` | Removes the daily copy and the address from the keychain. The copies stay, and nothing deletes them any more |

With a new pair of keys, the old copies still need the old private key. Keep it for 30 days.

### Restore a copy on the Mac

```bash
docker compose up -d db
pnpm backup:restore
```

It asks which copy, for the name of a new database and for the private key. Then it compares the number of
rows of every table with the copy. It never writes into the database `finance`, nor into one that is not
empty.

To look at the restored data, start the app with it and sign in with the account from online:

```bash
DATABASE_URL=postgres://app:app@localhost:5432/finance_restored pnpm --filter @finance/web dev
```

Afterwards delete it, because it is not encrypted:

```bash
docker exec finance-db dropdb -U owner finance_restored
```

### Bring a copy back online

For the case that the online database is lost or damaged. The damaged one stays untouched.

1. If the damage is less than 6 hours old, try "Restore" at Neon first. It is faster and loses less.
2. Restore the copy on the Mac as above and look at it in the app.
3. At Neon, create a new, empty database in the same project, for example `finance2`, with the same owner.
   If the whole project is lost, create a new project: Frankfurt, PostgreSQL 17. In this case create the role
   `app` first, with the two `psql` commands in the README under "Self-hosted".
4. Copy the address of the new database, with "Connection pooling" off. Then run the following. The first
   line waits for the address and does not show it.

   ```bash
   read -rs DATABASE_URL_OWNER && export DATABASE_URL_OWNER
   docker exec finance-db pg_dump -U owner --format=custom --no-owner finance_restored |
     docker run --rm -i -e DATABASE_URL_OWNER postgres:17-alpine sh -c \
       'pg_restore --no-owner --single-transaction --exit-on-error -d "$DATABASE_URL_OWNER"'
   unset DATABASE_URL_OWNER
   ```

5. Put the new address into the GitHub environment as `DATABASE_URL_OWNER` and start a release. It connects
   the app with the new database.
6. Run `pnpm backup:install` with the new address, and delete the restored database on the Mac.

## Open the app for others

Hosting at Vercel and Neon is only allowed while the owner's household alone uses the app
([decision record 0016](../decisions/0016-household-exception.md)). So the release stops if registration
should be open.

1. Settle the five points of decision record 0016.
2. In a pull request, set every point in `decisions/household-exception.json` to `"settled": true` and enter
   the file that proves it as `record`. Then set `inForce` to `false`, and note the end in the decision record.
3. After the merge, add the **variable** `REGISTRATION_OPEN` with the value `true` to the GitHub environment
   `production`, and start a release.

To close registration again, delete the variable and start a release. A change at Vercel has no effect.
