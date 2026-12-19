/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL: string;
  readonly PUBLIC_SUPABASE_PUBLISHABLE_KEY: string;
}

declare namespace App {
  interface Locals {
    supabase: import("./lib/supabase").Supabase;
    user: { id: string; email: string | null; name: string } | null;
  }
}
