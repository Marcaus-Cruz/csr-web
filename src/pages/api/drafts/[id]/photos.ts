import type { APIRoute } from "astro";
import { addDraftPhoto, draftFolder, getDraft, isPhotoStage, photoStageOf } from "@/lib/drafts";
import { PHOTO_BUCKET, photoUrl } from "@/lib/supabase";

const FIELD_NAMES = Object.freeze({ stage: "stage", photo: "photo", path: "path" });

/** Adds one photo to a draft at a stage. The form shrinks photos first and sends them one at a time. */
export const POST: APIRoute = async ({ locals, params, request }) => {
  const { supabase, user } = locals;
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });

  const draft = await getDraft(supabase, params.id ?? "");
  if (!draft) return Response.json({ error: "That draft is gone" }, { status: 404 });

  const form = await request.formData().catch(() => null);
  const stage = form?.get(FIELD_NAMES.stage);
  const photo = form?.get(FIELD_NAMES.photo);
  if (!isPhotoStage(stage)) return Response.json({ error: "Pick a photo stage" }, { status: 400 });
  if (!(photo instanceof File) || photo.size === 0) return Response.json({ error: "Add a photo" }, { status: 400 });

  const result = await addDraftPhoto(supabase, user.id, draft.id, stage, photo);
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ path: result.path, stage, url: photoUrl(supabase, result.path) }, { status: 201 });
};

/** Removes one photo from a draft. Only paths inside this draft's folder are accepted. */
export const DELETE: APIRoute = async ({ locals, params, request }) => {
  const { supabase, user } = locals;
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });

  const draft = await getDraft(supabase, params.id ?? "");
  if (!draft) return Response.json({ error: "That draft is gone" }, { status: 404 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const path = body?.[FIELD_NAMES.path];
  const folder = `${draftFolder(user.id, draft.id)}/`;
  const fileName = typeof path === "string" && path.startsWith(folder) ? path.slice(folder.length) : "";
  const isThisDraftsPhoto = !fileName.includes("/") && photoStageOf(fileName) !== null;
  if (!isThisDraftsPhoto) return Response.json({ error: "That photo isn't in this draft" }, { status: 400 });

  const { error } = await supabase.storage.from(PHOTO_BUCKET).remove([`${folder}${fileName}`]);
  if (error) return Response.json({ error: "Couldn't remove that photo" }, { status: 500 });
  return new Response(null, { status: 204 });
};
