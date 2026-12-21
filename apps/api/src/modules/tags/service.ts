import {
  ActivityType,
  ErrorCode,
  type AddTagInput,
  type BulkAssignInput,
  type BulkAssignResult,
  type ContactDetail,
  type CurrentUser,
  type TagRef,
  type WorkspaceTag,
} from "@roster/shared";
import type { Db } from "../../db/connection.js";
import { AppError } from "../../errors.js";
import { insertActivity, insertTagAddedMany } from "../activity/repository.js";
import { contactExists, findContactById } from "../contacts/repository.js";
import {
  attachTag,
  attachTagMany,
  detachTag,
  existingContactIds,
  findOrCreateTag,
  findTagById,
  listTags,
} from "./repository.js";

export function getTags(db: Db, accountId: string): Promise<WorkspaceTag[]> {
  return listTags(db, accountId);
}

/** An existing tag by id, or a tag found or created by name. */
async function resolveTag(
  db: Db,
  accountId: string,
  input: { tagId?: string; name?: string },
): Promise<TagRef> {
  if (input.tagId) {
    const tag = await findTagById(db, accountId, input.tagId);
    if (!tag) {
      throw new AppError(
        ErrorCode.VALIDATION_FAILED,
        "Check the highlighted fields.",
        {
          tagId: "That tag no longer exists.",
        },
      );
    }
    return tag;
  }
  return findOrCreateTag(db, accountId, input.name!);
}

const noContact = () => new AppError(ErrorCode.NOT_FOUND, "No such contact.");

/** Tag changes never touch the contact's version, so they never cause an edit conflict. */
export async function addTagToContact(
  db: Db,
  user: CurrentUser,
  contactId: string,
  input: AddTagInput,
): Promise<ContactDetail> {
  return db.transaction().execute(async (trx) => {
    if (!(await contactExists(trx, user.accountId, contactId)))
      throw noContact();
    const tag = await resolveTag(trx, user.accountId, input);

    // Only a row that was really added gets an activity record.
    if (await attachTag(trx, contactId, tag.id)) {
      await insertActivity(trx, {
        accountId: user.accountId,
        contactId,
        type: ActivityType.TAG_ADDED,
        payload: { tagId: tag.id, tagName: tag.name },
        contactVersion: null,
        actorId: user.id,
      });
    }
    return (await findContactById(trx, user.accountId, contactId))!;
  });
}

export async function removeTagFromContact(
  db: Db,
  user: CurrentUser,
  contactId: string,
  tagId: string,
): Promise<void> {
  await db.transaction().execute(async (trx) => {
    if (!(await contactExists(trx, user.accountId, contactId)))
      throw noContact();
    const tag = await findTagById(trx, user.accountId, tagId);
    if (!tag) throw new AppError(ErrorCode.NOT_FOUND, "No such tag.");

    // Removing a tag the contact does not have is a no-op, not an error.
    if (await detachTag(trx, contactId, tag.id)) {
      await insertActivity(trx, {
        accountId: user.accountId,
        contactId,
        type: ActivityType.TAG_REMOVED,
        payload: { tagId: tag.id, tagName: tag.name },
        contactVersion: null,
        actorId: user.id,
      });
    }
  });
}

export async function bulkAssignTag(
  db: Db,
  user: CurrentUser,
  input: BulkAssignInput,
): Promise<BulkAssignResult> {
  const contactIds = [...new Set(input.contactIds)];
  return db.transaction().execute(async (trx) => {
    // Find the contacts first. With none to tag, stop before resolveTag, which
    // would otherwise create a new tag by name that nothing uses.
    const found = await existingContactIds(trx, {
      accountId: user.accountId,
      contactIds,
    });
    if (found.length === 0) {
      return { applied: 0, alreadyTagged: 0, notFound: contactIds.length };
    }

    const tag = await resolveTag(trx, user.accountId, input);
    const added = await attachTagMany(trx, {
      contactIds: found,
      tagId: tag.id,
    });
    await insertTagAddedMany(trx, {
      accountId: user.accountId,
      contactIds: added,
      tag,
      actorId: user.id,
    });
    return {
      applied: added.length,
      alreadyTagged: found.length - added.length,
      notFound: contactIds.length - found.length,
    };
  });
}
