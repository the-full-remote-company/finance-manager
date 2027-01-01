# Processors

Companies that process data for this app, with their purpose and location (constitution, Article
VIII). A new one is added here **before** it receives personal data.

State of 2027-01-01. The first release has not taken place, so none of them has real data yet. The
hosting is allowed only for the owner's household
([decision record 0016](../decisions/0016-household-exception.md)).

| | Vercel | Neon | GitHub |
|---|---|---|---|
| **Company** | Vercel Inc., USA | Databricks, Inc., USA, with its company Neon, LLC | GitHub, Inc., part of Microsoft, USA |
| **Purpose** | Runs the app | Stores the database | Stores the code, runs the checks and the release |
| **Data of the users** | Everything that passes between the device and the app, including the password while signing in. Nothing of it is stored by the app there | Everything that is entered: names, e-mail address, accounts, categories, commitments, amounts. The password only as a hash. Hashed network addresses, and a log of security events | None |
| **Other data** | Log of requests: time, path with parameters, browser, status. Visible for one hour on the free plan | Technical data of the operation | The keys for Vercel and the database, encrypted, in the environment `production`. Whoever has them can reach the data |
| **Location** | Server functions in Frankfurt (`fra1`). Requests are accepted near the device. Logs and uploaded builds can be in the USA | Database in Frankfurt (AWS `eu-central-1`). Partners and support can be outside the EU | USA and other countries |
| **Contract** | The [Data Processing Addendum](https://vercel.com/legal/dpa) names only the plans "Pro" and "Enterprise", not the free one | [Terms](https://neon.com/dpa) and the [addendum of Databricks](https://www.databricks.com/legal/databricks-data-processing-addendum). Whether it covers the free plan was not clarified | Not needed, no data of the users |
| **Partners** | <https://security.vercel.com> | <https://www.databricks.com/legal/databricks-subprocessors> | Not relevant |

## Not processors

- **The owner's Mac** keeps the encrypted daily copies of the database. It belongs to the household.
- **E-mail**: none is sent online. A provider has to be added here before registration is opened.

## Deletion

Who deletes their account in the app also deletes their data in the database at once. The log of
security events stays, with internal numbers and hashed network addresses, but without names, e-mail
addresses or amounts. Hashes of the e-mail and network addresses from sign-in attempts also stay, because
nothing deletes them yet.

The deleted data itself still exists for a limited time:

| Where | How long |
|---|---|
| History of the database at Neon | 6 hours |
| Encrypted copies on the owner's Mac | 30 days. Old copies are only deleted after a new one was made, so longer if the Mac is off |

## Sources

Pages of the providers, read on 2027-01-01: [Vercel, free plan](https://vercel.com/docs/plans/hobby),
[Vercel, logs](https://vercel.com/docs/logs/runtime),
[Neon, data in the EU](https://neon.com/faqs/keep-postgres-data-eu-neon), and the contracts above.
The regions were also measured in the trial
([verification of feature 012](../specs/012-hosting/verification.md)).
