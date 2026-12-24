CREATE TABLE researchers (
  owner TEXT PRIMARY KEY NOT NULL,
  handle TEXT UNIQUE NOT NULL,
  proof TEXT NOT NULL,
  envelopes TEXT NOT NULL,
  revision TEXT NOT NULL,
  updated INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE revisions (
  revision TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL REFERENCES researchers(owner),
  saved INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX revision_history ON revisions(owner, saved DESC);
--> statement-breakpoint
CREATE TABLE shares (
  id TEXT PRIMARY KEY NOT NULL,
  sender TEXT NOT NULL REFERENCES researchers(owner),
  recipient TEXT NOT NULL REFERENCES researchers(owner),
  created INTEGER NOT NULL,
  entry TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX incoming ON shares(recipient, created DESC);
--> statement-breakpoint
CREATE INDEX outgoing ON shares(sender, created DESC);
