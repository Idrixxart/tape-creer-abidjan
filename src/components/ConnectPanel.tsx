import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient } from '../services/supabase';

interface AccountProfile {
  display_name: string;
  username: string | null;
  avatar_path: string | null;
}

const socialProviders = [
  { id: 'google', label: 'Continuer avec Google', mark: 'G' },
  { id: 'apple', label: 'Continuer avec Apple', mark: '●' },
  { id: 'facebook', label: 'Continuer avec Facebook', mark: 'f' }
] as const;

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Une erreur inattendue est survenue. Réessayez.';
}

export default function ConnectPanel() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [status, setStatus] = useState('');
  const [statusIsError, setStatusIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const accountMenuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let active = true;
    let requestId = 0;
    const loadAccount = async (nextUser: User | null) => {
      const currentRequestId = ++requestId;
      if (!active) return;
      setUser(nextUser);

      if (!nextUser) {
        setProfile(null);
        setAvatarUrl(null);
        return;
      }

      try {
        let { data, error } = await supabase.from('profiles')
          .select('display_name,username,avatar_path')
          .eq('id', nextUser.id)
          .maybeSingle();
        if (error) throw error;

        if (!data) {
          const { data: createdProfile, error: createError } = await supabase.from('profiles')
            .insert({
              id: nextUser.id,
              display_name: nextUser.user_metadata?.display_name || nextUser.user_metadata?.full_name || '',
              username: nextUser.user_metadata?.username || null
            })
            .select('display_name,username,avatar_path')
            .single();
          if (createError) throw createError;
          data = createdProfile;
        } else if (!data.username && nextUser.user_metadata?.username) {
          const { data: updatedProfile, error: updateError } = await supabase.from('profiles')
            .update({ username: nextUser.user_metadata.username })
            .eq('id', nextUser.id)
            .select('display_name,username,avatar_path')
            .single();
          if (updateError) throw updateError;
          data = updatedProfile;
        }

        let nextAvatarUrl = nextUser.user_metadata?.avatar_url || null;
        if (data.avatar_path) {
          const { data: signedAvatar, error: avatarError } = await supabase.storage
            .from('tap-avatars')
            .createSignedUrl(data.avatar_path, 3600);
          if (avatarError) throw avatarError;
          nextAvatarUrl = signedAvatar.signedUrl;
        }

        if (active && currentRequestId === requestId) {
          setProfile(data);
          setAvatarUrl(nextAvatarUrl);
        }
      } catch (error) {
        console.error('Impossible de charger le profil du compte :', error);
        if (active && currentRequestId === requestId) {
          setProfile(null);
          setAvatarUrl(nextUser.user_metadata?.avatar_url || null);
        }
      }
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => void loadAccount(session?.user || null));
    });
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      return loadAccount(data.session?.user || null);
    }).catch((error: unknown) => {
      console.error('Impossible de restaurer la session du compte :', error);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (user) setOpen(false);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        if (accountMenuRef.current) accountMenuRef.current.open = false;
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [user]);

  const displayName = profile?.display_name
    || user?.user_metadata?.display_name
    || user?.user_metadata?.full_name
    || 'créateur·ice';
  const username = profile?.username || user?.user_metadata?.username || '';

  function showAuth() {
    setMode('signin');
    setStatus('');
    setStatusIsError(false);
    setOpen(true);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const supabase = getSupabaseClient();
    if (!supabase) {
      setStatus('La connexion sera disponible lorsque Supabase sera configuré.');
      setStatusIsError(true);
      return;
    }

    const data = new FormData(form);
    const email = String(data.get('email')).trim();
    const password = String(data.get('password'));
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    setBusy(true);
    setStatus(mode === 'signup' ? 'Création du compte…' : 'Connexion en cours…');
    setStatusIsError(false);

    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: String(data.get('display_name')).trim(),
              username: String(data.get('username')).trim()
            },
            emailRedirectTo: redirectTo
          }
        })
        : await supabase.auth.signInWithPassword({ email, password });

      if (result.error) throw result.error;
      if (mode === 'signup' && !result.data.session) {
        setStatus('Compte créé. Confirmez votre adresse e-mail grâce au message reçu avant de vous connecter.');
        return;
      }

      setStatus(mode === 'signup' ? 'Compte créé. Bienvenue sur TAPÉ CRÉER.' : 'Connexion réussie.');
      setOpen(false);
    } catch (error) {
      console.error('Échec de l’authentification :', error);
      setStatus(errorMessage(error));
      setStatusIsError(true);
    } finally {
      setBusy(false);
    }
  }

  async function signInWith(provider: typeof socialProviders[number]['id']) {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setStatus('La connexion sociale sera disponible lorsque Supabase sera configuré.');
      setStatusIsError(true);
      return;
    }

    setBusy(true);
    setStatus('Redirection vers votre service de connexion…');
    setStatusIsError(false);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}${window.location.pathname}` }
      });
      if (error) throw error;
    } catch (error) {
      console.error(`Échec de la connexion avec ${provider} :`, error);
      setStatus(errorMessage(error));
      setStatusIsError(true);
      setBusy(false);
    }
  }

  async function signOut() {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error('Impossible de fermer la session :', error);
      setStatus(errorMessage(error));
      setStatusIsError(true);
      setOpen(true);
    }
  }

  return (
    <>
      {user ? (
        <details className="site-account account-menu" ref={accountMenuRef}>
          <summary className="site-connect account-trigger" aria-label={`Ouvrir le profil de ${displayName}`}>
            {avatarUrl
              ? <img className="account-trigger-avatar" src={avatarUrl} alt="" />
              : <span className="account-trigger-initial" aria-hidden="true">{(username || displayName).charAt(0).toUpperCase()}</span>}
            <span>{username ? `@${username}` : displayName}</span>
          </summary>
          <div className="account-popover">
            <div className="account-popover-heading">
              {avatarUrl
                ? <img className="account-popover-avatar" src={avatarUrl} alt={`Photo de profil de ${displayName}`} />
                : <span className="account-popover-initial" aria-hidden="true">{(username || displayName).charAt(0).toUpperCase()}</span>}
              <div><strong>{displayName}</strong>{username && <span>@{username}</span>}</div>
            </div>
            <p>{user.email}</p>
            <a href="index.html#modifier-profil">Modifier mon profil <span aria-hidden="true">↗</span></a>
            <button type="button" onClick={() => void signOut()}>Déconnexion</button>
          </div>
        </details>
      ) : (
        <button className="site-connect" type="button" onClick={showAuth}>
          Se connecter <span aria-hidden="true">↗</span>
        </button>
      )}

      <dialog
        ref={dialogRef}
        className="auth-dialog"
        aria-labelledby="connect-title"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <button className="dialog-close auth-close" type="button" aria-label="Fermer la connexion" onClick={() => setOpen(false)}>×</button>
        <p className="dialog-kicker">TAPÉ CRÉER — {mode === 'signup' ? 'INSCRIPTION' : 'CONNEXION'}</p>
        <h2 id="connect-title">{mode === 'signup' ? 'Prenez votre place.' : 'La scène est à vous.'}</h2>
        <p className="auth-intro">
          {mode === 'signup'
            ? 'Créez votre compte pour partager vos créations et rejoindre la scène TAPÉ CRÉER.'
            : 'Connectez-vous pour retrouver votre profil, vos créations et vos collaborations.'}
        </p>
        <div className="provider-list" aria-label="Connexion avec un réseau social">
          {socialProviders.map((provider) => (
            <button
              className="provider-button"
              type="button"
              key={provider.id}
              disabled={busy}
              onClick={() => void signInWith(provider.id)}
            >
              <span aria-hidden="true">{provider.mark}</span>{provider.label}
            </button>
          ))}
        </div>
        <div className="auth-divider"><span>OU PAR E-MAIL</span></div>
        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          {mode === 'signup' && (
            <>
              <label htmlFor="account-display-name">Nom affiché</label>
              <input id="account-display-name" name="display_name" maxLength={80} autoComplete="name" required />
              <label htmlFor="account-username">Pseudo</label>
              <input id="account-username" name="username" minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" autoComplete="username" required />
            </>
          )}
          <label htmlFor="account-auth-email">Adresse e-mail</label>
          <input id="account-auth-email" name="email" type="email" autoComplete="email" required />
          <label htmlFor="account-auth-password">Mot de passe <span>(8 caractères minimum)</span></label>
          <input id="account-auth-password" name="password" type="password" minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required />
          <div className="auth-actions">
            <button className="submit-button" type="submit" disabled={busy}>
              {busy ? 'Patientez…' : mode === 'signup' ? 'Créer mon compte ↗' : 'Se connecter ↗'}
            </button>
            <button
              className="auth-signup"
              type="button"
              disabled={busy}
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                setStatus('');
                setStatusIsError(false);
              }}
            >
              {mode === 'signup' ? 'J’ai déjà un compte' : 'Créer mon compte'}
            </button>
          </div>
          <p className={`form-note${statusIsError ? ' is-error' : ''}`} role="status" aria-live="polite">{status}</p>
        </form>
      </dialog>
    </>
  );
}
