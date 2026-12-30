# Quickstart: how to prove that it works

1. Merge a small change into `main`. The online app does not change.
2. At GitHub: "Actions", "Release to production", "Run workflow". The change is online within 15 minutes.
3. Open the address on a phone without WLAN. There is no link to register. `/register` says that registration is closed.
4. Set the flag to open and start the release. It stops and lists the five points. Set it back.
5. Run `pnpm account:create`, sign in and see an empty overview.
6. Make a copy, restore it with `pnpm backup:restore` and compare the amounts of three months.
