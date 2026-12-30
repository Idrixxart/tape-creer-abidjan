import { CONTACT_ENDPOINT } from './src/constants.ts';

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#primary-nav');

if (menuButton && navigation) {
  const closeMenu = () => {
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Ouvrir le menu');
    navigation.classList.remove('is-open');
    document.body.classList.remove('menu-open');
  };

  menuButton.addEventListener('click', () => {
    const opening = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(opening));
    menuButton.setAttribute('aria-label', opening ? 'Fermer le menu' : 'Ouvrir le menu');
    navigation.classList.toggle('is-open', opening);
    document.body.classList.toggle('menu-open', opening);
  });

  navigation.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) closeMenu();
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 900) closeMenu();
  });
}

const filterButtons = document.querySelectorAll('.filter-button');
const productionCards = document.querySelectorAll('.production-card');

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    filterButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    productionCards.forEach((card) => {
      card.hidden = filter !== 'tout' && card.dataset.category !== filter;
    });
  });
});

const projectDialog = document.querySelector('#project-dialog');
const dialogTitle = document.querySelector('#dialog-title');
const dialogDescription = document.querySelector('#dialog-description');
let lastProjectTrigger;

if (projectDialog && dialogTitle && dialogDescription && typeof projectDialog.showModal === 'function') {
  productionCards.forEach((card) => {
    card.addEventListener('click', () => {
      lastProjectTrigger = card;
      dialogTitle.textContent = card.dataset.title;
      dialogDescription.textContent = card.dataset.description;
      projectDialog.showModal();
      projectDialog.querySelector('.dialog-close')?.focus();
    });
  });

  projectDialog.querySelector('.dialog-close')?.addEventListener('click', () => projectDialog.close());
  projectDialog.addEventListener('click', (event) => {
    if (event.target === projectDialog) projectDialog.close();
  });
  projectDialog.addEventListener('close', () => lastProjectTrigger?.focus());
}

const contactForm = document.querySelector('#contact-form');
const formStatus = document.querySelector('#form-status');
const contactEmailLink = document.querySelector('[data-contact-email]');
let contactEmail = '';

const contactEndpoint = contactForm?.action || new URL(CONTACT_ENDPOINT, document.baseURI).href;
const contactEmailReady = contactEmailLink
  ? fetch(contactEndpoint, { headers: { Accept: 'application/json' } })
    .then(async (response) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
      const result = await response.json();
      if (typeof result.email !== 'string') throw new Error('L’adresse de contact n’a pas été fournie par le serveur.');
      contactEmail = result.email;
      contactEmailLink.href = `mailto:${contactEmail}`;
      const label = contactEmailLink.firstChild;
      if (label?.nodeType === Node.TEXT_NODE) label.textContent = `${contactEmail} `;
    })
    .catch((error) => {
      console.error('Impossible de charger l’adresse de contact depuis le serveur :', error);
    })
  : Promise.resolve();

if (contactForm && formStatus) {
  const startedAtField = contactForm.elements.namedItem('started_at');
  if (startedAtField instanceof HTMLInputElement) {
    contactForm.addEventListener('focusin', (event) => {
      if (event.target instanceof HTMLInputElement && event.target.name === 'website') return;
      if (!startedAtField.value) startedAtField.value = String(Date.now());
    });
  }

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;

    const data = new FormData(contactForm);
    const subject = `[TAPÉ CRÉER] ${data.get('subject')}`;
    const body = [
      `Nom : ${data.get('name')}`,
      `E-mail : ${data.get('email')}`,
      '',
      data.get('message')
    ].join('\n');

    const submitButton = contactForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    formStatus.textContent = 'Envoi de votre message…';

    try {
      const response = await fetch(contactForm.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(data))
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Le message n’a pas pu être envoyé.');

      contactForm.reset();
      formStatus.textContent = result.message || 'Votre message a bien été envoyé. Merci.';
    } catch (error) {
      formStatus.textContent = error instanceof Error
        ? `${error.message} Votre application de messagerie va préparer le message.`
        : 'Le formulaire est indisponible. Votre application de messagerie va préparer le message.';
      await contactEmailReady;
      if (contactEmail) {
        window.location.href = `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      }
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
}

const year = document.querySelector('#current-year');
if (year) year.textContent = String(new Date().getFullYear());

const mediaSequences = document.querySelectorAll('[data-video-sequence]');
const reducedMotionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const reducedDataPreference = navigator.connection?.saveData === true;

if (mediaSequences.length && !reducedMotionPreference.matches && !reducedDataPreference) {
  const mediaQuery = window.matchMedia('(max-width: 720px)');
  const playerStates = new Map();

  const readSequence = (container) => {
    const attribute = mediaQuery.matches ? 'data-video-sequence-mobile' : 'data-video-sequence';
    const value = container.getAttribute(attribute) || container.getAttribute('data-video-sequence');
    return value.split('|').filter(Boolean);
  };

  const startSequence = (container) => {
    const state = playerStates.get(container);
    if (!state || state.started || !state.visible) return;

    state.started = true;
    state.sources = readSequence(container);
    state.players = [...container.querySelectorAll('.media-sequence-video')];
    if (!state.sources.length || state.players.length < 2) return;

    const startClip = (clipIndex, playerIndex, attempts = 0) => {
      if (!state.visible) {
        state.started = false;
        return;
      }
      if (attempts >= state.sources.length) {
        state.started = false;
        container.classList.remove('is-playing');
        state.players.forEach((player) => player.classList.remove('is-active'));
        return;
      }

      const player = state.players[playerIndex];
      player.muted = true;
      player.playsInline = true;
      player.preload = 'metadata';
      player.src = state.sources[clipIndex];

      const onReady = async () => {
        player.removeEventListener('error', onError);
        if (!state.visible) {
          player.pause();
          state.started = false;
          return;
        }

        try {
          await player.play();
        } catch (error) {
          console.error('La lecture automatique de la vidéo de fond a échoué :', error);
          state.started = false;
          return;
        }

        const previousPlayer = state.players[state.activePlayer];
        player.classList.add('is-active');
        container.classList.add('is-playing');
        state.activePlayer = playerIndex;
        state.currentClip = clipIndex;
        player.onended = () => {
          const nextClip = (clipIndex + 1) % state.sources.length;
          startClip(nextClip, 1 - playerIndex);
        };

        if (previousPlayer !== player) {
          previousPlayer.onended = null;
          previousPlayer.classList.remove('is-active');
          window.setTimeout(() => previousPlayer.pause(), 950);
        }
      };

      const onError = () => {
        player.removeEventListener('canplay', onReady);
        console.error(`Impossible de charger la vidéo de fond : ${state.sources[clipIndex]}`);
        const nextClip = (clipIndex + 1) % state.sources.length;
        startClip(nextClip, playerIndex, attempts + 1);
      };

      player.addEventListener('error', onError, { once: true });
      player.addEventListener('canplay', onReady, { once: true });
      player.load();
    };

    startClip(0, 0);
  };

  mediaSequences.forEach((container) => {
    playerStates.set(container, {
      activePlayer: 0,
      currentClip: 0,
      players: [],
      sources: [],
      started: false,
      visible: false
    });
  });

  const updateMediaVisibility = (container, isVisible) => {
    const state = playerStates.get(container);
    if (!state) return;

    state.visible = isVisible;
    if (!isVisible) {
      state.players.forEach((player) => player.pause());
      return;
    }

    if (!state.started) {
      startSequence(container);
      return;
    }

    const activePlayer = state.players[state.activePlayer];
    if (activePlayer?.ended) {
      activePlayer.onended?.();
    } else if (activePlayer?.src) {
      activePlayer.play().catch((error) => {
        console.error('La reprise de la vidéo de fond a échoué :', error);
      });
    }
  };

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => updateMediaVisibility(entry.target, entry.isIntersecting));
    }, { rootMargin: '160px 0px', threshold: 0.01 });
    mediaSequences.forEach((container) => observer.observe(container));
  } else {
    mediaSequences.forEach((container) => updateMediaVisibility(container, true));
  }

  document.addEventListener('visibilitychange', () => {
    playerStates.forEach((state, container) => {
      if (document.visibilityState === 'hidden') {
        state.players.forEach((player) => player.pause());
      } else if (state.visible) {
        updateMediaVisibility(container, true);
      }
    });
  });
}
