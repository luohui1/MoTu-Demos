import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const demosDir = path.join(root, 'demos');
const distDir = path.join(root, 'dist');
const manifestPath = path.join(root, 'manifest.json');

function readManifest() {
  if (!fs.existsSync(manifestPath)) return { siteTitle: '墨图 HTML 演示动画库', items: {} };
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    console.error('manifest.json 解析失败:', err);
    return { siteTitle: '墨图 HTML 演示动画库', items: {} };
  }
}

function readMeta(html, name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m1 = html.match(new RegExp(`<meta\\s+[^>]*name=["']${esc}["'][^>]*content=["']([^"']*)["'][^>]*>`, 'i'));
  if (m1) return m1[1].trim();
  const m2 = html.match(new RegExp(`<meta\\s+[^>]*content=["']([^"']*)["'][^>]*name=["']${esc}["'][^>]*>`, 'i'));
  return m2 ? m2[1].trim() : '';
}

function readTitle(html, fallback) {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m && m[1].trim() ? m[1].trim() : fallback;
}

/** 自动检测是否依赖外部 CDN 或本地多文件资源，从而决定离线导入还是在线引用 */
function detectMode(html, isMultiFile) {
  const explicit = readMeta(html, 'motu-mode').toLowerCase();
  if (explicit === 'offline' || explicit === 'online') return explicit;
  if (isMultiFile) return 'online';
  // 检查外部 script / stylesheet / iframe / media / module import / fetch
  const hasExternalRef =
    /<(?:script|link|img|video|audio|source|iframe)\b[^>]*(?:src|href)=["']\s*(?:https?:|\/\/|\.\.?\/)/i.test(html) ||
    /\b(?:import|from)\s*["']\s*(?:https?:|\/\/|\.\.?\/)/i.test(html) ||
    /\bfetch\s*\(\s*["'`]\s*(?:https?:|\/\/|\.\.?\/)/i.test(html);
  return hasExternalRef ? 'online' : 'offline';
}

function parseNameParts(stem) {
  // 支持 101-fourier / M03_wave / demo-01 等常见命名
  const m = stem.match(/^([A-Za-z]?\d{2,5})[-_\s]+(.+)$/);
  if (m) {
    return { code: m[1].toUpperCase(), slug: m[2].trim() };
  }
  return { code: stem, slug: stem };
}

function listFilesInDir(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesInDir(full));
    else out.push(full);
  }
  return out;
}

function discoverDemos(dir, relPrefix = '') {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const found = [];

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name.startsWith('_')) continue;
    const full = path.join(dir, entry.name);
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;

    if (entry.isDirectory()) {
      const indexFile = path.join(full, 'index.html');
      if (fs.existsSync(indexFile)) {
        const allFiles = listFilesInDir(full);
        found.push({
          entryFile: indexFile,
          relPath: `demos/${rel}/index.html`,
          stem: entry.name,
          isMultiFile: allFiles.length > 1
        });
      } else {
        found.push(...discoverDemos(full, rel));
      }
    } else if (/\.html?$/i.test(entry.name)) {
      found.push({
        entryFile: full,
        relPath: `demos/${rel}`,
        stem: entry.name.replace(/\.html?$/i, ''),
        isMultiFile: false
      });
    }
  }
  return found;
}

function build() {
  const manifest = readManifest();
  const overrides = manifest.items && typeof manifest.items === 'object' ? manifest.items : {};
  const discovered = discoverDemos(demosDir);
  const usedCodes = new Set();

  const items = discovered.map((entry, idx) => {
    const html = fs.readFileSync(entry.entryFile, 'utf8');
    const stat = fs.statSync(entry.entryFile);
    const parsed = parseNameParts(entry.stem);
    const manual = overrides[entry.relPath] || overrides[entry.stem] || overrides[parsed.code] || {};

    const metaCode = readMeta(html, 'motu-code');
    let code = String(manual.code || metaCode || parsed.code || String(101 + idx)).trim();
    if (usedCodes.has(code.toLowerCase())) {
      let n = 2;
      while (usedCodes.has(`${code}-${n}`.toLowerCase())) n++;
      code = `${code}-${n}`;
    }
    usedCodes.add(code.toLowerCase());

    const aliasSet = new Set();
    const addAlias = (val) => {
      const clean = String(val || '').trim();
      if (clean && clean.toLowerCase() !== code.toLowerCase()) aliasSet.add(clean);
    };
    if (parsed.slug) addAlias(parsed.slug);
    readMeta(html, 'motu-aliases')
      .split(/[,，\s]+/)
      .forEach(addAlias);
    if (Array.isArray(manual.aliases)) manual.aliases.forEach(addAlias);

    const tags = Array.from(
      new Set(
        [
          ...readMeta(html, 'motu-tags').split(/[,，]+/),
          ...(Array.isArray(manual.tags) ? manual.tags : [])
        ]
          .map((t) => String(t || '').trim())
          .filter(Boolean)
      )
    );

    const title = manual.title || readTitle(html, parsed.slug || entry.stem);
    const description = manual.description || readMeta(html, 'motu-desc') || readMeta(html, 'description') || '';
    const mode = manual.mode === 'offline' || manual.mode === 'online' ? manual.mode : detectMode(html, entry.isMultiFile);

    return {
      code,
      aliases: [...aliasSet],
      title,
      description,
      tags,
      path: entry.relPath,
      mode,
      bytes: stat.size,
      updatedAt: stat.mtime.toISOString().slice(0, 10)
    };
  });

  // 按口令自然排序（101, 102, ..., M01）
  items.sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true, sensitivity: 'base' }));

  const catalog = {
    version: 1,
    siteTitle: manifest.siteTitle || '墨图 HTML 演示动画库',
    description: manifest.description || '在墨图平板端输入口令码，一键导入互动 HTML 演示动画',
    updatedAt: new Date().toISOString(),
    items
  };

  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  fs.cpSync(demosDir, path.join(distDir, 'demos'), { recursive: true });
  fs.copyFileSync(path.join(root, 'index.html'), path.join(distDir, 'index.html'));
  fs.writeFileSync(path.join(distDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');

  console.log(`[MoTu-Demos] 已生成 ${items.length} 个演示条目 -> dist/catalog.json`);
  for (const it of items) {
    console.log(`  [${it.code}] ${it.title} (${it.mode}) -> ${it.path}${it.aliases.length ? ` 别名: ${it.aliases.join(', ')}` : ''}`);
  }
}

build();
