// Runs of activity (M13 U5): entries one after another by the same person, of the same kind (and project, in a feed
// of several), read as one line: "Võ Tổ Trưởng · Nộp chấm công tổ sắt ngày 19/12 · và 12 mục cùng loại". Comments
// stay one by one: each says something of its own.
const COMMENT = "Bình luận";

export const typeOf = (entry) => entry.type ?? entry.activity_type ?? "";

/** Entries (newest first) → [{id, key, actor, actor_name, type, first, entries, count}], in the same order. */
export function groupRuns(entries, { byProject = false } = {}) {
  const runs = [];
  for (const entry of entries || []) {
    const type = typeOf(entry);
    const key = type === COMMENT
      ? `entry:${entry.name}`
      : [entry.actor, type, byProject ? entry.project : ""].join("\u0000");
    const last = runs[runs.length - 1];
    if (last && last.key === key) {
      last.entries.push(entry);
      last.count += 1;
    } else {
      runs.push({ id: String(entry.name), key, actor: entry.actor, actor_name: entry.actor_name || entry.actor, type,
        first: entry, entries: [entry], count: 1 });
    }
  }
  return runs;
}
