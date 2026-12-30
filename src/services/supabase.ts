import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  CreativeEntry,
  CreativeSubmission,
  TapeArticle,
  TapeProject,
  Talent,
  TalentApplication
} from '../types/content';

declare global {
  interface Window {
    TAPE_SUPABASE_URL?: string;
    TAPE_SUPABASE_ANON_KEY?: string;
  }
}

export type TapeTable = 'tape_talents' | 'tape_projects' | 'tape_articles';

let client: SupabaseClient | null = null;

export function getSupabaseClient() {
  if (client) return client;
  const url = window.TAPE_SUPABASE_URL;
  const key = window.TAPE_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return null;
  }

  client = createClient(url, key);
  return client;
}

export function configurationMessage() {
  if (!getSupabaseClient()) {
    return 'Les contenus partagés seront visibles dès que la connexion Supabase sera configurée.';
  }

  return 'Le catalogue n’est pas encore accessible. Vérifiez que le schéma de contenu TAPÉ CRÉER a été installé dans Supabase.';
}

export function siteMediaUrl(path: string | null | undefined) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return getSupabaseClient()?.storage.from('tap-site-media').getPublicUrl(path).data.publicUrl ?? null;
}

export async function creationMediaUrl(path: string | null | undefined) {
  if (!path) return null;
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from('tap-creations').createSignedUrl(path, 3600);
  if (error) {
    console.error('Impossible de charger ce média artistique :', error);
    return null;
  }
  return data.signedUrl;
}

export async function loadPublishedArtworks() {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: [] as CreativeEntry[], error: null };
  const { data, error } = await supabase
    .from('creative_entries')
    .select('id,creator_id,title,description,category,media_path,media_type,created_at')
    .eq('entry_type', 'artwork')
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(18);
  return { data: (data ?? []) as CreativeEntry[], error };
}

export async function loadTalents() {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: [] as Talent[], error: null };
  const { data, error } = await supabase.from('tape_talents').select('*')
    .eq('is_published', true).order('created_at', { ascending: false });
  return { data: (data ?? []) as Talent[], error };
}

export async function loadTalent(slug: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: null, error: null };
  const { data, error } = await supabase.from('tape_talents').select('*')
    .eq('slug', slug).eq('is_published', true).maybeSingle();
  return { data: data as Talent | null, error };
}

export async function loadProjects() {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: [] as TapeProject[], error: null };
  const { data, error } = await supabase.from('tape_projects').select('*')
    .eq('is_published', true).order('created_at', { ascending: false });
  return { data: (data ?? []) as TapeProject[], error };
}

export async function loadProject(slug: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: null, error: null };
  const { data, error } = await supabase.from('tape_projects').select('*')
    .eq('slug', slug).eq('is_published', true).maybeSingle();
  return { data: data as TapeProject | null, error };
}

export async function loadArticles() {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: [] as TapeArticle[], error: null };
  const { data, error } = await supabase.from('tape_articles').select('*')
    .eq('is_published', true).order('published_at', { ascending: false });
  return { data: (data ?? []) as TapeArticle[], error };
}

export async function loadArticle(slug: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { data: null, error: null };
  const { data, error } = await supabase.from('tape_articles').select('*')
    .eq('slug', slug).eq('is_published', true).maybeSingle();
  return { data: data as TapeArticle | null, error };
}

export async function isTapeAdmin() {
  const supabase = getSupabaseClient();
  if (!supabase) return { isAdmin: false, error: null };
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) return { isAdmin: false, error: sessionError };
  if (!sessionData.session) return { isAdmin: false, error: null };
  const { data, error } = await supabase.rpc('is_tape_admin');
  return { isAdmin: data === true, error };
}

export async function submitTalentApplication(application: Omit<TalentApplication, 'id' | 'created_at' | 'status'>) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(configurationMessage());
  const { error } = await supabase.from('tape_talent_applications').insert(application);
  if (error) throw new Error(`Impossible d’envoyer la candidature : ${error.message}`);
}

export async function submitCreativeProposal(proposal: Omit<CreativeSubmission, 'id' | 'created_at'>) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(configurationMessage());
  const { error } = await supabase.from('tape_creative_submissions').insert(proposal);
  if (error) throw new Error(`Impossible d’envoyer la proposition : ${error.message}`);
}

export async function submitCollaborationIntent(
  intent: { talent_id: string; requester_name: string; requester_email: string; message: string }
) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(configurationMessage());
  const { error } = await supabase.from('tape_collaboration_intents').insert(intent);
  if (error) throw new Error(`Impossible d’envoyer la proposition de collaboration : ${error.message}`);
}

export async function loadCommunityProfile(creatorId: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { profile: null, creations: [] as CreativeEntry[], error: null };
  const [profileResult, creationsResult] = await Promise.all([
    supabase.from('profiles').select('id,display_name,username,bio,avatar_path,is_public')
      .eq('id', creatorId).eq('is_public', true).maybeSingle(),
    supabase.from('creative_entries')
      .select('id,creator_id,title,description,category,media_path,media_type,created_at')
      .eq('creator_id', creatorId).eq('status', 'published')
      .order('created_at', { ascending: false }).limit(24)
  ]);
  return {
    profile: profileResult.data as {
      id: string;
      display_name: string;
      username: string | null;
      bio: string;
      avatar_path: string | null;
      is_public: boolean;
    } | null,
    creations: (creationsResult.data ?? []) as CreativeEntry[],
    error: profileResult.error ?? creationsResult.error
  };
}

export function readableDate(date: string | null | undefined) {
  if (!date) return 'Date à confirmer';
  const value = new Date(date);
  return Number.isNaN(value.getTime())
    ? 'Date à confirmer'
    : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(value);
}
