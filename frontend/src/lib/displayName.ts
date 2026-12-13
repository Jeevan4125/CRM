export function getDisplayName(firstName?: string | null, lastName?: string | null): string {
  const first = firstName?.trim() ?? "";
  const last = lastName?.trim() ?? "";

  if (!first) return last;
  if (!last || first.toLowerCase() === last.toLowerCase()) return first;
  return `${first} ${last}`;
}
