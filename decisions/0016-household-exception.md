# 16. While only the owner's household uses the app, it may run at two US companies

Date: 2027-01-01

## Status

Accepted with the merge of the pull request that adds this record, which only the owner merges.
Specification 012 (FR-018, FR-020). Adds the section "Temporary exceptions" to the constitution
(version 1.1.0 → 1.2.0).

Whether the exception is in force is recorded in
[household-exception.json](household-exception.json), which the release action reads.

## Context

[Decision record 0015](0015-hosting-on-vercel-and-neon.md) puts the app on Vercel and the database on
Neon. Two articles of the constitution stand against this:

- **Article VIII**: "Data MUST be stored and processed in the EU."
- **Article VII** calls the free tier of Vercel "explicitly temporary", for the time of development.

The owner does not want to weaken the constitution. EU hosting stays the rule. So the articles
keep their wording, and this record allows one deviation that ends by itself.

## Decision

### What is allowed

Vercel and Neon may run the app and store its data, as decision record 0015 describes. Nothing else
deviates: every other rule of Articles VII and VIII applies in full, such as the self-hosted build,
export, deletion, clean logs and the [record of processors](../docs/processors.md).

### What does not stay in the EU

The database and the server functions run in Frankfurt. The rest does not, or not for certain:

1. **Both are US companies.** They are subject to US law, also for data that is stored in Frankfurt.
   Neon belongs to Databricks.
2. **Vercel accepts every request at the location closest to the device.** There it also runs
   `apps/web/proxy.ts`, which sets the security headers. The setting for Frankfurt does not apply to
   this part. It sees the whole request, passes it on and stores nothing. In Germany this is
   probably Frankfurt, but abroad it can be outside the EU.
3. **Vercel keeps its own log of the requests**, on the free plan for one hour: time, path with its
   parameters, browser, status. Vercel names the USA as the place where it mainly processes data.
4. **Vercel unpacks an uploaded build in the USA** (`iad1`). It contains code, no data of the
   household.
5. **Partners of Neon may process data outside the EU.** Neon names Grafana Labs in the USA, and
   support by companies of the Databricks group.

### Who it is for, and when it ends

It applies only while **the owner's household alone** uses the app, and the use is **not commercial**.

It ends when one of the two is no longer true, at the latest **before** the app is opened for others.
No new decision is needed for the end: the constitution then applies again without an exception.

### What has to be settled before the app is opened

1. Hosting that follows Article VIII, or a new decision about it.
2. A plan that allows the use. Vercel's free plan is only for personal or non-commercial use.
3. A provider for the confirmation e-mails, and e-mails that are sent reliably online.
4. A privacy policy and an imprint, after an examination of what the law requires.
5. A function for forgotten passwords.

### How it is enforced

- Registration is closed by a flag that is fixed in the build (FR-006).
- The release action reads `household-exception.json`. If registration should be open while `inForce`
  is `true`, it stops before anything changes and prints the five points (FR-020).
- To end the exception, every point gets `settled: true` and, in `record`, the path of the file that
  proves it. Then `inForce` becomes `false`. This happens in a pull request that the owner merges, and
  this record gets a note that the exception has ended.

The release action and the flag are built in later phases of specification 012. Nothing goes
online before both exist.

## Known gap: no contract for data processing with Vercel

Found while writing this record: Vercel's
[Data Processing Addendum](https://vercel.com/legal/dpa) names only customers on the plans "Pro" and
"Enterprise" (read on 2027-01-01). On the free plan there is probably no contract as Article 28 of the
GDPR requires it from a controller.

This record assumes that none is needed for now, because the GDPR does not apply to purely personal or
household activities (Article 2(2)(c)). **That is an assumption and not legal advice.** As soon as
others use the app it no longer holds, so the plan in point 2 has to include such a contract.

## Alternatives rejected

- **Changing the wording of Article VIII**, for example to "EU regions of any provider". It would
  weaken the rule for good, and for everybody who uses the app later.
- **Waiting with the deployment until an EU provider is paid for.** It follows the constitution without
  an exception, but the owner decided for costs of 0 €, and the data is that of their own household.
- **An exception with a fixed end date.** The risk depends on who uses the app, not on the time. A date
  would either end too early or be prolonged out of habit.
- **Only a sentence in the documentation.** Nobody would be stopped when opening the app.

## Migration plan

No existing code becomes invalid. Until the first release, the app runs only on the owner's computer.

## Consequences

- The financial data of the household is stored at a US company. The owner accepts this risk for the
  household.
- Every plan still checks Articles VII and VIII. A further deviation is not covered by this record.
- Opening the app later costs more than switching the flag: all five points come first.
