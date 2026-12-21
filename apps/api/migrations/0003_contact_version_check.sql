-- A contact's version starts at 1 and only goes up. 0 or below is a bug, so refuse it here too.
ALTER TABLE contacts ADD CONSTRAINT contacts_version_check CHECK (version >= 1);
