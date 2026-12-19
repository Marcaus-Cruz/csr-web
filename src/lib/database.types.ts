// Hand-written to match supabase/migrations. Regenerate with:
//   npx supabase gen types typescript --project-id <ref> > src/lib/database.types.ts
import type { StoredCategory } from "./review";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string; avatar_url: string | null; created_at: string };
        Insert: { id: string; display_name?: string; avatar_url?: string | null; created_at?: string };
        Update: { display_name?: string; avatar_url?: string | null };
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          author_id: string;
          slug: string;
          restaurant: string;
          sandwich: string;
          intro: string;
          remarks: string;
          categories: StoredCategory[];
          og_score: number;
          alt_score: number;
          hashtags: string[];
          photo_path: string | null;
          photos: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          author_id?: string;
          slug: string;
          restaurant: string;
          sandwich: string;
          intro?: string;
          remarks?: string;
          categories: StoredCategory[];
          og_score: number;
          alt_score: number;
          hashtags?: string[];
          photo_path?: string | null;
          photos?: string[];
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["reviews"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "reviews_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      review_drafts: {
        Row: {
          id: string;
          author_id: string;
          restaurant: string;
          sandwich: string;
          form: Json;
          step: number;
          hitlist_item_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          author_id?: string;
          restaurant?: string;
          sandwich?: string;
          form?: Json;
          step?: number;
          hitlist_item_id?: string | null;
        };
        Update: {
          restaurant?: string;
          sandwich?: string;
          form?: Json;
          step?: number;
          hitlist_item_id?: string | null;
        };
        Relationships: [];
      };
      hitlist_items: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          note: string;
          hit_at: string | null;
          review_id: string | null;
          created_at: string;
        };
        Insert: { id?: string; user_id?: string; name: string; note?: string; hit_at?: string | null; review_id?: string | null };
        Update: { name?: string; note?: string; hit_at?: string | null; review_id?: string | null };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type ReviewRow = Database["public"]["Tables"]["reviews"]["Row"];
export type DraftRow = Database["public"]["Tables"]["review_drafts"]["Row"];
export type HitlistRow = Database["public"]["Tables"]["hitlist_items"]["Row"];
