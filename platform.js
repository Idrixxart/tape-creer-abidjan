import { createClient } from '@supabase/supabase-js';

const platform = (() => {
  const query = (selector, root = document) => root.querySelector(selector);
  const queryAll = (selector, root = document) => [...root.querySelectorAll(selector)];
  const authDialog = query('#auth-dialog');
  const projectDialog = query('#project-dialog');
  const authForm = query('#auth-form');
  const gallery = query('#art-feed');
  const talentDirectory = query('#talent-directory');
  const memberSpace = query('#espace-utilisateur');
  const platformMenuButton = query('.menu-toggle');
  const platformNavigation = query('#primary-nav');
  const favoriteIds = new Set();
  const signedUrlCache = new Map();
  let supabaseClient = null;
  let currentUser = null;
  let sessionInitialized = false;
  let currentProfile = null;
  let authMode = 'signin';
  let publicEntries = [];
  let activeEntry = null;

  const mediaTypes = new Set([
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'audio/mpeg', 'audio/mp4', 'video/mp4', 'video/webm'
  ]);
  function memberRedirectUrl() {
    const redirect = new URL(window.location.pathname, window.location.origin);
    redirect.hash = 'espace-utilisateur';
    return redirect.href;
  }

  function setStatus(selector, message, isError = false) {
    const element = query(selector);
    if (!element) return;
    element.textContent = message;
    element.classList.toggle('is-error', isError);
    element.classList.toggle('is-success', Boolean(message) && !isError);
  }

  function getClient() {
    return supabaseClient;
  }

  function openAuth(message = '') {
    setAuthMode('signin');
    setStatus('#auth-status', message);
    if (!authDialog.open) authDialog.showModal();
    query('#auth-email')?.focus();
  }

  function setAuthMode(mode) {
    authMode = mode;
    const signingUp = mode === 'signup';
    const name = query('#auth-name');
    const username = query('#auth-username');
    query('#auth-name-label').hidden = !signingUp;
    name.hidden = !signingUp;
    name.required = signingUp;
    query('#auth-username-label').hidden = !signingUp;
    username.hidden = !signingUp;
    username.required = signingUp;
    query('#auth-password').autocomplete = signingUp ? 'new-password' : 'current-password';
    query('#auth-title').textContent = signingUp ? 'Prenez votre place.' : 'La scène est à vous.';
    query('.auth-intro').textContent = signingUp
      ? 'Créez votre compte pour partager vos créations et rejoindre la scène TAPÉ CRÉER.'
      : 'Connectez-vous pour enregistrer vos favoris, partager vos créations et proposer des collaborations.';
    query('#auth-submit').innerHTML = signingUp
      ? 'Créer mon compte <span aria-hidden="true">→</span>'
      : 'Se connecter <span aria-hidden="true">→</span>';
    query('#auth-mode-toggle').textContent = signingUp ? 'J’ai déjà un compte' : 'Créer mon compte';
    query('.auth-dialog .dialog-kicker').textContent = `TAPÉ CRÉER — ${signingUp ? 'INSCRIPTION' : 'CONNEXION'}`;
  }
  function renderEmpty(container, message) {
    const empty = document.createElement('p');
    empty.className = 'feed-empty';
    empty.textContent = message;
    container.replaceChildren(empty);
  }

  function readableDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(date);
  }

  function profileLabel(profile) {
    if (!profile || (!profile.display_name && !profile.username)) return 'Artiste TAPÉ CRÉER';
    return profile.display_name || `@${profile.username}`;
  }

  async function getSignedMediaUrl(path, bucket = 'tap-creations') {
    if (!path) return '';
    const cacheKey = `${bucket}:${path}`;
    const cached = signedUrlCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.url;

    let data;
    let error;
    try {
      const result = await supabaseClient.storage.from(bucket).createSignedUrl(path, 3600);
      data = result.data;
      error = result.error;
    } catch (requestError) {
      console.error(`Erreur réseau pendant le chargement du média « ${path} » :`, requestError);
      return '';
    }

    if (error) {
      console.error(`Impossible de charger le média « ${path} » :`, error);
      return '';
    }

    signedUrlCache.set(cacheKey, { url: data.signedUrl, expiresAt: Date.now() + 3500000 });
    return data.signedUrl;
  }

  async function renderAccountMenu(profile = currentProfile) {
    const trigger = query('[data-open-auth]');
    const popover = query('#account-popover');
    if (!trigger || !popover) return;

    const label = query('[data-account-label]');
    const avatar = query('[data-account-avatar]');
    const initial = query('[data-account-initial]');
    const popoverAvatar = query('#account-popover-avatar');
    const popoverInitial = query('#account-popover-initial');
    if (!currentUser) {
      label.textContent = 'Se connecter';
      trigger.setAttribute('aria-label', 'Se connecter');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.querySelector('[data-account-arrow]').hidden = false;
      avatar.hidden = true;
      avatar.removeAttribute('src');
      initial.hidden = true;
      popoverAvatar.hidden = true;
      popoverAvatar.removeAttribute('src');
      popoverInitial.hidden = true;
      popover.hidden = true;
      query('#account-display-name').textContent = '';
      query('#account-username').textContent = '';
      query('#account-email').textContent = '';
      return;
    }

    const displayName = profile?.display_name || currentUser.user_metadata?.display_name
      || currentUser.user_metadata?.full_name || 'créateur·ice';
    const username = profile?.username || currentUser.user_metadata?.username || '';
    const profileInitial = (username || displayName).charAt(0).toUpperCase();
    label.textContent = username ? `@${username}` : displayName;
    trigger.setAttribute('aria-label', `Ouvrir le profil de ${displayName}`);
    trigger.querySelector('[data-account-arrow]').hidden = true;
    query('#account-display-name').textContent = displayName;
    query('#account-username').textContent = username ? `@${username}` : '';
    query('#account-email').textContent = currentUser.email || '';

    let avatarUrl = currentUser.user_metadata?.avatar_url || '';
    if (profile?.avatar_path) {
      avatarUrl = await getSignedMediaUrl(profile.avatar_path, 'tap-avatars');
    }
    if (avatarUrl) {
      avatar.src = avatarUrl;
      avatar.alt = '';
      avatar.hidden = false;
      initial.hidden = true;
      popoverAvatar.src = avatarUrl;
      popoverAvatar.alt = `Photo de profil de ${displayName}`;
      popoverAvatar.hidden = false;
      popoverInitial.hidden = true;
    } else {
      avatar.hidden = true;
      avatar.removeAttribute('src');
      initial.textContent = profileInitial;
      initial.hidden = false;
      popoverAvatar.hidden = true;
      popoverAvatar.removeAttribute('src');
      popoverInitial.textContent = profileInitial;
      popoverInitial.hidden = false;
    }
  }

  function makeMedia(entry, mediaUrl) {
    const wrapper = document.createElement('div');
    wrapper.className = 'art-feed-media';

    if (!mediaUrl || !entry.media_type) {
      const artwork = document.createElement('span');
      artwork.className = 'art-feed-art';
      artwork.textContent = 'T·C';
      wrapper.append(artwork);
      return wrapper;
    }

    let media;
    if (entry.media_type.startsWith('image/')) {
      media = document.createElement('img');
      media.alt = `Création « ${entry.title} »`;
      media.loading = 'lazy';
    } else if (entry.media_type.startsWith('video/')) {
      media = document.createElement('video');
      media.controls = true;
      media.preload = 'none';
      media.setAttribute('aria-label', `Vidéo « ${entry.title} »`);
    } else {
      media = document.createElement('audio');
      media.controls = true;
      media.preload = 'none';
      media.setAttribute('aria-label', `Écouter « ${entry.title} »`);
    }
    media.src = mediaUrl;
    wrapper.append(media);
    return wrapper;
  }

  function makeProjectRequest(entry) {
    const projectAction = document.createElement('div');
    projectAction.className = 'art-feed-project';

    const typeLabel = document.createElement('span');
    typeLabel.textContent = 'Projet ouvert à la collaboration';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Contacter l’artiste →';
    button.setAttribute('aria-label', `Proposer une collaboration pour ${entry.title}`);
    button.addEventListener('click', () => showEntry(entry, true));

    projectAction.append(typeLabel, button);
    return projectAction;
  }

  async function makeArtworkCard(entry, creator, options = {}) {
    const article = document.createElement('article');
    article.className = 'art-feed-card';
    const mediaUrl = await getSignedMediaUrl(entry.media_path);
    article.append(makeMedia(entry, mediaUrl));

    const favoriteButton = document.createElement('button');
    favoriteButton.className = 'art-feed-favorite';
    favoriteButton.type = 'button';
    favoriteButton.textContent = favoriteIds.has(entry.id) ? '♥' : '♡';
    favoriteButton.setAttribute('aria-pressed', String(favoriteIds.has(entry.id)));
    favoriteButton.setAttribute(
      'aria-label',
      favoriteIds.has(entry.id)
        ? `Retirer « ${entry.title} » des favoris`
        : `Ajouter « ${entry.title} » aux favoris`
    );
    favoriteButton.addEventListener('click', () => toggleFavorite(entry));
    article.querySelector('.art-feed-media').append(favoriteButton);

    const copy = document.createElement('div');
    copy.className = 'art-feed-copy';

    const meta = document.createElement('div');
    meta.className = 'art-feed-meta';
    const category = document.createElement('span');
    category.textContent = entry.category;
    const date = document.createElement('span');
    date.textContent = readableDate(entry.created_at);
    meta.append(category, date);

    const title = document.createElement('h3');
    const detailButton = document.createElement('button');
    detailButton.className = 'art-feed-title';
    detailButton.type = 'button';
    detailButton.textContent = entry.title;
    detailButton.setAttribute('aria-label', `Voir le détail de « ${entry.title} »`);
    detailButton.addEventListener('click', () => showEntry(entry));
    title.append(detailButton);
    const description = document.createElement('p');
    description.textContent = entry.description || 'Une création partagée avec TAPÉ CRÉER.';
    const author = document.createElement('span');
    author.className = 'art-feed-author';
    author.textContent = `Par ${profileLabel(creator)}`;
    copy.append(meta, title, description, author);

    if (entry.entry_type === 'project') copy.append(makeProjectRequest(entry));
    article.append(copy);
    if (options.ownerControls) article.dataset.entryId = entry.id;
    return article;
  }

  async function loadCreatorProfiles(entries) {
    const ids = [...new Set(entries.map((entry) => entry.creator_id))];
    if (!ids.length) return new Map();

    const { data, error } = await supabaseClient
      .from('profiles')
      .select('id,display_name,username,bio,avatar_path,is_public')
      .in('id', ids);
    if (error) throw new Error(`Impossible de charger les profils : ${error.message}`);
    return new Map((data || []).map((profile) => [profile.id, profile]));
  }

  async function renderFeed(container, entries, profiles = new Map()) {
    if (!entries.length) {
      renderEmpty(container, 'Aucune création pour le moment. La prochaine pourrait être la vôtre.');
      return;
    }

    const cards = await Promise.all(entries.map((entry) =>
      makeArtworkCard(entry, profiles.get(entry.creator_id))
    ));
    container.replaceChildren(...cards);
  }

  async function loadPublicFeed() {
    const { data, error } = await supabaseClient
      .from('creative_entries')
      .select('id,creator_id,entry_type,title,description,category,media_path,media_type,status,created_at')
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) {
      console.error('Échec du chargement des œuvres publiques :', error);
      renderEmpty(gallery, 'Impossible de charger la galerie. Actualisez la page pour réessayer.');
      return;
    }

    publicEntries = data || [];
    if (currentUser) {
      const { data: favorites, error: favoriteError } = await supabaseClient
        .from('favorites')
        .select('entry_id')
        .eq('user_id', currentUser.id);
      if (favoriteError) {
        console.error('Impossible de charger vos favoris :', favoriteError);
        setStatus('#auth-status', 'La galerie s’affiche, mais les favoris n’ont pas pu être chargés.', true);
      } else {
        favoriteIds.clear();
        (favorites || []).forEach((favorite) => favoriteIds.add(favorite.entry_id));
      }
    }

    function refreshPublicFeed() {
      return loadPublicFeed().catch((error) => {
        console.error('Erreur réseau inattendue pendant le chargement de la galerie :', error);
        renderEmpty(gallery, 'Impossible de charger la galerie. Actualisez la page pour réessayer.');
      });
    }

    try {
      const profiles = await loadCreatorProfiles(publicEntries);
      await renderFeed(gallery, publicEntries, profiles);
      await renderTalentDirectory(profiles);
    } catch (error) {
      console.error('Échec du chargement des profils publics :', error);
      await renderFeed(gallery, publicEntries);
      renderEmpty(talentDirectory, 'Impossible de charger les profils publics.');
    }
  }

  async function renderTalentDirectory(profiles) {
    const publicProfiles = [...profiles.values()]
      .filter((profile) => profile.is_public)
      .slice(0, 3);

    if (!publicProfiles.length) {
      renderEmpty(talentDirectory, 'Les profils des artistes apparaîtront ici avec leurs créations publiques.');
      return;
    }

    const cards = await Promise.all(publicProfiles.map(async (profile) => {
      const card = document.createElement('article');
      card.className = 'talent-profile';
      const avatar = document.createElement('div');
      avatar.className = 'talent-avatar';

      if (profile.avatar_path) {
        const avatarUrl = await getSignedMediaUrl(profile.avatar_path, 'tap-avatars');
        const image = document.createElement('img');
        image.src = avatarUrl;
        image.alt = '';
        image.loading = 'lazy';
        if (avatarUrl) avatar.append(image);
        else avatar.textContent = profileLabel(profile).slice(0, 1).toUpperCase();
      } else {
        avatar.textContent = profileLabel(profile).slice(0, 1).toUpperCase();
        avatar.setAttribute('aria-hidden', 'true');
      }

      const details = document.createElement('div');
      const name = document.createElement('h3');
      name.textContent = profileLabel(profile);
      const bio = document.createElement('p');
      bio.textContent = profile.bio || 'Artiste et membre de la communauté.';
      details.append(name, bio);
      if (profile.username) {
        const link = document.createElement('a');
        link.href = `talent.html?creator=${encodeURIComponent(profile.id)}`;
        link.textContent = `@${profile.username}`;
        details.append(link);
      }
      card.append(avatar, details);
      return card;
    }));

    talentDirectory.replaceChildren(...cards);
  }

  async function toggleFavorite(entry) {
    if (!currentUser) {
      openAuth('Connectez-vous pour enregistrer cette création dans vos favoris.');
      return;
    }

    const wasFavorite = favoriteIds.has(entry.id);
    const result = wasFavorite
      ? await supabaseClient.from('favorites').delete()
        .eq('user_id', currentUser.id).eq('entry_id', entry.id)
      : await supabaseClient.from('favorites')
        .insert({ user_id: currentUser.id, entry_id: entry.id });

    if (result.error) {
      console.error('Impossible de mettre à jour ce favori :', result.error);
      setStatus('#auth-status', 'Impossible de modifier ce favori. Réessayez.', true);
      return;
    }

    if (wasFavorite) favoriteIds.delete(entry.id);
    else favoriteIds.add(entry.id);

    query('#favorite-count').textContent = String(favoriteIds.size);
    await refreshPublicFeed();
    await loadFavorites();
  }

  function showEntry(entry, openCollaboration = false) {
    activeEntry = entry;
    query('#dialog-title').textContent = entry.title;
    query('#dialog-description').textContent = entry.description || 'Projet partagé avec TAPÉ CRÉER.';
    const collaborationButton = query('#dialog-collab');
    collaborationButton.hidden = entry.entry_type !== 'project' || currentUser?.id === entry.creator_id;
    query('#collaboration-form').hidden = !openCollaboration;
    setStatus('#collaboration-status', '');
    if (!projectDialog.open) projectDialog.showModal();
    if (openCollaboration) query('#collaboration-message').focus();
  }

  query('#dialog-collab')?.addEventListener('click', () => {
    if (!currentUser) {
      projectDialog.close();
      openAuth('Connectez-vous pour proposer une collaboration.');
      return;
    }
    query('#collaboration-form').hidden = false;
    query('#collaboration-message').focus();
  });

  projectDialog.addEventListener('close', () => {
    activeEntry = null;
    query('#dialog-collab').hidden = true;
    query('#collaboration-form').hidden = true;
  });

  query('#collaboration-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser || !activeEntry) {
      openAuth('Connectez-vous pour proposer une collaboration.');
      return;
    }

    const submit = event.currentTarget.querySelector('[type="submit"]');
    submit.disabled = true;
    const { error } = await supabaseClient.from('collaboration_requests').insert({
      requester_id: currentUser.id,
      owner_id: activeEntry.creator_id,
      entry_id: activeEntry.id,
      message: query('#collaboration-message').value.trim()
    });
    submit.disabled = false;

    if (error) {
      console.error('Échec de l’envoi de la demande de collaboration :', error);
      setStatus('#collaboration-status', 'La demande n’a pas pu être envoyée. Réessayez.', true);
      return;
    }

    event.currentTarget.reset();
    setStatus('#collaboration-status', 'Votre demande a bien été envoyée.');
  });

  queryAll('.member-nav [data-panel]').forEach((button) => {
    button.addEventListener('click', () => {
      queryAll('.member-nav [data-panel]').forEach((item) => {
        item.setAttribute('aria-current', String(item === button ? 'page' : 'false'));
      });
      queryAll('.member-panel').forEach((panel) => {
        panel.hidden = panel.id !== button.dataset.panel;
      });
      if (button.dataset.panel === 'favorites-panel') {
        void loadFavorites().catch((error) => {
          console.error('Erreur pendant le chargement des favoris :', error);
          renderEmpty(query('#favorites-feed'), 'Impossible de charger vos favoris.');
        });
      }
      if (button.dataset.panel === 'notifications-panel') {
        void loadNotifications().catch((error) => {
          console.error('Erreur pendant le chargement des notifications :', error);
          renderEmpty(query('#notification-list'), 'Impossible de charger les notifications.');
        });
      }
    });
  });

  function setMemberVisibility(user) {
    if (sessionInitialized && currentUser?.id === user?.id) return;
    if (currentUser?.id !== user?.id) currentProfile = null;
    sessionInitialized = true;
    currentUser = user;
    memberSpace.hidden = !user;
    queryAll('[data-open-auth]').forEach((button) => {
      button.setAttribute('aria-expanded', 'false');
    });
    query('#account-popover').hidden = true;
    void renderAccountMenu();

    if (user) {
      query('#member-email').textContent = user.email || '';
      const profileRequested = window.location.hash === '#modifier-profil';
      queryAll('.member-panel').forEach((panel) => {
        panel.hidden = panel.id !== (profileRequested ? 'profile-panel' : 'dashboard-panel');
      });
      queryAll('.member-nav [data-panel]').forEach((button) => {
        button.setAttribute('aria-current', String(
          button.dataset.panel === (profileRequested ? 'profile-panel' : 'dashboard-panel') ? 'page' : 'false'
        ));
      });
      void loadMemberData();
      void refreshPublicFeed();
      if (
        window.location.hash === '#espace-utilisateur' ||
        window.location.hash === '#modifier-profil' ||
        authDialog.open
      ) {
        requestAnimationFrame(() => memberSpace.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      }
    } else {
      currentProfile = null;
      favoriteIds.clear();
      query('#member-email').textContent = '';
      query('#member-name').textContent = 'créateur·ice';
      void renderAccountMenu(null);
      if (projectDialog.open) projectDialog.close();
      void refreshPublicFeed();
    }
  }

  async function ensureProfile(user) {
    const { data, error } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (error) throw new Error(`Impossible de charger votre profil : ${error.message}`);
    if (data) {
      const username = user.user_metadata?.username;
      if (!data.username && username) {
        const { data: updatedProfile, error: updateError } = await supabaseClient
          .from('profiles')
          .update({ username })
          .eq('id', user.id)
          .select()
          .single();
        if (updateError) throw new Error(`Impossible d’enregistrer votre pseudo : ${updateError.message}`);
        return updatedProfile;
      }
      return data;
    }

    const displayName = user.user_metadata?.display_name || user.user_metadata?.full_name || '';
    const { error: insertError } = await supabaseClient
      .from('profiles')
      .insert({
        id: user.id,
        display_name: displayName,
        username: user.user_metadata?.username || null
      });
    if (insertError) throw new Error(`Impossible de créer votre profil : ${insertError.message}`);

    const { data: createdProfile, error: createdError } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    if (createdError) throw new Error(`Impossible de relire votre profil : ${createdError.message}`);
    return createdProfile;
  }

  async function loadMemberData() {
    if (!currentUser) return;
    try {
      currentProfile = await ensureProfile(currentUser);
      await renderAccountMenu(currentProfile);
      await populateProfileForm();
      query('#member-name').textContent = currentProfile.display_name || 'créateur·ice';
      await Promise.all([loadMyEntries(), loadFavorites(), loadNotifications(), loadActivity()]);
    } catch (error) {
      console.error('Impossible de charger votre espace utilisateur :', error);
      setStatus('#profile-status', error.message || 'Impossible de charger votre espace.', true);
    }
  }

  async function populateProfileForm() {
    const form = query('#profile-form');
    if (!form || !currentProfile) return;
    form.elements.display_name.value = currentProfile.display_name || '';
    form.elements.username.value = currentProfile.username || '';
    form.elements.bio.value = currentProfile.bio || '';
    form.elements.is_public.checked = currentProfile.is_public;
    form.elements.password.value = '';
    const preview = query('#profile-avatar-preview');
    if (currentProfile.avatar_path) {
      const url = await getSignedMediaUrl(currentProfile.avatar_path, 'tap-avatars');
      if (url) {
        const image = document.createElement('img');
        image.src = url;
        image.alt = `Photo de profil de ${currentProfile.display_name || 'votre compte'}`;
        preview.replaceChildren(image);
        return;
      }
    }
    renderEmpty(preview, 'Aucune photo de profil enregistrée.');
  }

  async function uploadMedia(bucket, file, userId, upsert = false) {
    if (!file) return null;
    if (file.size > (bucket === 'tap-avatars' ? 5 : 20) * 1024 * 1024) {
      throw new Error(bucket === 'tap-avatars'
        ? 'La photo de profil doit faire 5 Mo maximum.'
        : 'Le fichier doit faire 20 Mo maximum.');
    }
    if (!mediaTypes.has(file.type) || (bucket === 'tap-avatars' && !file.type.startsWith('image/'))) {
      throw new Error('Ce format de fichier n’est pas pris en charge.');
    }

    const extension = file.type.split('/')[1].replace('jpeg', 'jpg');
    const path = `${userId}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabaseClient.storage.from(bucket).upload(path, file, {
      upsert,
      contentType: file.type,
      cacheControl: '3600'
    });
    if (error) throw new Error(`Échec de l’envoi du fichier : ${error.message}`);
    return { path, type: file.type };
  }

  query('#profile-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser) return openAuth();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    setStatus('#profile-status', 'Enregistrement du profil…');
    let uploadedAvatar = null;
    let profileSaved = false;
    try {
      const avatarFile = form.elements.avatar.files[0];
      const newPassword = form.elements.password.value;
      if (avatarFile) uploadedAvatar = await uploadMedia('tap-avatars', avatarFile, currentUser.id);

      const updatedProfile = {
        display_name: form.elements.display_name.value.trim(),
        username: form.elements.username.value.trim() || null,
        bio: form.elements.bio.value.trim(),
        is_public: form.elements.is_public.checked
      };
      if (uploadedAvatar) updatedProfile.avatar_path = uploadedAvatar.path;

      const { data, error } = await supabaseClient.from('profiles')
        .update(updatedProfile).eq('id', currentUser.id).select().single();
      if (error) throw new Error(error.code === '23505'
        ? 'Ce nom d’utilisateur est déjà pris.'
        : `Impossible d’enregistrer le profil : ${error.message}`);

      currentProfile = data;
      profileSaved = true;
      query('#member-name').textContent = data.display_name || 'créateur·ice';
      await renderAccountMenu(data);
      form.elements.avatar.value = '';
      await populateProfileForm();
      if (newPassword) {
        const { error: passwordError } = await supabaseClient.auth.updateUser({ password: newPassword });
        if (passwordError) {
          throw new Error(`Votre profil est enregistré, mais le mot de passe n’a pas été modifié : ${passwordError.message}`);
        }
      }
      setStatus('#profile-status', newPassword
        ? 'Votre profil et votre mot de passe ont été mis à jour.'
        : 'Votre profil a été mis à jour.');
      void refreshPublicFeed();
    } catch (error) {
      console.error('Échec de la mise à jour du profil :', error);
      setStatus(
        '#profile-status',
        profileSaved
          ? error.message || 'Votre profil est enregistré, mais une autre modification a échoué.'
          : error.message || 'Impossible d’enregistrer le profil.',
        true
      );
      if (uploadedAvatar && !profileSaved) {
        const { error: cleanupError } = await supabaseClient.storage
          .from('tap-avatars').remove([uploadedAvatar.path]);
        if (cleanupError) console.error('Le portrait envoyé mais non associé au profil n’a pas pu être supprimé :', cleanupError);
      }
    } finally {
      submit.disabled = false;
    }
  });

  async function loadMyEntries() {
    const { data, error } = await supabaseClient
      .from('creative_entries')
      .select('*')
      .eq('creator_id', currentUser.id)
      .order('created_at', { ascending: false });
    if (error) throw new Error(`Impossible de charger vos créations : ${error.message}`);

    const entries = data || [];
    query('#entry-count').textContent = String(entries.length);
    const list = query('#member-entry-list');
    if (!entries.length) {
      renderEmpty(list, 'Vous n’avez pas encore publié de création.');
      return;
    }

    const nodes = [];
    for (const entry of entries) {
      const item = document.createElement('article');
      item.className = 'member-entry';
      const thumb = document.createElement('div');
      thumb.className = 'member-entry-thumb';
      const url = await getSignedMediaUrl(entry.media_path);
      if (url && entry.media_type?.startsWith('image/')) {
        const image = document.createElement('img');
        image.alt = '';
        image.src = url;
        thumb.append(image);
      } else {
        thumb.textContent = 'TC';
      }
      const copy = document.createElement('div');
      const title = document.createElement('h4');
      title.textContent = entry.title;
      const status = document.createElement('p');
      status.textContent = `${entry.category} · ${entry.status === 'published' ? 'Publié' : 'Brouillon'}`;
      copy.append(title, status);
      const actions = document.createElement('div');
      actions.className = 'member-entry-actions';
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Modifier';
      edit.addEventListener('click', () => editEntry(entry));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.dataset.action = 'delete';
      remove.textContent = 'Supprimer';
      remove.addEventListener('click', () => deleteEntry(entry));
      actions.append(edit, remove);
      item.append(thumb, copy, actions);
      nodes.push(item);
    }
    list.replaceChildren(...nodes);
  }

  function editEntry(entry) {
    const form = query('#creation-form');
    form.elements.entry_id.value = entry.id;
    form.elements.entry_type.value = entry.entry_type;
    form.elements.title.value = entry.title;
    form.elements.category.value = entry.category;
    form.elements.description.value = entry.description || '';
    form.elements.status.value = entry.status;
    form.elements.media.value = '';
    query('#cancel-edit').hidden = false;
    query('#creation-title').scrollIntoView({ behavior: 'smooth', block: 'center' });
    form.elements.title.focus({ preventScroll: true });
  }

  function resetEntryEditor() {
    const form = query('#creation-form');
    form.reset();
    form.elements.entry_id.value = '';
    query('#cancel-edit').hidden = true;
    setStatus('#creation-status-message', '');
  }

  query('#cancel-edit')?.addEventListener('click', resetEntryEditor);

  async function deleteEntry(entry) {
    if (!window.confirm(`Supprimer « ${entry.title} » et son fichier associé ? Cette action est définitive.`)) return;
    const { error } = await supabaseClient.from('creative_entries').delete().eq('id', entry.id);
    if (error) {
      console.error('Impossible de supprimer cette création :', error);
      setStatus('#creation-status-message', 'La création n’a pas pu être supprimée. Réessayez.', true);
      return;
    }
    if (entry.media_path) {
      const { error: mediaError } = await supabaseClient.storage.from('tap-creations').remove([entry.media_path]);
      if (mediaError) console.error('La création a été supprimée, mais son fichier doit être supprimé séparément :', mediaError);
      signedUrlCache.delete(entry.media_path);
    }
    setStatus('#creation-status-message', 'La création a été supprimée.');
    try {
      await refreshCreations();
    } catch (error) {
      console.error('La création a été supprimée mais la liste n’a pas pu être actualisée :', error);
      setStatus('#creation-status-message', 'Création supprimée. Impossible d’actualiser la liste pour le moment.', true);
    }
  }

  async function refreshCreations() {
    await Promise.all([loadMyEntries(), refreshPublicFeed(), loadActivity()]);
  }

  query('#creation-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!currentUser) return openAuth();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    setStatus('#creation-status-message', 'Enregistrement de votre création…');
    let uploaded = null;
    let previousMediaPath = null;
    let entrySaved = false;

    try {
      const entryId = form.elements.entry_id.value;
      const mediaFile = form.elements.media.files[0];
      if (mediaFile) uploaded = await uploadMedia('tap-creations', mediaFile, currentUser.id);
      if (entryId) {
        const { data: previous, error: previousError } = await supabaseClient
          .from('creative_entries').select('media_path').eq('id', entryId).single();
        if (previousError) throw new Error(`Impossible de charger la création : ${previousError.message}`);
        previousMediaPath = previous.media_path;
      }

      const changes = {
        entry_type: form.elements.entry_type.value,
        title: form.elements.title.value.trim(),
        description: form.elements.description.value.trim(),
        category: form.elements.category.value,
        status: form.elements.status.value
      };
      if (uploaded) {
        changes.media_path = uploaded.path;
        changes.media_type = uploaded.type;
      }

      const request = entryId
        ? supabaseClient.from('creative_entries').update(changes).eq('id', entryId)
        : supabaseClient.from('creative_entries').insert({ ...changes, creator_id: currentUser.id });
      const { error } = await request;
      if (error) throw new Error(`Impossible d’enregistrer la création : ${error.message}`);
      entrySaved = true;

      if (uploaded && previousMediaPath && previousMediaPath !== uploaded.path) {
        const { error: cleanupError } = await supabaseClient.storage
          .from('tap-creations').remove([previousMediaPath]);
        if (cleanupError) console.error('La création est à jour, mais son ancien fichier doit être supprimé séparément :', cleanupError);
      }

      resetEntryEditor();
      setStatus('#creation-status-message', 'Votre création a été enregistrée.');
      await refreshCreations();
    } catch (error) {
      console.error('Échec de l’enregistrement de la création :', error);
      setStatus(
        '#creation-status-message',
        entrySaved
          ? 'Votre création est enregistrée, mais la liste n’a pas pu être actualisée.'
          : error.message || 'La création n’a pas pu être enregistrée.',
        !entrySaved
      );
      if (uploaded && !entrySaved) {
        const { error: cleanupError } = await supabaseClient.storage.from('tap-creations').remove([uploaded.path]);
        if (cleanupError) console.error('Le fichier envoyé mais non associé à une création n’a pas pu être supprimé :', cleanupError);
      }
    } finally {
      submit.disabled = false;
    }
  });

  async function loadFavorites() {
    if (!currentUser) return;
    const { data, error } = await supabaseClient.from('favorites')
      .select('entry_id').eq('user_id', currentUser.id);
    if (error) {
      console.error('Impossible de charger vos favoris :', error);
      renderEmpty(query('#favorites-feed'), 'Impossible de charger vos favoris.');
      return;
    }

    const ids = (data || []).map((item) => item.entry_id);
    favoriteIds.clear();
    ids.forEach((id) => favoriteIds.add(id));
    query('#favorite-count').textContent = String(ids.length);
    if (!ids.length) {
      renderEmpty(query('#favorites-feed'), 'Les œuvres que vous aimez apparaîtront ici.');
      return;
    }

    const { data: entries, error: entryError } = await supabaseClient
      .from('creative_entries').select('*').in('id', ids).eq('status', 'published')
      .order('created_at', { ascending: false });
    if (entryError) {
      console.error('Impossible de charger les œuvres favorites :', entryError);
      renderEmpty(query('#favorites-feed'), 'Impossible de charger les œuvres favorites.');
      return;
    }
    try {
      const profiles = await loadCreatorProfiles(entries || []);
      await renderFeed(query('#favorites-feed'), entries || [], profiles);
    } catch (profileError) {
      console.error('Impossible de charger les profils des œuvres favorites :', profileError);
      await renderFeed(query('#favorites-feed'), entries || []);
    }
  }

  async function loadNotifications() {
    if (!currentUser) return;
    const { data, error } = await supabaseClient.from('notifications')
      .select('id,type,message,created_at,read_at')
      .eq('user_id', currentUser.id)
      .order('created_at', { ascending: false })
      .limit(25);
    if (error) {
      console.error('Impossible de charger les notifications :', error);
      renderEmpty(query('#notification-list'), 'Impossible de charger les notifications.');
    } else {
      const notifications = data || [];
      const unread = notifications.filter((notification) => !notification.read_at).length;
      query('#notification-count').textContent = unread ? String(unread) : '';
      if (!notifications.length) {
        renderEmpty(query('#notification-list'), 'Aucune notification.');
      } else {
        const items = notifications.map((notification) => {
          const item = document.createElement('article');
          item.className = 'notification-item';
          const text = document.createElement('p');
          text.textContent = notification.message;
          const date = document.createElement('small');
          date.textContent = `${notification.type === 'collaboration' ? 'Collaboration' : 'Notification'} · ${readableDate(notification.created_at)}`;
          item.append(text, date);
          if (!notification.read_at) {
            const markRead = document.createElement('button');
            markRead.type = 'button';
            markRead.textContent = 'Marquer comme lu';
            markRead.addEventListener('click', () => markNotificationRead(notification.id));
            item.append(markRead);
          }
          return item;
        });
        query('#notification-list').replaceChildren(...items);
      }
    }

    await loadCollaborationRequests();
  }

  async function markNotificationRead(id) {
    const { error } = await supabaseClient.from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id).eq('user_id', currentUser.id);
    if (error) {
      console.error('Impossible de marquer la notification comme lue :', error);
      setStatus('#auth-status', 'La notification n’a pas pu être mise à jour.', true);
      return;
    }
    await loadNotifications();
  }

  async function loadCollaborationRequests() {
    const { data: requests, error } = await supabaseClient.from('collaboration_requests')
      .select('*').eq('owner_id', currentUser.id)
      .order('created_at', { ascending: false }).limit(25);
    if (error) {
      console.error('Impossible de charger les demandes de collaboration :', error);
      renderEmpty(query('#collaboration-list'), 'Impossible de charger les demandes de collaboration.');
      return;
    }
    query('#request-count').textContent = String(
      (requests || []).filter((request) => request.status === 'pending').length
    );
    if (!requests?.length) {
      renderEmpty(query('#collaboration-list'), 'Aucune demande en attente.');
      return;
    }

    const requesterIds = [...new Set(requests.map((request) => request.requester_id))];
    const { data: profiles, error: profileError } = await supabaseClient
      .from('profiles').select('id,display_name,username').in('id', requesterIds);
    if (profileError) console.error('Impossible de charger les profils des demandeurs :', profileError);
    const profileMap = new Map((profiles || []).map((profile) => [profile.id, profile]));
    const requestItems = requests.map((request) => {
      const item = document.createElement('article');
      item.className = 'collaboration-item';
      const body = document.createElement('p');
      body.textContent = request.message;
      const date = document.createElement('small');
      date.textContent = `${profileLabel(profileMap.get(request.requester_id))} · ${request.status} · ${readableDate(request.created_at)}`;
      item.append(body, date);
      if (request.status === 'pending') {
        const actions = document.createElement('div');
        actions.className = 'collaboration-actions';
        for (const status of ['accepted', 'declined']) {
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.action = status === 'accepted' ? 'accept' : 'decline';
          button.textContent = status === 'accepted' ? 'Accepter' : 'Décliner';
          button.addEventListener('click', () => updateCollaborationRequest(request.id, status));
          actions.append(button);
        }
        item.append(actions);
      }
      return item;
    });
    query('#collaboration-list').replaceChildren(...requestItems);
  }

  async function updateCollaborationRequest(id, status) {
    const { error } = await supabaseClient.from('collaboration_requests')
      .update({ status }).eq('id', id).eq('owner_id', currentUser.id);
    if (error) {
      console.error('Impossible de mettre à jour cette collaboration :', error);
      setStatus('#auth-status', 'La demande n’a pas pu être mise à jour.', true);
      return;
    }
    await loadCollaborationRequests();
  }

  async function loadActivity() {
    if (!currentUser) return;
    const { data: entries, error } = await supabaseClient.from('creative_entries')
      .select('id,title,status,created_at').eq('creator_id', currentUser.id)
      .order('created_at', { ascending: false }).limit(5);
    if (error) {
      console.error('Impossible de charger vos activités :', error);
      renderEmpty(query('#activity-list'), 'Impossible de charger vos activités.');
      return;
    }
    if (!entries?.length) {
      renderEmpty(query('#activity-list'), 'Vos activités apparaîtront ici.');
      return;
    }

    const activities = entries.map((entry) => {
      const item = document.createElement('article');
      item.className = 'notification-item';
      const text = document.createElement('p');
      text.textContent = `${entry.status === 'published' ? 'Création publiée' : 'Brouillon enregistré'} : ${entry.title}`;
      const date = document.createElement('small');
      date.textContent = readableDate(entry.created_at);
      item.append(text, date);
      return item;
    });
    query('#activity-list').replaceChildren(...activities);
  }

  async function handleEmailAuth(event) {
    event.preventDefault();
    if (!supabaseClient) {
      setStatus('#auth-status', 'La connexion en ligne n’est pas configurée. Vérifiez les variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.', true);
      return;
    }
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const action = authMode;
    const submitButtons = queryAll('button[type="submit"]', form);
    submitButtons.forEach((button) => { button.disabled = true; });
    setStatus('#auth-status', action === 'signup' ? 'Création du compte…' : 'Connexion…');

    const email = form.elements.email.value.trim();
    const password = form.elements.password.value;
    const result = action === 'signup'
      ? await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: form.elements.display_name.value.trim(),
            username: form.elements.username.value.trim()
          },
          emailRedirectTo: memberRedirectUrl()
        }
      })
      : await supabaseClient.auth.signInWithPassword({ email, password });

    try {
      if (result.error) {
        console.error('Échec de l’authentification par e-mail :', result.error);
        setStatus('#auth-status', result.error.message || 'La connexion a échoué.', true);
        return;
      }

      if (action === 'signup' && !result.data.session) {
        setStatus('#auth-status', 'Compte créé. Confirmez votre adresse e-mail grâce au message reçu avant de vous connecter.');
        return;
      }

      if (result.data.session) {
        setStatus('#auth-status', 'Connexion réussie.');
        authDialog.close();
      }
    } finally {
      submitButtons.forEach((button) => { button.disabled = false; });
    }
  }

  authForm.addEventListener('submit', (event) => {
    void handleEmailAuth(event).catch((error) => {
      console.error('Erreur inattendue pendant l’authentification :', error);
      setStatus('#auth-status', 'La connexion n’a pas abouti. Vérifiez la configuration du service et réessayez.', true);
      queryAll('button[type="submit"]', authForm).forEach((button) => { button.disabled = false; });
    });
  });

  document.addEventListener('pointerdown', (event) => {
    const accountMenu = query('.account-menu');
    if (accountMenu && event.target instanceof Node && !accountMenu.contains(event.target)) {
      query('#account-popover').hidden = true;
      query('[data-open-auth]')?.setAttribute('aria-expanded', 'false');
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      query('#account-popover').hidden = true;
      query('[data-open-auth]')?.setAttribute('aria-expanded', 'false');
    }
  });

  query('#auth-mode-toggle')?.addEventListener('click', () => {
    setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
    setStatus('#auth-status', '');
    query(authMode === 'signup' ? '#auth-name' : '#auth-email')?.focus();
  });

  queryAll('[data-provider]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!supabaseClient) {
        setStatus('#auth-status', 'La connexion sociale n’est pas configurée. Vérifiez les variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY.', true);
        return;
      }
      button.disabled = true;
      try {
        const { error } = await supabaseClient.auth.signInWithOAuth({
          provider: button.dataset.provider,
          options: {
            redirectTo: memberRedirectUrl()
          }
        });
        button.disabled = false;
        if (error) {
          console.error(`Échec de la connexion via ${button.dataset.provider} :`, error);
          setStatus('#auth-status', error.message || `Impossible de se connecter avec ${button.dataset.provider}.`, true);
        }
      } catch (error) {
        button.disabled = false;
        console.error(`Erreur réseau pendant la connexion via ${button.dataset.provider} :`, error);
        setStatus('#auth-status', 'La connexion sociale n’a pas abouti. Vérifiez votre connexion et réessayez.', true);
      }
    });
  });

  queryAll('[data-open-auth]').forEach((button) => {
    button.addEventListener('click', () => {
      if (currentUser) {
        const popover = query('#account-popover');
        popover.hidden = !popover.hidden;
        button.setAttribute('aria-expanded', String(!popover.hidden));
        return;
      }
      if (platformNavigation?.classList.contains('is-open')) platformMenuButton?.click();
      openAuth();
    });
  });

  query('.auth-close')?.addEventListener('click', () => authDialog.close());
  authDialog.addEventListener('click', (event) => {
    if (event.target === authDialog) authDialog.close();
  });

  const signOut = async () => {
    if (!supabaseClient) return;
    try {
      const { error } = await supabaseClient.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error('Impossible de fermer votre session :', error);
      setStatus('#auth-status', 'La déconnexion n’a pas abouti. Réessayez.', true);
      openAuth('La déconnexion n’a pas abouti. Réessayez.');
    }
  };
  query('#sign-out')?.addEventListener('click', () => void signOut());
  query('#account-sign-out')?.addEventListener('click', () => void signOut());

  if (!window.TAPE_SUPABASE_URL || !window.TAPE_SUPABASE_ANON_KEY) {
    setStatus('#auth-status', 'La galerie dynamique et les comptes seront activés dès que les variables Supabase seront configurées.');
  } else {
    supabaseClient = createClient(
      window.TAPE_SUPABASE_URL,
      window.TAPE_SUPABASE_ANON_KEY
    );

    const { data } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => {
        setMemberVisibility(session?.user || null);
      });
    });
    window.addEventListener('pagehide', () => data.subscription.unsubscribe(), { once: true });

    supabaseClient.auth.getSession().then(({ data: sessionData, error }) => {
      if (error) throw error;
      setMemberVisibility(sessionData.session?.user || null);
    }).catch((error) => {
      console.error('Impossible de restaurer la session :', error);
      setStatus('#auth-status', 'Impossible de vérifier la session. Rechargez la page ou reconnectez-vous.', true);
    });
  }

  return { getClient, openAuth };
})();
