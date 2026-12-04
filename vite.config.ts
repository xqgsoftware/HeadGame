import { defineConfig } from 'vitest/config';

export default defineConfig(({command}) => ({
  base: './',
  server: {port: 5173, strictPort: true},
  preview: {port: 4173, strictPort: true},
  build: {target: 'es2022'},
  test: {environment: 'node', include: ['tests/**/*.test.ts']},
  plugins: [{
    name: 'local-only-network-policy',
    transformIndexHtml(html) {
      // Only the local development HMR socket gets an exception.
      return command === 'serve'
        ? html.replace("connect-src 'self';", "connect-src 'self' ws://127.0.0.1:5173;").replace("style-src 'self';", "style-src 'self' 'unsafe-inline';")
        : html;
    },
  }],
}));
