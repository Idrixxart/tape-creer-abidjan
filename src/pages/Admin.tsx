import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { configurationMessage, getSupabaseClient, isTapeAdmin, readableDate, siteMediaUrl } from '../services/supabase';
import type { TapeTable } from '../services/supabase';
import ConnectPanel from '../components/ConnectPanel';
import SiteNavigation from '../components/SiteNavigation';
import { useEditorialMotion } from '../components/PagePrimitives';

type AdminTab = TapeTable | 'creations' | 'applications' | 'submissions' | 'collaborations';
type AdminRecord = Record<string, unknown> & { id: string };
type FieldKind = 'text' | 'textarea' | 'lines' | 'json' | 'select' | 'checkbox' | 'media';

interface EditorField {
  key: string;
  label: string;
  kind?: FieldKind;
  options?: string[];
  help?: string;
}

interface Resource {
  table: TapeTable | 'creative_entries';
  title: string;
  singular: string;
  fields: EditorField[];
  mediaFields: string[];
  mediaBucket: string;
}

const resources: Record<Exclude<AdminTab, 'applications' | 'submissions' | 'collaborations'>, Resource> = {
  tape_talents: {
    table: 'tape_talents',
    title: 'Talents',
    singular: 'profil artiste',
    mediaFields: ['photo_path'],
    mediaBucket: 'tap-site-media',
    fields: [
      { key: 'display_name', label: 'Nom ou pseudonyme', help: 'Le nom affiché publiquement.' },
      { key: 'slug', label: 'Adresse du profil', help: 'Minuscules, chiffres et tirets.' },
      { key: 'profile_id', label: 'Identifiant de compte associé (facultatif)' },
      { key: 'discipline', label: 'Discipline principale' },
      { key: 'biography', label: 'Biographie', kind: 'textarea' },
      { key: 'skills', label: 'Compétences (une par ligne)', kind: 'lines' },
      { key: 'achievements', label: 'Réalisations (une par ligne)', kind: 'lines' },
      { key: 'photo_path', label: 'Portrait / image de profil', kind: 'media' },
      { key: 'portfolio_url', label: 'Lien vers le portfolio' },
      { key: 'social_links', label: 'Réseaux sociaux (objet JSON)', kind: 'json', help: '{"Instagram":"https://…"}' },
      { key: 'is_published', label: 'Publier le profil', kind: 'checkbox' }
    ]
  },
  tape_projects: {
    table: 'tape_projects',
    title: 'Projets',
    singular: 'projet',
    mediaFields: ['media_paths'],
    mediaBucket: 'tap-site-media',
    fields: [
      { key: 'title', label: 'Titre' },
      { key: 'slug', label: 'Adresse du projet', help: 'Minuscules, chiffres et tirets.' },
      { key: 'excerpt', label: 'Présentation courte', kind: 'textarea' },
      { key: 'concept', label: 'Concept — un paragraphe par ligne', kind: 'textarea' },
      { key: 'objectives', label: 'Objectifs (un par ligne)', kind: 'lines' },
      { key: 'discipline', label: 'Discipline' },
      { key: 'status', label: 'État d’avancement', kind: 'select', options: ['in_progress', 'upcoming', 'completed'] },
      { key: 'artists', label: 'Artistes impliqués (un nom par ligne)', kind: 'lines' },
      { key: 'milestones', label: 'Étapes — date | titre | description, une par ligne', kind: 'lines' },
      { key: 'media_paths', label: 'Photos et vidéos', kind: 'media' },
      { key: 'results', label: 'Résultats et retombées', kind: 'textarea' },
      { key: 'participation_open', label: 'Ouvrir les collaborations', kind: 'checkbox' },
      { key: 'is_published', label: 'Publier le projet', kind: 'checkbox' }
    ]
  },
  tape_articles: {
    table: 'tape_articles',
    title: 'Actualités & articles',
    singular: 'article',
    mediaFields: ['media_paths'],
    mediaBucket: 'tap-site-media',
    fields: [
      { key: 'title', label: 'Titre' },
      { key: 'slug', label: 'Adresse de l’article' },
      { key: 'category', label: 'Catégorie', help: 'Ex. Rencontre, événement, coulisses, appel à candidatures…' },
      { key: 'excerpt', label: 'Chapô', kind: 'textarea' },
      { key: 'content', label: 'Texte — un paragraphe par ligne', kind: 'textarea' },
      { key: 'media_paths', label: 'Photos et vidéos', kind: 'media' },
      { key: 'related_url', label: 'Lien associé' },
      { key: 'is_published', label: 'Publier l’article', kind: 'checkbox' }
    ]
  },
  creations: {
    table: 'creative_entries',
    title: 'Œuvres & créations',
    singular: 'création',
    mediaFields: ['media_path'],
    mediaBucket: 'tap-creations',
    fields: [
      { key: 'creator_id', label: 'Identifiant du membre créateur', help: 'Pour une nouvelle création, votre compte est utilisé si ce champ reste vide.' },
      { key: 'entry_type', label: 'Format', kind: 'select', options: ['artwork', 'project'] },
      { key: 'title', label: 'Titre' },
      { key: 'description', label: 'Description', kind: 'textarea' },
      { key: 'category', label: 'Discipline', kind: 'select', options: ['Dessin', 'Danse', 'Musique', 'Graphisme', 'Motion design', 'Photographie', 'Audiovisuel', 'Mode', 'Événementiel', 'Collaboration', 'Autre'] },
      { key: 'media_path', label: 'Image, audio ou vidéo', kind: 'media' },
      { key: 'status', label: 'Publication', kind: 'select', options: ['draft', 'published'] }
    ]
  }
};

const tabs: Array<{ key: AdminTab; label: string }> = [
  { key: 'tape_talents', label: 'Talents' },
  { key: 'tape_projects', label: 'Projets' },
  { key: 'tape_articles', label: 'Actualités' },
  { key: 'creations', label: 'Créations' },
  { key: 'applications', label: 'Candidatures' },
  { key: 'submissions', label: 'Propositions artistiques' },
  { key: 'collaborations', label: 'Collaborations' }
];

const inboxTables: Record<'applications' | 'submissions' | 'collaborations', { table: string; title: string }> = {
  applications: { table: 'tape_talent_applications', title: 'Candidatures de talents' },
  submissions: { table: 'tape_creative_submissions', title: 'Propositions de créations' },
  collaborations: { table: 'tape_collaboration_intents', title: 'Propositions de collaboration' }
};

function toSlug(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function recordTitle(record: AdminRecord) {
  return String(record.display_name || record.title || record.name || record.id);
}

function AdminResourceEditor({
  resource,
  record,
  onSaved,
  onCancel,
  userId
}: {
  resource: Resource;
  record: AdminRecord | null;
  onSaved: () => void;
  onCancel: () => void;
  userId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [uploads, setUploads] = useState<Record<string, string[]>>({});
  const [uploadedMediaType, setUploadedMediaType] = useState('');
  const [uploadedCreatorId, setUploadedCreatorId] = useState('');

  async function uploadMedia(field: EditorField, files: FileList | null, creatorId: string) {
    if (!files?.length) return;
    const supabase = getSupabaseClient();
    if (!supabase) {
      setStatus(configurationMessage());
      return;
    }

    const selected = Array.from(files);
    if (selected.some((file) => file.size > 20 * 1024 * 1024)) {
      setStatus('Chaque fichier doit peser moins de 20 Mo.');
      return;
    }
    if (field.key === 'photo_path' && selected.some((file) => !file.type.startsWith('image/'))) {
      setStatus('Le portrait doit être une image.');
      return;
    }
    const allowedTypes = resource.mediaBucket === 'tap-creations'
      ? ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/mpeg', 'audio/mp4', 'video/mp4', 'video/webm']
      : ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'];
    if (selected.some((file) => !allowedTypes.includes(file.type))) {
      setStatus('Ce format de média n’est pas pris en charge.');
      return;
    }
    if (resource.table === 'creative_entries' && uploadedCreatorId && uploadedCreatorId !== creatorId) {
      setStatus('Enregistrez le média actuel avant de changer de compte créateur.');
      return;
    }

    setBusy(true);
    setStatus('Téléversement des médias…');
    try {
      const uploaded: string[] = [];
      for (const file of selected) {
        const cleanName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9.-]+/g, '-').slice(-80);
        const folder = resource.table === 'creative_entries' ? creatorId : `${userId}/${resource.table}`;
        const path = `${folder}/${crypto.randomUUID()}-${cleanName}`;
        const { error } = await supabase.storage.from(resource.mediaBucket).upload(path, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type
        });
        if (error) throw new Error(`Impossible de téléverser ${file.name} : ${error.message}`);
        uploaded.push(path);
      }
      setUploads((current) => ({ ...current, [field.key]: [...(current[field.key] ?? []), ...uploaded] }));
      if (resource.table === 'creative_entries' && field.key === 'media_path') {
        setUploadedMediaType(selected.at(-1)?.type ?? '');
        setUploadedCreatorId(creatorId);
      }
      setStatus('Média téléversé. Enregistrez le formulaire pour publier les changements.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Le téléversement a échoué.');
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const supabase = getSupabaseClient();
    if (!supabase) {
      setStatus(configurationMessage());
      return;
    }

    const data = new FormData(form);
    const payload: Record<string, unknown> = {};
    for (const field of resource.fields) {
      const value = data.get(field.key);
      if (field.kind === 'checkbox') {
        payload[field.key] = value === 'on';
      } else if (field.kind === 'lines') {
        const lines = String(value ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        if (field.key === 'milestones') {
          payload[field.key] = lines.map((line) => {
            const [date, title, ...description] = line.split('|').map((part) => part.trim());
            return { date, title: title || date, description: description.join('|') };
          });
        } else {
          payload[field.key] = lines;
        }
      } else if (field.kind === 'json') {
        const text = String(value ?? '').trim();
        try {
          payload[field.key] = text ? JSON.parse(text) : {};
        } catch {
          setStatus(`Le champ « ${field.label} » doit contenir un objet JSON valide.`);
          return;
        }
      } else if (field.kind === 'media') {
        const current = record?.[field.key];
        const existing = Array.isArray(current) ? current.map(String) : current ? [String(current)] : [];
        const next = [...existing, ...(uploads[field.key] ?? [])];
        payload[field.key] = field.key.endsWith('_paths') ? next : (next.at(-1) ?? null);
      } else if (field.kind === 'select' && field.key === 'status' && resource.table === 'creative_entries') {
        payload[field.key] = value;
      } else {
        const text = String(value ?? '').trim();
        payload[field.key] = text || (field.key === 'profile_id' || field.key.endsWith('_url') ? null : text);
      }
    }

    if (resource.table === 'tape_talents' || resource.table === 'tape_projects' || resource.table === 'tape_articles') {
      const title = String(payload.title ?? payload.display_name ?? '');
      payload.slug = toSlug(String(payload.slug || title));
    }
    if (resource.table === 'tape_articles') {
      payload.published_at = payload.is_published ? (record?.published_at || new Date().toISOString()) : null;
    }
    if (resource.table === 'creative_entries') {
      if (!payload.creator_id) payload.creator_id = userId;
      if (uploads.media_path?.length && uploadedCreatorId !== payload.creator_id) {
        setStatus('Le compte créateur ne peut pas changer après le téléversement du média.');
        return;
      }
      if (uploadedMediaType) payload.media_type = uploadedMediaType;
    }
    if (record?.id) payload.id = record.id;

    setBusy(true);
    setStatus('Enregistrement…');
    try {
      const { error } = await supabase.from(resource.table).upsert(payload);
      if (error) throw new Error(`Impossible d’enregistrer ce contenu : ${error.message}`);
      setStatus('Contenu enregistré.');
      setUploads({});
      setUploadedMediaType('');
      setUploadedCreatorId('');
      onSaved();
    } catch (error) {
      console.error('Échec de l’enregistrement du contenu :', error);
      setStatus(error instanceof Error ? error.message : 'Le contenu n’a pas pu être enregistré.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-editor" key={`${resource.table}-${record?.id ?? 'new'}`} onSubmit={(event) => void save(event)}>
      <header><p className="page-eyebrow">{record ? 'MODIFICATION' : 'NOUVEAU CONTENU'}</p><h3>{record ? `Modifier : ${recordTitle(record)}` : `Ajouter ${resource.singular}`}</h3></header>
      {resource.fields.map((field) => {
        const current = record?.[field.key];
        const initial = field.kind === 'lines'
          ? Array.isArray(current) ? current.map((item) => field.key === 'milestones' && item && typeof item === 'object' ? `${String((item as { date?: string }).date || '')} | ${String((item as { title?: string }).title || '')} | ${String((item as { description?: string }).description || '')}` : String(item)).join('\n') : ''
          : field.kind === 'json'
            ? JSON.stringify(current ?? {}, null, 2)
            : Array.isArray(current) ? current.map(String).join('\n') : current == null ? '' : String(current);
        if (field.kind === 'checkbox') {
          return <label className="admin-checkbox" key={field.key}><input type="checkbox" name={field.key} defaultChecked={current === true} />{field.label}</label>;
        }
        if (field.kind === 'media') {
          const currentPaths = Array.isArray(current) ? current.map(String) : current ? [String(current)] : [];
          const uploadedPaths = uploads[field.key] ?? [];
          return (
            <label key={field.key} className="admin-media-field">{field.label}
              <input type="file" accept={resource.mediaBucket === 'tap-creations' ? 'image/*,audio/*,video/mp4,video/webm' : 'image/*,video/mp4,video/webm'} multiple={field.key.endsWith('_paths')} onChange={(event) => {
                const formData = event.currentTarget.form ? new FormData(event.currentTarget.form) : null;
                void uploadMedia(field, event.currentTarget.files, String(formData?.get('creator_id') || userId));
              }} />
              <small>20 Mo maximum par fichier. Les médias enregistrés : {[...currentPaths, ...uploadedPaths].join(', ') || 'aucun'}.</small>
            </label>
          );
        }
        if (field.kind === 'select') {
          return <label key={field.key}>{field.label}<select name={field.key} defaultValue={initial || field.options?.[0]}>{field.options?.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
        }
        const Input = field.kind === 'textarea' || field.kind === 'lines' || field.kind === 'json' ? 'textarea' : 'input';
        return (
          <label key={field.key}>{field.label}
            <Input name={field.key} defaultValue={initial} rows={field.kind === 'textarea' || field.kind === 'json' ? 5 : field.kind === 'lines' ? 3 : undefined} required={['display_name', 'title', 'discipline', 'category'].includes(field.key)} />
            {field.help && <small>{field.help}</small>}
          </label>
        );
      })}
      <p className="admin-status" role="status">{status}</p>
      <div className="admin-form-actions"><button className="site-button" type="submit" disabled={busy}>{busy ? 'En cours…' : 'Enregistrer'}</button>{record && <button className="admin-secondary-button" type="button" onClick={onCancel}>Annuler</button>}</div>
    </form>
  );
}

function AdminInbox({ tab, refreshKey }: { tab: 'applications' | 'submissions' | 'collaborations'; refreshKey: number }) {
  const config = inboxTables[tab];
  const [items, setItems] = useState<AdminRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState('');

  const reload = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data, error } = await supabase.from(config.table).select('*').order('created_at', { ascending: false }).limit(100);
    if (error) {
      console.error(`Impossible de charger ${config.title.toLowerCase()} :`, error);
      setErrorMessage(error.message);
    } else {
      setErrorMessage('');
      setItems((data ?? []) as AdminRecord[]);
    }
  }, [config.table, config.title]);

  useEffect(() => { void reload(); }, [reload, refreshKey]);

  async function updateStatus(item: AdminRecord, status: string) {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase.from(config.table).update({ status }).eq('id', item.id);
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    await reload();
  }

  async function remove(item: AdminRecord) {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    if (!window.confirm(`Supprimer la proposition de « ${String(item.name || item.requester_name || 'cette personne')} » ?`)) return;
    const { error } = await supabase.from(config.table).delete().eq('id', item.id);
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    await reload();
  }

  return (
    <section className="admin-inbox">
      <header><p className="page-eyebrow">BOÎTE DE RÉCEPTION</p><h3>{config.title} <span>{items.length}</span></h3></header>
      {errorMessage && <p className="admin-status">{errorMessage}</p>}
      {!items.length && !errorMessage && <p>Aucune proposition reçue pour le moment.</p>}
      {items.map((item) => (
        <article className="admin-inbox-item" key={item.id}>
          <div><p className="page-eyebrow">{String(item.discipline || item.category || 'PROPOSITION')} · {readableDate(String(item.created_at || ''))}</p><h4>{String(item.title || item.name || 'Proposition')}</h4><p>{String(item.message || item.description || item.biography || '')}</p><a href={`mailto:${encodeURIComponent(String(item.email || item.requester_email || ''))}`}>{String(item.email || item.requester_email || '')}</a></div>
          {tab === 'applications' && <select aria-label={`État de la candidature ${recordTitle(item)}`} value={String(item.status)} onChange={(event) => void updateStatus(item, event.target.value)}><option value="pending">À examiner</option><option value="contacted">Contacté·e</option><option value="accepted">Retenu·e</option><option value="declined">Non retenu·e</option></select>}
          {tab === 'collaborations' && <select aria-label={`État de la collaboration ${recordTitle(item)}`} value={String(item.status)} onChange={(event) => void updateStatus(item, event.target.value)}><option value="pending">À examiner</option><option value="contacted">Contacté</option><option value="closed">Clôturé</option></select>}
          <button className="admin-danger-button" type="button" onClick={() => void remove(item)}>Supprimer</button>
        </article>
      ))}
    </section>
  );
}

export default function AdminPage() {
  const pageRef = useEditorialMotion<HTMLElement>();
  const [authorized, setAuthorized] = useState(false);
  const [userId, setUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState<AdminTab>('tape_talents');
  const [records, setRecords] = useState<AdminRecord[]>([]);
  const [editing, setEditing] = useState<AdminRecord | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const checkAccess = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setNotice(configurationMessage());
      setLoading(false);
      return;
    }
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      setNotice(`Impossible de vérifier la session : ${sessionError.message}`);
      setLoading(false);
      return;
    }
    if (!sessionData.session) {
      setAuthorized(false);
      setLoading(false);
      return;
    }
    const access = await isTapeAdmin();
    if (access.error) {
      console.error('Impossible de vérifier les droits administrateur :', access.error);
      setNotice(`Vérification des droits impossible : ${access.error.message}`);
    } else if (access.isAdmin) {
      setUserId(sessionData.session.user.id);
      setAuthorized(true);
      setNotice('');
    } else {
      setAuthorized(false);
      setNotice('Ce compte n’a pas les droits de gestionnaire TAPÉ CRÉER.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void checkAccess();
    const client = getSupabaseClient();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange(() => { void checkAccess(); });
    return () => data.subscription.unsubscribe();
  }, [checkAccess]);

  const resourceKey = activeTab === 'applications' || activeTab === 'submissions' || activeTab === 'collaborations'
    ? null
    : activeTab;
  const resource = resourceKey ? resources[resourceKey] : null;

  const reloadRecords = useCallback(async () => {
    if (!resource) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data, error } = await supabase.from(resource.table).select('*').order('created_at', { ascending: false }).limit(200);
    if (error) {
      console.error(`Impossible de charger ${resource.title.toLowerCase()} :`, error);
      setNotice(`Impossible de charger ${resource.title.toLowerCase()} : ${error.message}`);
      return;
    }
    setNotice('');
    setRecords((data ?? []) as AdminRecord[]);
  }, [resource]);

  useEffect(() => {
    if (authorized && resource) void reloadRecords();
  }, [authorized, refreshKey, reloadRecords, resource]);

  async function deleteRecord(record: AdminRecord) {
    const supabase = getSupabaseClient();
    if (!supabase || !resource) return;
    const confirmed = window.confirm(`Supprimer « ${recordTitle(record)} » ? Cette action ne peut pas être annulée.`);
    if (!confirmed) return;
    const { error } = await supabase.from(resource.table).delete().eq('id', record.id);
    if (error) {
      console.error('Impossible de supprimer ce contenu :', error);
      setNotice(`Suppression impossible : ${error.message}`);
      return;
    }

    const paths = resource.mediaFields.flatMap((field) => Array.isArray(record[field])
      ? (record[field] as unknown[]).map(String)
      : record[field] ? [String(record[field])] : []);
    if (paths.length) {
      const { error: storageError } = await supabase.storage.from(resource.mediaBucket).remove(paths);
      if (storageError) {
        console.error('Le contenu a été supprimé mais ses médias n’ont pas pu être nettoyés :', storageError);
        setNotice(`Contenu supprimé. Nettoyage des médias incomplet : ${storageError.message}`);
      }
    }
    setEditing(null);
    setRefreshKey((key) => key + 1);
  }

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const data = new FormData(event.currentTarget);
    setNotice('Connexion en cours…');
    const { error } = await supabase.auth.signInWithPassword({
      email: String(data.get('email')).trim(),
      password: String(data.get('password'))
    });
    if (error) {
      console.error('Échec de connexion à l’administration :', error);
      setNotice(error.message);
      return;
    }
    await checkAccess();
  }

  async function signOut() {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setNotice(`Déconnexion impossible : ${error.message}`);
    else {
      setAuthorized(false);
      setUserId('');
    }
  }

  const pageTitle = useMemo(() => tabs.find((tab) => tab.key === activeTab)?.label ?? '', [activeTab]);

  return (
    <div className="site-page admin-site">
      <header className="site-page-header">
        <a className="site-brand" href="index.html#accueil"><img src="./assets/mark.svg" alt="" width="42" height="42" /><span>TAPÉ<br />CRÉER<span>.</span></span></a>
        <SiteNavigation><ConnectPanel /></SiteNavigation>
      </header>
      <main className="admin-page editorial-page" ref={pageRef}>
        <header className="admin-title page-section editorial-reveal"><p className="page-eyebrow">ESPACE PRIVÉ · TAPÉ CRÉER</p><h1>Administration<br /><em>du label.</em></h1><p>Gérez les profils, les œuvres, les productions, les annonces et les propositions reçues depuis cet espace.</p></header>
        {loading ? <p className="content-notice">Vérification des droits…</p> : !authorized ? (
          <section className="admin-login page-section">
            <h2>Connexion requise</h2>
            <p>Seuls les comptes expressément autorisés dans Supabase peuvent publier ou modifier les contenus du site.</p>
            {notice && <p className="admin-status" role="status">{notice}</p>}
            <form className="editorial-form" onSubmit={(event) => void signIn(event)}>
              <label>E-mail<input name="email" type="email" autoComplete="email" required /></label>
              <label>Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label>
              <button className="site-button" type="submit">Se connecter ↗</button>
            </form>
          </section>
        ) : (
          <section className="admin-dashboard page-section">
            <header className="admin-dashboard-header"><div><p className="page-eyebrow">GESTION DES CONTENUS</p><h2>{pageTitle}</h2></div><button className="admin-secondary-button" type="button" onClick={() => void signOut()}>Déconnexion</button></header>
            {notice && <p className="admin-status" role="status">{notice}</p>}
            <nav className="admin-tabs" aria-label="Sections d’administration">
              {tabs.map((tab) => <button key={tab.key} type="button" aria-pressed={activeTab === tab.key} className={activeTab === tab.key ? 'is-selected' : ''} onClick={() => { setActiveTab(tab.key); setEditing(null); setNotice(''); }}>{tab.label}</button>)}
            </nav>
            {resource && resourceKey ? (
              <div className="admin-workspace">
                <AdminResourceEditor
                  key={`${resourceKey}-${editing?.id ?? 'new'}`}
                  resource={resource}
                  record={editing}
                  userId={userId}
                  onSaved={() => { setEditing(null); setRefreshKey((key) => key + 1); }}
                  onCancel={() => setEditing(null)}
                />
                <div className="admin-records"><header><p className="page-eyebrow">CONTENUS EN BASE</p><h3>{records.length} élément{records.length === 1 ? '' : 's'}</h3></header>
                  {!records.length && <p>Aucun contenu enregistré.</p>}
                  {records.map((record) => (
                    <article className="admin-record" key={record.id}>
                      {typeof record.photo_path === 'string' && siteMediaUrl(record.photo_path) && <img src={siteMediaUrl(String(record.photo_path)) ?? undefined} alt="" />}
                      <div><span className={record.is_published === true || record.status === 'published' ? 'record-state is-published' : 'record-state'}>{record.is_published === true || record.status === 'published' ? 'Publié' : 'Brouillon'}</span><h4>{recordTitle(record)}</h4><p>{String(record.discipline || record.category || record.status || '')}</p></div>
                      <button className="admin-secondary-button" type="button" onClick={() => setEditing(record)}>Modifier</button>
                      <button className="admin-danger-button" type="button" onClick={() => void deleteRecord(record)}>Supprimer</button>
                    </article>
                  ))}
                </div>
              </div>
            ) : activeTab === 'applications' || activeTab === 'submissions' || activeTab === 'collaborations' ? (
              <AdminInbox tab={activeTab} refreshKey={refreshKey} />
            ) : null}
          </section>
        )}
      </main>
      <footer className="site-page-footer"><a className="site-footer-brand" href="index.html#accueil">TAPÉ CRÉER<span>.</span></a><span>Accès réservé à l’équipe autorisée.</span><small>Les contenus publics sont gérés dans Supabase.</small></footer>
    </div>
  );
}
