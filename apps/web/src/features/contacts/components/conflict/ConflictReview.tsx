import { type ContactField, ErrorCode } from "@roster/shared";
import { useQueryClient } from "@tanstack/react-query";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { RequestError } from "@/api/client";
import { queryKeys } from "@/api/queryKeys";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { useSession } from "@/features/auth/hooks/useSession";
import { useOnline } from "@/hooks/useOnline";
import { ConflictChoice } from "./ConflictChoice";
import { ContactConflictError } from "@/features/contacts/api";
import {
  changedLabels,
  EMAIL_TAKEN_TEXT,
  FIELD_LABELS,
} from "@/features/contacts/utils/contactFormValues";
import { useUpdateContact } from "@/features/contacts/hooks/useUpdateContact";
import {
  type ConflictState,
  checkValue,
  conflictCopy,
  mergeContact,
  mergedChanges,
  mergedToast,
  type Pick,
  pickValue,
  withChanges,
} from "@/features/contacts/utils/mergeContact";
import { type Failure, SaveFailureBanner } from "../edit/SaveFailureBanner";
import { SignedOutBanner } from "../edit/SignedOutBanner";

/** The standalone email field's error: the server's, or the form's rules. */
function emailFixProblem(fix: Pick | undefined, taken: boolean): string {
  if (taken) return EMAIL_TAKEN_TEXT;
  if (fix?.kind !== "custom") return "";
  const checked = checkValue("email", fix.text);
  return checked.ok ? "" : checked.message;
}

type Picks = Partial<Record<ContactField, Pick>>;

/**
 * The review that replaces the form after a 412 (R11). Nothing was saved. Each
 * field is sorted three ways (see `mergeContact`): one-sided changes merge by
 * themselves, and each field both people changed asks for a choice. The draft
 * is never dropped except by "Discard my edits", which asks first. A second
 * 412 starts the same review again, from the latest contact.
 */
export function ConflictReview({
  state,
  onConflict,
  onSaved,
  onDiscard,
}: {
  state: ConflictState;
  /** Another 412 while saving the merge: review again. */
  onConflict: (next: ConflictState) => void;
  /** The merge saved: the toast text. */
  onSaved: (message: string) => void;
  onDiscard: () => void;
}) {
  const { base, mine, theirs } = state;
  const { current, changes } = theirs;
  const queryClient = useQueryClient();
  const session = useSession();
  const online = useOnline();
  const update = useUpdateContact(current);
  const [picks, setPicks] = useState<Picks>({});
  const [fixEmail, setFixEmail] = useState(false);
  const [emailTaken, setEmailTaken] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const banner = useRef<HTMLDivElement>(null);

  const merge = mergeContact(base, mine, current, changes);
  const meId = session.data?.id ?? "";
  const copy = conflictCopy(changes, meId, merge.contested.length > 0);
  const contestedEmail = merge.contested.some((c) => c.field === "email");
  const emailFix = fixEmail && !contestedEmail ? picks.email : undefined;
  const answers = merge.contested.map((c) => {
    const pick = picks[c.field];
    return pick ? pickValue(c, pick) : null;
  });
  const resolved = answers.filter((answer) => answer?.ok).length;
  const emailFixValid =
    !emailFix ||
    (emailFix.kind === "custom" && checkValue("email", emailFix.text).ok);
  const canSave =
    resolved === merge.contested.length &&
    emailFixValid &&
    !emailTaken &&
    !update.isPending &&
    online;
  const signedOut = session.data === null;
  const progress = `${resolved} of ${merge.contested.length} resolved`;
  const barWidth = `${(resolved / Math.max(merge.contested.length, 1)) * 100}%`;
  const mineLabels = changedLabels(merge.mine);
  const emailFixError = emailFixProblem(emailFix, emailTaken);
  const saveText = update.isPending ? "Saving…" : "Save merged contact";

  // The banner takes focus when it appears, and `role="alert"` announces it.
  useEffect(() => {
    banner.current?.focus();
  }, []);

  function pickFor(field: ContactField) {
    return function onPick(pick: Pick) {
      setPicks((all) => ({ ...all, [field]: pick }));
      if (field === "email") setEmailTaken(false);
    };
  }

  function onEmailFix(event: ChangeEvent<HTMLInputElement>) {
    setEmailTaken(false);
    setPicks((all) => ({
      ...all,
      email: { kind: "custom", text: event.target.value },
    }));
  }

  function otherName(by: { id: string; name: string } | null) {
    if (!by) return "The other edit";
    return by.id === meId ? "Your edit in another tab" : `${by.name}’s edit`;
  }

  function sendableValues() {
    const values: Partial<Record<ContactField, string | null>> = {};
    merge.contested.forEach((contested, index) => {
      const answer = answers[index];
      if (answer?.ok) values[contested.field] = answer.value;
    });
    if (emailFix?.kind === "custom") {
      const answer = checkValue("email", emailFix.text);
      if (answer.ok) values.email = answer.value;
    }
    return values;
  }

  async function save() {
    // The rule lives here, not only on the button: Try again calls this too.
    if (!canSave) return;
    setFailure(null);
    const toSend = mergedChanges(merge, current, sendableValues());
    try {
      await update.mutateAsync(toSend);
      onSaved(mergedToast(merge.kept));
    } catch (error) {
      if (!(error instanceof RequestError)) throw error;
      showFailure(error, toSend);
    }
  }

  function showFailure(
    error: RequestError,
    toSend: ReturnType<typeof mergedChanges>,
  ) {
    switch (error.code) {
      case ErrorCode.EMAIL_TAKEN: {
        // Back on the email field, with the text that was refused.
        const text = toSend.email ?? current.email ?? "";
        setPicks((all) => ({ ...all, email: { kind: "custom", text } }));
        setFixEmail(true);
        setEmailTaken(true);
        return;
      }
      case ErrorCode.UNAUTHENTICATED:
        void queryClient.invalidateQueries({ queryKey: queryKeys.session });
        return;
      case ErrorCode.VERSION_CONFLICT:
        if (!(error instanceof ContactConflictError)) break;
        onConflict({
          base: current,
          mine: withChanges(current, toSend),
          theirs: error.conflict,
        });
        return;
    }
    setFailure(error.status === 0 ? "network" : "server");
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex flex-col gap-4 p-5">
        <h2 className="text-lg font-semibold">Review changes</h2>
        <div ref={banner} tabIndex={-1} className="focus:outline-none">
          <Banner tone="warning">
            <p className="font-medium">{copy.title}</p>
            <p>{copy.body}</p>
          </Banner>
        </div>
        {signedOut && <SignedOutBanner />}
        {failure && (
          <SaveFailureBanner
            failure={failure}
            onRetry={save}
            retryDisabled={!canSave}
          />
        )}

        {merge.contested.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <p className="text-small text-text-muted">{progress}</p>
            <div
              aria-hidden="true"
              className="h-1 rounded-full bg-border-subtle"
            >
              <div
                className="h-1 rounded-full bg-accent-default"
                style={{ width: barWidth }}
              />
            </div>
          </div>
        )}

        {/* Choices are frozen while a save is in flight, so what is sent is
            what is on screen. `contents` keeps the column's gaps. */}
        <fieldset disabled={update.isPending} className="contents">
          {merge.contested.map((contested) => (
            <ConflictChoice
              key={contested.field}
              contested={contested}
              pick={picks[contested.field]}
              otherName={otherName(contested.by)}
              taken={emailTaken && contested.field === "email"}
              onPick={pickFor(contested.field)}
            />
          ))}

          {fixEmail && !contestedEmail && (
            <TextField
              label={FIELD_LABELS.email}
              type="email"
              value={emailFix?.kind === "custom" ? emailFix.text : ""}
              onChange={onEmailFix}
              error={emailFixError}
            />
          )}
        </fieldset>

        {merge.kept.map((kept) => (
          <p key={kept.field} className="text-success-fg wrap-anywhere">
            Kept {kept.by?.name ?? "the other person"}’s new{" "}
            {FIELD_LABELS[kept.field].toLowerCase()}: {kept.value ?? "blank"}.
            You didn’t change it.
          </p>
        ))}
        {mineLabels && merge.contested.length === 0 && (
          <p className="text-text-muted">Your changes to {mineLabels} stay.</p>
        )}
      </div>
      <div className="sticky bottom-0 mt-auto flex items-center justify-between gap-2 border-t border-border-subtle bg-surface-default px-5 py-3">
        <Button disabled={update.isPending} onClick={onDiscard}>
          Discard my edits
        </Button>
        <Button variant="primary" disabled={!canSave} onClick={save}>
          {saveText}
        </Button>
      </div>
    </div>
  );
}
