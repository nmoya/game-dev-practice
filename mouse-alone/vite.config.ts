import { defineConfig } from 'vite';
import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export default defineConfig({
  base: './',
  server: { watch: { ignored: ['**/reviews/**'] } },
  plugins: [
    {
      name: 'local-house-reviews',
      configureServer(server) {
        const root = join(server.config.root, 'reviews');
        server.middlewares.use('/__reviews', async (req, res) => {
          if (
            req.method !== 'POST' ||
            req.headers['content-type'] !== 'application/json' ||
            req.headers['sec-fetch-site'] !== 'same-origin'
          ) {
            res.writeHead(403).end();
            return;
          }
          let staging: string | undefined;
          try {
            let body = '';
            req.setEncoding('utf8');
            for await (const chunk of req) {
              body += chunk;
              if (body.length > 32 * 1024 * 1024) {
                res.writeHead(413).end();
                return;
              }
            }
            const notes = JSON.parse(body);
            if (
              !Array.isArray(notes) ||
              !notes.length ||
              !notes.every(
                (n) =>
                  typeof n?.description === 'string' &&
                  typeof n.screenshot === 'string' &&
                  n.screenshot.startsWith('data:image/jpeg;base64,'),
              )
            ) {
              res.writeHead(400).end();
              return;
            }
            await mkdir(root, { recursive: true });
            staging = await mkdtemp(join(root, '.saving-'));
            for (const [i, note] of notes.entries()) {
              const file = `${String(i + 1).padStart(3, '0')}.jpg`;
              await writeFile(join(staging, file), Buffer.from(note.screenshot.split(',')[1], 'base64'));
              note.screenshot = file;
            }
            await writeFile(join(staging, 'notes.json'), JSON.stringify(notes, null, 2) + '\n');
            const name = new Date().toISOString().replaceAll(':', '-') + '-' + staging.slice(-6);
            await rename(staging, join(root, name));
            res.end(`reviews/${name}`);
          } catch (error) {
            if (staging) await rm(staging, { recursive: true, force: true });
            res.writeHead(error instanceof SyntaxError ? 400 : 500).end();
          }
        });
      },
    },
  ],
});
