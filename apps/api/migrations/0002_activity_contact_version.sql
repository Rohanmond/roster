-- The activity row stores the contact's version after an edit, not a version of its own.
ALTER TABLE contact_activity RENAME COLUMN version TO contact_version;
