import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://jans-radhaus.pages.dev',
  server: { host: true, port: 4321 },
});
