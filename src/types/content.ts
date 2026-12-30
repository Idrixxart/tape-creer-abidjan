export interface CreativeEntry {
  id: string;
  creator_id: string;
  title: string;
  description: string;
  category: string;
  media_path: string | null;
  media_type: string | null;
  created_at: string;
}

export interface Talent {
  id: string;
  profile_id: string | null;
  slug: string;
  display_name: string;
  discipline: string;
  biography: string;
  skills: string[];
  achievements: string[];
  photo_path: string | null;
  portfolio_url: string | null;
  social_links: Record<string, string>;
  is_published: boolean;
  created_at: string;
}

export interface TapeProject {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  concept: string;
  objectives: string[];
  discipline: string;
  status: 'in_progress' | 'upcoming' | 'completed';
  artists: string[];
  milestones: Array<{ date?: string; title: string; description?: string }>;
  media_paths: string[];
  results: string;
  participation_open: boolean;
  is_published: boolean;
  created_at: string;
}

export interface TapeArticle {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  content: string;
  media_paths: string[];
  related_url: string | null;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
}

export interface TalentApplication {
  id: string;
  name: string;
  email: string;
  discipline: string;
  biography: string;
  portfolio_url: string | null;
  social_links: Record<string, string>;
  status: 'pending' | 'contacted' | 'accepted' | 'declined';
  created_at: string;
}

export interface CreativeSubmission {
  id: string;
  name: string;
  email: string;
  title: string;
  discipline: string;
  description: string;
  media_url: string | null;
  created_at: string;
}
