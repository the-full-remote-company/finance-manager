"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useId, useState, type SubmitEvent } from "react";
import { toAppClientError, trpc } from "../../../../lib/trpc/browser.js";
import { useRequireSession } from "../../../../lib/use-require-session.js";

/**
 * T148 / T149: data-rights screen. FR-040 (export), FR-041 (deletion),
 * FR-035e (cache purge on deletion, same path as T102 sign-out).
 *
 * Export: calls dataRights.export and triggers a JSON download in the browser.
 * The export is a GET and is explicitly excluded from the service-worker cache
 * (a cached copy of the entire workspace is precisely the data ADR 0006's
 * purge exists to remove).
 *
 * Delete account: re-authenticates with the user's password, requires the
 * literal confirmation "DELETE", then deletes the workspace and purges all
 * device caches before redirecting to /sign-in.
 */
export default function DataRightsPage() {
  const ready = useRequireSession();
  const router = useRouter();
  const t = useTranslations("settings.data");
  const tCommon = useTranslations("common");

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const passwordId = useId();
  const confirmationId = useId();

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    try {
      const data = await trpc.dataRights.export.query();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `finanzplaner-export-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError(t("errors.generic"));
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation !== "DELETE") {
      setDeleteError(t("deleteConfirmationError"));
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await trpc.dataRights.deleteAccount.mutate({ password, confirmation: "DELETE" });
      // T149: purge every cache so no personal data remains on the device
      // (FR-035e). Same path as sign-out in T102.
      if (typeof caches !== "undefined") {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      router.push("/sign-in");
    } catch (error) {
      const appError = toAppClientError(error);
      switch (appError?.appCode) {
        case "OFFLINE_READ_ONLY":
          setDeleteError(tCommon("offlineReadOnly"));
          break;
        case "AUTH_FAILED":
          setDeleteError(t("errors.authFailed"));
          break;
        case "RATE_LIMITED":
          setDeleteError(t("errors.rateLimited"));
          break;
        default:
          setDeleteError(t("errors.generic"));
      }
    } finally {
      setDeleting(false);
    }
  }

  if (!ready) return null;

  return (
    <section>
      <h1>{t("title")}</h1>

      <section aria-labelledby="export-heading">
        <h2 id="export-heading">{t("exportTitle")}</h2>
        <p>{t("exportDescription")}</p>
        {exportError !== null && <p role="alert">{exportError}</p>}
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            void handleExport();
          }}
          disabled={exporting}
        >
          {exporting ? t("exporting") : t("exportSubmit")}
        </button>
      </section>

      <section aria-labelledby="delete-heading">
        <h2 id="delete-heading">{t("deleteTitle")}</h2>
        <p>{t("deleteWarning")}</p>
        <form onSubmit={(event) => void handleDelete(event)} noValidate>
          <div className="field">
            <label htmlFor={passwordId}>{t("deletePasswordLabel")}</label>
            <input
              id={passwordId}
              type="password"
              value={password}
              required
              onChange={(event) => {
                setPassword(event.target.value);
              }}
            />
          </div>
          <div className="field">
            <label htmlFor={confirmationId}>{t("deleteConfirmationLabel")}</label>
            <input
              id={confirmationId}
              type="text"
              value={confirmation}
              required
              onChange={(event) => {
                setConfirmation(event.target.value);
              }}
            />
          </div>
          {deleteError !== null && <p role="alert">{deleteError}</p>}
          <button
            type="submit"
            className="btn btn--primary btn--block max-lg:mt-2"
            disabled={deleting}
          >
            {deleting ? t("deleting") : t("deleteSubmit")}
          </button>
        </form>
      </section>
    </section>
  );
}
