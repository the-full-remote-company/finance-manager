# Setup

This is the final setup, done once. The trial uses it too, in a separate database that is deleted afterwards.
About 15 minutes. Do not add a payment method anywhere, and do not send any key in a chat.
Keep every key in your password manager.

## 1. Neon

1. Create an account at <https://console.neon.tech> on the Free plan.
2. "New Project": name `finance-manager`, region **AWS Europe (Frankfurt)**, Postgres version **17**. Leave the other services off.
3. Click "Connect", turn **Connection pooling off**, and copy the address. It starts with `postgresql://` and must not contain `-pooler`.

## 2. Vercel

1. Create an account at <https://vercel.com/signup> on the **Hobby** plan. Do not connect the repository and do not import a project.
2. Open <https://vercel.com/account/tokens> and create a token: name `finance-manager-release`, scope your own team with "All Projects", and the longest expiration that has an end date. When it expires, releases stop until you enter a new token. The app stays online.
3. Copy the token. Vercel shows it only once.

## 3. A password for the database role of the app

Run this in the Terminal on your Mac and keep the result:

```bash
openssl rand -hex 24
```

## 4. GitHub

1. Open the [environments of the repository](https://github.com/the-full-remote-company/finance-manager/settings/environments) and create one with the name `production`.
2. Under "Deployment branches and tags", choose "Selected branches and tags" and add two branches: `main` and `feature/012-hosting`. Type the names if they are not offered.
3. Add three **environment secrets**, not variables:

| Name | Value |
|---|---|
| `DATABASE_URL_OWNER` | the address from step 1 |
| `VERCEL_TOKEN` | the token from step 2 |
| `APP_DB_PASSWORD` | the result from step 3 |

## 5. Rule for feature branches

1. Open the [rulesets of the repository](https://github.com/the-full-remote-company/finance-manager/settings/rules).
2. "New ruleset", "Import a ruleset", choose the file `feature-branches-ruleset.json`, then "Create".

It applies the 12 checks and the need for a pull request to every branch that starts with `feature/`.

## After the trial

In the environment `production`, remove the branch `feature/012-hosting`, so that only `main` is left.
You get a message when it is time. Everything else stays.
