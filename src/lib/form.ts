/**
 * Reads the create-review form. Fields are named like
 *   cat.0.label, cat.0.r.1.label, cat.0.r.1.value, cat.0.r.1.emoji
 * so the form works without JavaScript and rows can be added client-side.
 * Blank categories and blank ratings are skipped, the way the old form ignored them.
 */
export function parseReviewForm(form: FormData) {
  const cats = new Map<number, { label: string; ratings: Map<number, { label: string; value: number; emoji: string }> }>();

  for (const [name, raw] of form.entries()) {
    if (typeof raw !== "string") continue;
    const m = /^cat\.(\d{1,2})\.(?:(label)|r\.(\d{1,2})\.(label|value|emoji))$/.exec(name);
    if (!m) continue;
    const ci = Number(m[1]);
    const cat = cats.get(ci) ?? { label: "", ratings: new Map() };
    cats.set(ci, cat);
    if (m[2]) {
      cat.label = raw;
      continue;
    }
    const ri = Number(m[3]);
    const rating = cat.ratings.get(ri) ?? { label: "", value: 5, emoji: "" };
    cat.ratings.set(ri, rating);
    if (m[4] === "value") rating.value = Number(raw);
    else if (m[4] === "label") rating.label = raw;
    else rating.emoji = raw;
  }

  const categories = [...cats.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, c]) => ({
      label: c.label.trim(),
      ratings: [...c.ratings.entries()]
        .sort(([a], [b]) => a - b)
        .map(([, r]) => ({ ...r, label: r.label.trim() }))
        .filter((r) => r.label),
    }))
    .filter((c) => c.label && c.ratings.length);

  const str = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" ? v : "";
  };

  return {
    restaurant: str("restaurant"),
    sandwich: str("sandwich"),
    intro: str("intro"),
    remarks: str("remarks"),
    categories,
    hashtags: str("hashtags")
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean),
  };
}
