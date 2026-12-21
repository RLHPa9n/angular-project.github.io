// Copies index.html to 404.html (SPA deep-link fallback for GitHub Pages)
// and adds .nojekyll so hashed assets are served as-is.
import { copyFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const browserDir = join(process.cwd(), 'dist', 'projectCk', 'browser');
const indexFile = join(browserDir, 'index.html');

if (!existsSync(indexFile)) {
  console.error(`[postbuild-pages] Không tìm thấy ${indexFile}. Hãy chạy build trước.`);
  process.exit(1);
}

copyFileSync(indexFile, join(browserDir, '404.html'));
writeFileSync(join(browserDir, '.nojekyll'), '');
console.log('[postbuild-pages] Đã tạo 404.html và .nojekyll trong dist/projectCk/browser');
