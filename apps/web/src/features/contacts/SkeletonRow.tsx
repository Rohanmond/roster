/** One grey bar. Same height everywhere, so only widths tell columns apart. */
function Bar({ width }: { width: string }) {
  return <span className={`block h-2 rounded-full bg-state-hover ${width}`} />;
}

/**
 * Static placeholders shaped like the real row, as in the Figma loading frame:
 * an avatar and name, short and long text, two tag pills, the date on the
 * right. They do not animate. The table is aria-busy, so screen readers skip
 * them.
 */
export function SkeletonRow({ compact }: { compact: boolean }) {
  return (
    <tr aria-hidden="true" className="h-10 border-b border-border-subtle">
      <td className="w-10 pl-4">
        <span className="block size-4 rounded bg-state-hover" />
      </td>
      <td className="px-4">
        <span className="flex items-center gap-2">
          <span className="size-7 shrink-0 rounded-full bg-state-hover" />
          <Bar width="w-28" />
        </span>
      </td>
      <td className="px-4">
        <Bar width="w-20" />
      </td>
      {!compact && (
        <td className="px-4">
          <Bar width="w-36" />
        </td>
      )}
      {!compact && (
        <td className="px-4">
          <Bar width="w-24" />
        </td>
      )}
      <td className="px-4">
        <span className="flex gap-1.5">
          <span className="h-5 w-14 rounded bg-state-hover" />
          <span className="h-5 w-9 rounded bg-state-hover" />
        </span>
      </td>
      <td className="px-4">
        <span className="flex justify-end">
          <Bar width="w-20" />
        </span>
      </td>
    </tr>
  );
}
