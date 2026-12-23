import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, Connect } from 'vite';

const ALLOWED_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogv', '.mkv']);
const MAX_UPLOAD_BYTES = 512 * 1024 * 1024; // 512 MB

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.ogv': 'video/ogg',
  '.mkv': 'video/x-matroska',
};

export interface MovieFileMeta {
  name: string;
  url: string;
  size: number;
  modifiedAt: string;
  source: 'movies' | 'public/movies' | 'public/theatre';
}

function sanitizeFilename(raw: string): string {
  const base = path.basename(raw).trim();
  const ext = path.extname(base).toLowerCase();
  const stem = path
    .basename(base, path.extname(base))
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return `${stem || 'movie'}${ext}`;
}

function listMoviesInDir(
  dir: string,
  urlPrefix: string,
  source: MovieFileMeta['source'],
): MovieFileMeta[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const list: MovieFileMeta[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) continue;
    const full = path.join(dir, entry.name);
    const stat = fs.statSync(full);
    if (stat.size <= 0) continue;
    list.push({
      name: entry.name,
      url: `${urlPrefix}/${encodeURIComponent(entry.name)}`,
      size: stat.size,
      modifiedAt: stat.mtime.toISOString(),
      source,
    });
  }
  return list;
}

function streamVideoFile(filePath: string, req: IncomingMessage, res: ServerResponse): void {
  const stat = fs.statSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_BY_EXT[ext] ?? 'video/mp4';
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(range);
    if (match) {
      const start = Math.min(stat.size - 1, Number(match[1]));
      const end = match[2] ? Math.min(stat.size - 1, Number(match[2])) : stat.size - 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }
  }
  res.writeHead(200, {
    'Accept-Ranges': 'bytes',
    'Content-Length': stat.size,
    'Content-Type': contentType,
  });
  fs.createReadStream(filePath).pipe(res);
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function attachMoviesMiddleware(middlewares: Connect.Server, rootDir: string): void {
  const moviesDir = path.resolve(rootDir, 'movies');
  const publicMoviesDir = path.resolve(rootDir, 'public', 'movies');
  const publicTheatreDir = path.resolve(rootDir, 'public', 'theatre');

  middlewares.use((req, res, next) => {
    const rawUrl = req.url ?? '/';
    const urlPath = rawUrl.split('?')[0];

    if (req.method === 'GET' && urlPath === '/api/movies') {
      try {
        const primary = listMoviesInDir(moviesDir, '/movies', 'movies');
        const pub = listMoviesInDir(publicMoviesDir, '/movies', 'public/movies');
        const bundled = listMoviesInDir(publicTheatreDir, '/theatre', 'public/theatre');
        const seen = new Set(primary.map((m) => m.name));
        const merged = [
          ...primary,
          ...pub.filter((m) => !seen.has(m.name)),
          ...bundled.filter((m) => !seen.has(m.name)),
        ];
        merged.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
        sendJson(res, 200, { movies: merged, folder: 'movies' });
      } catch {
        sendJson(res, 500, { error: 'Failed to scan movies directory' });
      }
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/movies/upload') {
      if (!fs.existsSync(moviesDir)) {
        fs.mkdirSync(moviesDir, { recursive: true });
      }
      const rawHeader = req.headers['x-file-name'];
      const rawName = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
      if (!rawName) {
        sendJson(res, 400, { error: 'Missing x-file-name header' });
        return;
      }
      let decodedName = rawName;
      try {
        decodedName = decodeURIComponent(rawName);
      } catch {
        decodedName = rawName;
      }
      const safeName = sanitizeFilename(decodedName);
      const ext = path.extname(safeName).toLowerCase();
      if (!ALLOWED_EXTS.has(ext)) {
        sendJson(res, 400, {
          error: `Unsupported video format (${ext || 'unknown'}). Use MP4, WebM, MOV, M4V, or OGV.`,
        });
        return;
      }

      const targetPath = path.join(moviesDir, safeName);
      const writeStream = fs.createWriteStream(targetPath);
      let totalBytes = 0;
      let aborted = false;

      req.on('data', (chunk: Buffer) => {
        if (aborted) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_UPLOAD_BYTES) {
          aborted = true;
          writeStream.destroy();
          fs.unlink(targetPath, () => undefined);
          if (!res.headersSent) {
            sendJson(res, 413, { error: 'Video exceeds 512 MB limit' });
          }
          req.destroy();
        }
      });
      req.on('error', () => {
        if (aborted) return;
        aborted = true;
        writeStream.destroy();
        fs.unlink(targetPath, () => undefined);
        if (!res.headersSent) {
          sendJson(res, 500, { error: 'Upload stream interrupted' });
        }
      });
      writeStream.on('error', () => {
        if (aborted) return;
        aborted = true;
        fs.unlink(targetPath, () => undefined);
        if (!res.headersSent) {
          sendJson(res, 500, { error: 'Failed to save movie file' });
        }
      });
      writeStream.on('finish', () => {
        if (aborted) return;
        if (totalBytes === 0) {
          fs.unlink(targetPath, () => undefined);
          sendJson(res, 400, { error: 'Uploaded video file was empty' });
          return;
        }
        const stat = fs.statSync(targetPath);
        sendJson(res, 200, {
          ok: true,
          movie: {
            name: safeName,
            url: `/movies/${encodeURIComponent(safeName)}`,
            size: stat.size,
            modifiedAt: stat.mtime.toISOString(),
            source: 'movies',
          },
        });
      });

      req.pipe(writeStream);
      return;
    }

    if (req.method === 'DELETE' && urlPath.startsWith('/api/movies/')) {
      const safeName = sanitizeFilename(decodeURIComponent(urlPath.slice('/api/movies/'.length)));
      const targetPath = path.join(moviesDir, safeName);
      if (!fs.existsSync(targetPath)) {
        sendJson(res, 404, { error: 'Movie not found in movies folder' });
        return;
      }
      fs.unlinkSync(targetPath);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && urlPath.startsWith('/movies/')) {
      const fileName = sanitizeFilename(decodeURIComponent(urlPath.slice('/movies/'.length)));
      const candidate = fs.existsSync(path.join(moviesDir, fileName))
        ? path.join(moviesDir, fileName)
        : path.join(publicMoviesDir, fileName);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        streamVideoFile(candidate, req, res);
        return;
      }
    }

    next();
  });
}

export function kaveriMoviesApiPlugin(): Plugin {
  return {
    name: 'kaveri-movies-api',
    configureServer(server) {
      attachMoviesMiddleware(server.middlewares, server.config.root);
    },
    configurePreviewServer(server) {
      attachMoviesMiddleware(server.middlewares, server.config.root);
    },
  };
}
