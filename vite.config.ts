import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));

const localPageAliases: Record<string, string> = {
  '/art': '/art.html',
  '/projets': '/projets.html',
  '/talents': '/talents.html',
  '/actualites': '/actualites.html'
};

function resolveLocalPageAlias(url: string | undefined) {
  if (!url) return url;

  const [pathname, ...query] = url.split('?');
  const page = localPageAliases[pathname.replace(/\/+$/, '')];
  return page ? `${page}${query.length ? `?${query.join('?')}` : ''}` : url;
}

const localPageAliasPlugin: Plugin = {
  name: 'local-page-aliases',
  configureServer(server) {
    server.middlewares.use((request, _response, next) => {
      request.url = resolveLocalPageAlias(request.url);
      next();
    });
  },
  configurePreviewServer(server) {
    server.middlewares.use((request, _response, next) => {
      request.url = resolveLocalPageAlias(request.url);
      next();
    });
  }
};

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/tape-creer-abidjan/' : '/',
  plugins: [react(), localPageAliasPlugin],
  publicDir: 'public',
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost/tape-creer/wamp',
        changeOrigin: true
      }
    }
  },
  build: {
    emptyOutDir: true,
    chunkSizeWarningLimit: 750,
    modulePreload: {
      resolveDependencies(_filename, dependencies, { hostType }) {
        if (hostType !== 'html') return dependencies;
        return dependencies.filter(
          (dependency) => !/(?:SceneExperience|three|fiber|drei)-[^/]+\.js$/.test(dependency)
        );
      }
    },
    rollupOptions: {
      input: {
        home: resolve(root, 'index.html'),
        art: resolve(root, 'art.html'),
        talents: resolve(root, 'talents.html'),
        projets: resolve(root, 'projets.html'),
        actualites: resolve(root, 'actualites.html'),
        projet: resolve(root, 'projet.html'),
        article: resolve(root, 'article.html'),
        talent: resolve(root, 'talent.html'),
        admin: resolve(root, 'admin.html')
      },
      output: {
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return;
          if (/\/(react|react-dom|scheduler|react-reconciler)\//.test(id)) return 'react';
          if (/\/@react-three\/drei\//.test(id)) return 'drei';
          if (/\/@react-three\/fiber\//.test(id)) return 'fiber';
          if (/\/three\//.test(id)) return 'three';
          if (/\/@supabase\//.test(id)) return 'supabase';
          if (/\/gsap\//.test(id)) return 'gsap';
        }
      }
    }
  }
});
