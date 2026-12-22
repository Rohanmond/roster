// Fails a pull request that neither adds a row to docs/ai-log.md nor says why
// it needs none. Reads the log's diff from stdin and the PR text from PR_BODY.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const COLUMNS = 6;
const MIN_REASON = 10;

/** A dated table row with every cell filled in. A `\|` inside a cell is text. */
function isLogRow(line) {
  const cells = line.split(/(?<!\\)\|/).slice(1, -1);
  return (
    /^\| \d{4}-\d{2}-\d{2} \|/.test(line) &&
    cells.length === COLUMNS &&
    cells.every((cell) => cell.trim() !== "")
  );
}

/** Rows added minus rows removed, so rewording an old row counts as none. */
function newRows(diff) {
  const count = (sign) =>
    diff
      .split("\n")
      .filter((line) => line.startsWith(sign) && isLogRow(line.slice(1)))
      .length;
  return count("+") - count("-");
}

/** The reason in "AI log: none - <reason>", outside any hidden comment. */
function reasonForNone(body) {
  const visible = body.replace(/<!--[\s\S]*?(?:-->|$)/g, "");
  const match = /^[ \t]*(?:[-*][ \t]+)?AI log:[ \t]*none[ \t]*[-–—:,][ \t]*(.*)$/im.exec(
    visible,
  );
  return match?.[1].trim() ?? "";
}

export function aiLogIsCovered({ diff, body }) {
  return newRows(diff) > 0 || reasonForNone(body).length >= MIN_REASON;
}

function main() {
  const diff = readFileSync(0, "utf8");
  const body = process.env["PR_BODY"] ?? "";
  if (aiLogIsCovered({ diff, body })) {
    console.log("The AI log is covered.");
    return;
  }
  console.log(
    "::error title=AI log::Add a row to docs/ai-log.md for each AI suggestion that was changed or rejected. " +
      'If there were none, write "AI log: none - <reason>" on its own line in the PR description.',
  );
  process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
