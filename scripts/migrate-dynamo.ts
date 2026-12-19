/**
 * One-off import of the old DynamoDB data into Supabase.
 *
 * 1. Export the old tables:
 *      aws dynamodb scan --table-name csr-reviews > reviews.json
 *      aws dynamodb scan --table-name csr-users > users.json
 * 2. Sign in to the new site once with Google, then copy your user id from
 *    Supabase > Authentication > Users.
 * 3. Run (the secret key bypasses row-level security, so keep it out of git):
 *      SUPABASE_URL=... SUPABASE_SECRET_KEY=... OWNER_ID=<your user id> \
 *        npm run migrate:dynamo -- reviews.json users.json
 *
 * Old reviews have no timestamps, so they are spaced one minute apart in file order.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { scoreReview } from "../src/lib/score.ts";
import { DEFAULT_HASHTAGS } from "../src/lib/review.ts";
import { randomSuffix, reviewSlug } from "../src/lib/slug.ts";

type Attr = { S?: string; N?: string; L?: Attr[]; M?: Record<string, Attr>; BOOL?: boolean; NULL?: boolean };

/** Turns DynamoDB's typed JSON ({ S: "x" }, { N: "1" }, ...) into plain values. */
function unmarshal(a: Attr): unknown {
  if (a.S !== undefined) return a.S;
  if (a.N !== undefined) return Number(a.N);
  if (a.BOOL !== undefined) return a.BOOL;
  if (a.L) return a.L.map(unmarshal);
  if (a.M) return Object.fromEntries(Object.entries(a.M).map(([k, v]) => [k, unmarshal(v)]));
  return null;
}

const items = (file: string) =>
  (JSON.parse(readFileSync(file, "utf8")) as { Items: Record<string, Attr>[] }).Items.map(
    (it) => unmarshal({ M: it }) as any,
  );

const [reviewsFile, usersFile] = process.argv.slice(2);
const { SUPABASE_URL, SUPABASE_SECRET_KEY, OWNER_ID } = process.env;
if (!reviewsFile || !SUPABASE_URL || !SUPABASE_SECRET_KEY || !OWNER_ID) {
  console.error("Usage: SUPABASE_URL=... SUPABASE_SECRET_KEY=... OWNER_ID=... npm run migrate:dynamo -- reviews.json [users.json]");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const start = Date.now() - 60_000 * 1000;
let imported = 0;

for (const [i, old] of items(reviewsFile).entries()) {
  const categories = (old.categories ?? [...(old.mainCategories ?? []), ...(old.extraCategories ?? [])])
    .map((c: any) => ({
      label: String(c.text ?? "").trim(),
      ratings: (c.ratings ?? [])
        .filter((r: any) => String(r.text ?? "").trim())
        .map((r: any) => ({
          label: String(r.text).trim().slice(0, 40),
          value: Math.min(10, Math.max(0, Math.round(Number(r.value) * 2) / 2 || 0)),
          emoji: String(r.emoji ?? "").slice(0, 16),
        })),
    }))
    .filter((c: any) => c.label && c.ratings.length);
  if (!categories.length) {
    console.warn(`Skipping ${old.id}: no ratings`);
    continue;
  }
  const scored = scoreReview(categories);
  const hashtags = [...new Set([...(old.hashtags ?? []), ...DEFAULT_HASHTAGS])]
    .map((t: string) => t.replace(/^#+/, "").toLowerCase())
    .filter((t: string) => /^[a-z0-9_]{1,50}$/.test(t));

  let slug = reviewSlug(old.restName ?? "", old.sandName ?? "");
  for (let attempt = 0; attempt < 4; attempt++) {
    const { error } = await supabase.from("reviews").insert({
      author_id: OWNER_ID,
      slug,
      restaurant: String(old.restName ?? "").slice(0, 80),
      sandwich: String(old.sandName ?? "").slice(0, 80),
      intro: String(old.intro ?? ""),
      remarks: String(old.remarks ?? ""),
      categories: scored.categories,
      og_score: scored.ogScore,
      alt_score: scored.altScore,
      hashtags,
      created_at: new Date(start + i * 60_000).toISOString(),
    });
    if (!error) {
      imported++;
      console.log(`Imported /r/${slug}`);
      break;
    }
    if (error.code !== "23505") {
      console.error(`Failed ${old.id}:`, error.message);
      break;
    }
    slug = reviewSlug(old.restName ?? "", old.sandName ?? "", randomSuffix());
  }
}

if (usersFile) {
  const names = new Set<string>();
  for (const user of items(usersFile)) for (const hit of user.hitlist ?? []) names.add(String(hit.name ?? "").trim());
  let added = 0;
  for (const name of [...names].filter(Boolean)) {
    const { error } = await supabase.from("hitlist_items").insert({ user_id: OWNER_ID, name: name.slice(0, 80) });
    if (!error) added++;
    else if (error.code !== "23505") console.error(`Hitlist item "${name}" failed:`, error.message);
  }
  console.log(`Imported ${added} hitlist items`);
}

console.log(`Done: ${imported} reviews imported.`);
