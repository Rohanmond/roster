import { zodResolver } from "@hookform/resolvers/zod";
import {
  CONTACT_FIELDS,
  type ContactDetail,
  contactFormSchema,
  ErrorCode,
} from "@roster/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  type Resolver,
  useController,
  useForm,
  useWatch,
} from "react-hook-form";
import { useBlocker, useLocation } from "react-router";
import { RequestError } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { useSession } from "@/features/auth/hooks/useSession";
import { showServerFieldErrors } from "@/features/auth/serverErrors";
import { useOnline } from "@/hooks/useOnline";
import { useToast } from "@/hooks/useToast";
import { useReportUnsavedEdits } from "@/hooks/useUnsavedEdits";
import { RoutePath } from "@/routePaths";
import {
  changedFields,
  changedLabels,
  type ContactFormValues,
  toFormValues,
} from "./contactFormValues";
import { CompanyCombobox } from "./CompanyCombobox";
import { DiscardDialog } from "./DiscardDialog";
import { fullName } from "./format";
import { useUpdateContact } from "./hooks/useUpdateContact";

/** The design spec's wording for a taken email. */
const EMAIL_TAKEN_TEXT = "Another contact already uses this email";
const SIGNED_OUT_TEXT =
  "You’ve been signed out. Your edits are still here. Sign in again, then save.";

type Failure = "network" | "server" | "conflict";

const failureText: Record<Failure, string> = {
  network: "Couldn’t save changes. Network error. Your edits are still here.",
  server:
    "Couldn’t save changes. Something went wrong on our side. Your edits are still here.",
  // Until the conflict review (PR 14) this says so and keeps the draft.
  conflict: "Someone else saved this contact first. Your edits are still here.",
};

/**
 * Edits one contact in place (R8, R9, R10, R18). Only fields that changed are
 * sent. The form never closes on a failure, so a draft is never lost, and any
 * way out with edits (Cancel, closing, another contact, a link, sign out,
 * Back) asks first. Reloading asks through the browser.
 */
export function ContactForm({
  contact,
  onClose,
}: {
  contact: ContactDetail;
  /** Leaves edit mode: after a save, or when the person drops their edits. */
  onClose: () => void;
}) {
  const { register, handleSubmit, setError, setFocus, control, formState } =
    useForm<ContactFormValues>({
      // The schema reads text and returns null for a blank field; the form
      // holds text throughout, so the types differ only on that.
      resolver: zodResolver(contactFormSchema) as Resolver<ContactFormValues>,
      defaultValues: toFormValues(contact),
      mode: "onTouched",
    });
  const { errors } = formState;
  const values = useWatch({ control });
  const company = useController({ name: "company", control });
  const update = useUpdateContact(contact);
  const queryClient = useQueryClient();
  const session = useSession();
  const online = useOnline();
  const toast = useToast();
  const { pathname, search } = useLocation();
  const [failure, setFailure] = useState<Failure | null>(null);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);

  const changes = changedFields(contact, {
    ...toFormValues(contact),
    ...values,
  });
  const hasEdits = Object.keys(changes).length > 0;
  const saving = update.isPending;
  const signedOut = session.data === null;
  const blocker = useBlocker(hasEdits);
  const asking = blocker.state === "blocked" || leaving !== null;
  const name = fullName(contact);
  const signInHref = `${RoutePath.signIn}?${new URLSearchParams({ redirect: pathname + search })}`;

  useReportUnsavedEdits(hasEdits, askToLeave);

  useEffect(() => {
    setFocus("firstName");
  }, [setFocus]);

  // Reloading or closing the tab: the browser asks, we can only allow it.
  useEffect(() => {
    if (!hasEdits) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasEdits]);

  function askToLeave(go: () => void) {
    setLeaving(() => go);
  }

  function cancel() {
    if (hasEdits) askToLeave(onClose);
    else onClose();
  }

  function keepEditing() {
    if (blocker.state === "blocked") blocker.reset();
    setLeaving(null);
  }

  function discard() {
    const go = leaving;
    setLeaving(null);
    if (blocker.state === "blocked") blocker.proceed();
    else go?.();
  }

  function showFailure(error: unknown) {
    if (!(error instanceof RequestError)) throw error;
    switch (error.code) {
      case ErrorCode.EMAIL_TAKEN:
        setError(
          "email",
          { type: ErrorCode.EMAIL_TAKEN, message: EMAIL_TAKEN_TEXT },
          { shouldFocus: true },
        );
        return;
      case ErrorCode.UNAUTHENTICATED:
        // The session entry turns null, which shows the signed-out banner.
        void queryClient.invalidateQueries({ queryKey: queryKeys.session });
        return;
      case ErrorCode.VERSION_CONFLICT:
        setFailure("conflict");
        return;
      case ErrorCode.VALIDATION_FAILED:
        if (
          showServerFieldErrors(
            setError,
            error.fieldErrors,
            CONTACT_FIELDS,
            true,
          )
        ) {
          return;
        }
        break;
    }
    setFailure(error.status === 0 ? "network" : "server");
  }

  const save = handleSubmit(async () => {
    setFailure(null);
    try {
      const saved = await update.mutateAsync(changes);
      toast(`${fullName(saved)} saved`);
      onClose();
    } catch (error) {
      showFailure(error);
    }
  });

  return (
    <form
      noValidate
      aria-label="Edit contact"
      onSubmit={save}
      className="flex min-h-full flex-col"
    >
      <div className="flex flex-col gap-4 p-5">
        {signedOut && (
          <Banner tone="warning">
            <p>{SIGNED_OUT_TEXT}</p>
            <a
              href={signInHref}
              target="_blank"
              rel="noreferrer"
              className="font-medium underline"
            >
              Sign in
            </a>
          </Banner>
        )}
        {failure && (
          <Banner>
            <p>{failureText[failure]}</p>
            <button
              type="button"
              className="font-medium underline"
              onClick={save}
            >
              Try again
            </button>
          </Banner>
        )}
        <TextField
          {...register("firstName")}
          label="First name"
          autoComplete="given-name"
          aria-required="true"
          error={errors.firstName?.message}
        />
        <TextField
          {...register("lastName")}
          label="Last name"
          autoComplete="family-name"
          error={errors.lastName?.message}
        />
        <TextField
          {...register("email")}
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
        />
        <TextField
          {...register("phone")}
          label="Phone"
          type="tel"
          autoComplete="tel"
          error={errors.phone?.message}
        />
        <CompanyCombobox {...company.field} error={errors.company?.message} />
      </div>
      <div className="sticky bottom-0 mt-auto flex items-center justify-end gap-2 border-t border-border-subtle bg-surface-default px-5 py-3">
        {!online && (
          <p className="mr-auto text-small text-text-muted">
            You’re offline. Saving is paused.
          </p>
        )}
        <Button disabled={saving} onClick={cancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={!hasEdits || saving || !online}
        >
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
      {asking && (
        <DiscardDialog
          changed={changedLabels(changes)}
          name={name}
          onKeep={keepEditing}
          onDiscard={discard}
        />
      )}
    </form>
  );
}
