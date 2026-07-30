#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import {
  accessSync,
  constants as fsConstants,
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const VERIFIER = join(SCRIPT_DIR, 'verify_pngs.mjs');
const BRAND_LOGO = resolve(SCRIPT_DIR, '..', 'assets', 'tranfu-logo.png');
const REQUIRED_LAYOUTS = new Set(['center-torn-paper', 'offset-labels']);
const REQUIRED_EYEBROWS = new Set(['干货分享', 'Agent开发现场', '团队有话说']);
const SUPPORTED_ICON_EXTENSIONS = /\.(?:gif|jpe?g|png|svg|webp)$/i;
const GENERIC_ICON_PATHS = Object.freeze({
  ai: '<rect x="5" y="5" width="14" height="14" rx="4"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="10" r="1"/><path d="M9 15c1.7 1.3 4.3 1.3 6 0M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  chat: '<path d="M5 18l-2 3 5-2h9a4 4 0 0 0 4-4V7a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v7a4 4 0 0 0 2 4Z"/><path d="M7 9h10M7 13h7"/>',
  code: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18"/>',
  document: '<path d="M6 2h8l4 4v16H6zM14 2v5h5M9 12h6M9 16h6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  workflow: '<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="19" r="2.5"/><path d="M7.5 6h9M6.5 8l4.2 8.7M17.5 8l-4.2 8.7"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m4 17 5-5 4 4 3-3 5 5"/>',
  video: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 6 3-6 3z"/>',
  data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/>',
  cloud: '<path d="M7 19h11a4 4 0 0 0 .8-7.9A7 7 0 0 0 5.3 9.4 4.8 4.8 0 0 0 7 19Z"/>',
  security: '<path d="M12 2 20 5v6c0 5.2-3.2 9-8 11-4.8-2-8-5.8-8-11V5z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>',
  idea: '<path d="M9 18h6M9.5 22h5M8 14a7 7 0 1 1 8 0c-1.2.8-1.5 1.8-1.5 3h-5c0-1.2-.3-2.2-1.5-3Z"/>',
  tool: '<path d="M14.5 6.5a5 5 0 0 0-6.7 6.7L3 18l3 3 4.8-4.8a5 5 0 0 0 6.7-6.7l-3 3-3-3z"/>',
});
const ICON_PLACEMENTS = Object.freeze({
  'center-torn-paper': [
    { x: 18, y: 142, rotation: -7, opacity: 0.23 },
    { x: 842, y: 148, rotation: 6, opacity: 0.26 },
    { x: 22, y: 1120, rotation: 5, opacity: 0.21 },
    { x: 844, y: 1094, rotation: -8, opacity: 0.24 },
  ],
  'offset-labels': [
    { x: 30, y: 150, rotation: 8, opacity: 0.22 },
    { x: 836, y: 136, rotation: -6, opacity: 0.25 },
    { x: 842, y: 1124, rotation: 7, opacity: 0.21 },
    { x: 24, y: 1098, rotation: -9, opacity: 0.24 },
  ],
});

function parseArgs(argv) {
  const options = { overwrite: false, simple: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--overwrite') {
      options.overwrite = true;
    } else if (arg === '--simple') {
      options.simple = true;
    } else if (arg === '--spec' || arg === '--output-dir') {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) throw new Error(`${arg} requires a value`);
      options[arg === '--spec' ? 'specPath' : 'outputDir'] = value;
      index += 1;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  if (!options.specPath) throw new Error('--spec is required');
  if (!options.outputDir) throw new Error('--output-dir is required');
  return options;
}

function requireString(object, key) {
  if (typeof object[key] !== 'string' || object[key].trim() === '') {
    throw new Error(`spec.${key} is required`);
  }
}

function validateSpec(spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    throw new Error('spec must be a JSON object');
  }
  for (const key of ['output_basename', 'eyebrow', 'accent_phrase']) {
    requireString(spec, key);
  }
  if (!REQUIRED_EYEBROWS.has(spec.eyebrow)) {
    throw new Error('spec.eyebrow must be one of: 干货分享, Agent开发现场, 团队有话说');
  }
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(spec.output_basename)) {
    throw new Error('spec.output_basename must use lowercase letters, digits, and hyphens');
  }
  if (spec.subtitle !== null && spec.subtitle !== undefined && typeof spec.subtitle !== 'string') {
    throw new Error('spec.subtitle must be a string or null');
  }
  if (!Array.isArray(spec.decorative_icons) || spec.decorative_icons.length < 2 || spec.decorative_icons.length > 4) {
    throw new Error('spec.decorative_icons must contain two to four items');
  }

  const decorativeIconSources = new Set();
  spec.decorative_icons.forEach((icon, index) => {
    if (!icon || typeof icon !== 'object' || Array.isArray(icon)) {
      throw new Error(`spec.decorative_icons[${index}] must be an object`);
    }
    if (typeof icon.label !== 'string' || icon.label.trim() === '') {
      throw new Error(`spec.decorative_icons[${index}].label is required`);
    }
    const hasPath = Object.hasOwn(icon, 'path');
    const hasSymbol = Object.hasOwn(icon, 'symbol');
    if (hasPath === hasSymbol) {
      throw new Error(`spec.decorative_icons[${index}] must contain exactly one of path or symbol`);
    }

    let sourceKey;
    if (hasPath) {
      if (typeof icon.path !== 'string' || icon.path.trim() === '') {
        throw new Error(`spec.decorative_icons[${index}].path must be a readable image file`);
      }
      const iconPath = resolve(icon.path);
      if (!SUPPORTED_ICON_EXTENSIONS.test(iconPath)) {
        throw new Error(`spec.decorative_icons[${index}].path must be PNG, JPEG, WebP, GIF, or SVG`);
      }
      if (!statSync(iconPath).isFile()) {
        throw new Error(`spec.decorative_icons[${index}].path is not a file: ${iconPath}`);
      }
      accessSync(iconPath, fsConstants.R_OK);
      icon.path = iconPath;
      sourceKey = `path:${iconPath}`;
    } else {
      if (typeof icon.symbol !== 'string' || !Object.hasOwn(GENERIC_ICON_PATHS, icon.symbol)) {
        throw new Error(`spec.decorative_icons[${index}] has an unknown symbol`);
      }
      sourceKey = `symbol:${icon.symbol}`;
    }
    if (decorativeIconSources.has(sourceKey)) {
      throw new Error('spec.decorative_icons must use distinct icon sources');
    }
    decorativeIconSources.add(sourceKey);
  });
  if (!Array.isArray(spec.variants) || spec.variants.length !== 2) {
    throw new Error('spec.variants must contain exactly two items');
  }

  const layouts = new Set();
  const ids = new Set();
  for (const variant of spec.variants) {
    if (!variant || typeof variant !== 'object') throw new Error('each variant must be an object');
    if (!['a', 'b'].includes(variant.id)) throw new Error('variant.id must be a or b');
    if (!REQUIRED_LAYOUTS.has(variant.layout)) {
      throw new Error('variant.layout must be center-torn-paper or offset-labels');
    }
    if (!Array.isArray(variant.title_lines) || variant.title_lines.length < 1 || variant.title_lines.length > 3) {
      throw new Error(`variant ${variant.id} must have one to three title_lines`);
    }
    for (const line of variant.title_lines) {
      if (typeof line !== 'string' || line.trim() === '') {
        throw new Error(`variant ${variant.id} title_lines must be non-empty strings`);
      }
      if ([...line].length > 18) {
        throw new Error(`variant ${variant.id} has a title line longer than 18 characters`);
      }
      const visualUnits = [...line].reduce((total, character) => {
        if (/\s/u.test(character)) return total + 0.3;
        return total + (character.codePointAt(0) > 255 ? 1 : 0.6);
      }, 0);
      if (visualUnits > 10.4) {
        throw new Error(`variant ${variant.id} has a title line too wide for the safe title box`);
      }
    }
    if (!variant.title_lines.some((line) => line.includes(spec.accent_phrase))) {
      throw new Error(`spec.accent_phrase must occur in variant ${variant.id}`);
    }
    layouts.add(variant.layout);
    ids.add(variant.id);
  }
  if (layouts.size !== 2 || [...REQUIRED_LAYOUTS].some((layout) => !layouts.has(layout))) {
    throw new Error('variants must use center-torn-paper and offset-labels once each');
  }
  if (ids.size !== 2 || !ids.has('a') || !ids.has('b')) {
    throw new Error('variants must use ids a and b once each');
  }
  if (spec.variants[0].title_lines.join('\n') === spec.variants[1].title_lines.join('\n')) {
    throw new Error('variants must use different title line breaks or copy');
  }

  if (spec.image_path !== null && spec.image_path !== undefined) {
    if (typeof spec.image_path !== 'string' || spec.image_path.trim() === '') {
      throw new Error('spec.image_path must be a readable file path or null');
    }
    const imagePath = resolve(spec.image_path);
    if (!statSync(imagePath).isFile()) throw new Error(`spec.image_path is not a file: ${imagePath}`);
    accessSync(imagePath, fsConstants.R_OK);
    spec.image_path = imagePath;
  }
}

function validateOutputDirectory(outputDir) {
  const absolutePath = resolve(outputDir);
  if (!statSync(absolutePath).isDirectory()) {
    throw new Error(`output directory is not a directory: ${absolutePath}`);
  }
  accessSync(absolutePath, fsConstants.W_OK);
  return absolutePath;
}

function findChrome() {
  const directCandidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ].filter(Boolean);

  for (const candidate of directCandidates) {
    try {
      accessSync(candidate, fsConstants.X_OK);
      return candidate;
    } catch {
      // Continue through the supported candidates.
    }
  }

  for (const command of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const result = spawnSync('which', [command], { encoding: 'utf8' });
    if (result.status === 0 && result.stdout.trim()) return result.stdout.trim();
  }
  throw new Error('Chrome unavailable; searched CHROME_PATH, Google Chrome, and Chromium executables');
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderHighlightedLine(line, accentPhrase) {
  const index = line.indexOf(accentPhrase);
  if (index === -1) return escapeHtml(line);
  const before = line.slice(0, index);
  const accent = line.slice(index, index + accentPhrase.length);
  const after = line.slice(index + accentPhrase.length);
  return `${escapeHtml(before)}<span class="accent">${escapeHtml(accent)}</span>${escapeHtml(after)}`;
}

function imageMarkup(spec, layout) {
  if (!spec.image_path) return '';
  const source = escapeHtml(pathToFileURL(spec.image_path).href);
  const className = layout === 'center-torn-paper' ? 'supporting-image image-a' : 'supporting-image image-b';
  return `<div class="photo-frame ${className}"><span class="tape"></span><img src="${source}" alt="" /></div>`;
}

function decorativeIconSource(icon) {
  if (icon.path) {
    const source = escapeHtml(pathToFileURL(icon.path).href);
    return `<img src="${source}" alt="" />`;
  }
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${GENERIC_ICON_PATHS[icon.symbol]}</svg>`;
}

function decorativeIconMarkup(spec, variant, simple) {
  const selected = spec.decorative_icons.slice(0, simple ? 2 : spec.decorative_icons.length);
  const icons = variant.id === 'b' ? [...selected].reverse() : selected;
  const placements = ICON_PLACEMENTS[variant.layout];
  return icons.map((icon, index) => {
    const placement = placements[index];
    const source = decorativeIconSource(icon);
    const style = [
      `--icon-x:${placement.x}px`,
      `--icon-y:${placement.y}px`,
      `--icon-rotation:${placement.rotation}deg`,
      `--icon-opacity:${placement.opacity}`,
    ].join(';');
    return `<div class="decorative-icon" style="${style}" aria-label="${escapeHtml(icon.label)}">
      <span class="icon-layer icon-echo">${source}</span>
      <span class="icon-layer icon-primary">${source}</span>
    </div>`;
  }).join('');
}

function titleMarkup(spec, variant) {
  return variant.title_lines
    .map((line) => `<div class="title-line">${renderHighlightedLine(line, spec.accent_phrase)}</div>`)
    .join('');
}

function buildHtml(spec, variant, simple) {
  const subtitle = spec.subtitle ? `<div class="subtitle">${escapeHtml(spec.subtitle)}</div>` : '';
  const title = titleMarkup(spec, variant);
  const image = imageMarkup(spec, variant.layout);
  const decorativeIcons = decorativeIconMarkup(spec, variant, simple);
  const brandLogo = escapeHtml(pathToFileURL(BRAND_LOGO).href);
  const layoutMarkup = variant.layout === 'center-torn-paper'
    ? `
      <div class="panel panel-a">
        ${image}
        <div class="title-stack title-a" data-max-size="120">${title}</div>
      </div>
      ${subtitle}`
    : `
      <div class="stage-b">
        <div class="title-stack title-b" data-max-size="112">${title}</div>
        ${image}
      </div>
      ${subtitle}`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=1080, initial-scale=1" />
<style>
:root { --paper: #f3f2ee; --ink: #0b0b0b; --icon-ink: #454545; --red: #ff4f55; --grid: rgba(11, 11, 11, .11); }
* { box-sizing: border-box; }
html, body { margin: 0; width: 1080px; height: 1440px; overflow: hidden; }
body {
  position: relative;
  color: var(--ink);
  background-color: var(--paper);
  background-image:
    linear-gradient(var(--grid) 1px, transparent 1px),
    linear-gradient(90deg, var(--grid) 1px, transparent 1px);
  background-size: 54px 54px;
  font-family: "PingFang SC", "Hiragino Sans GB", "STHeiti", "Microsoft YaHei", Arial, sans-serif;
  letter-spacing: 0;
}
body::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: .16;
  background-image: repeating-linear-gradient(17deg, transparent 0 7px, rgba(0,0,0,.025) 8px 9px);
}
.safe { position: absolute; inset: 86px; z-index: 1; }
.topline { display: flex; justify-content: space-between; align-items: flex-start; min-height: 58px; font-size: 23px; font-weight: 800; }
.topline .rule { display: inline-block; width: 124px; height: 6px; margin-top: 17px; border-radius: 4px; background: var(--ink); }
.brand-logo { display: block; width: 196px; height: auto; margin-top: 1px; object-fit: contain; }
.decorative-icon {
  position: absolute;
  left: var(--icon-x);
  top: var(--icon-y);
  z-index: 2;
  width: 44px;
  height: 44px;
  color: var(--icon-ink);
  opacity: var(--icon-opacity);
  transform: rotate(var(--icon-rotation));
  transform-origin: center;
  mix-blend-mode: multiply;
}
.icon-layer { position: absolute; inset: 0; display: block; width: 44px; height: 44px; }
.icon-layer svg, .icon-layer img { display: block; width: 100%; height: 100%; }
.icon-layer svg { fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
.icon-layer img { object-fit: contain; filter: grayscale(1) saturate(0) contrast(1.7) brightness(.48); }
.icon-primary { opacity: .82; }
.icon-echo { opacity: .22; transform: translate(1.5px, -1px) rotate(.9deg); filter: blur(.2px); }
.panel-a {
  position: absolute;
  top: 270px;
  left: 0;
  width: 908px;
  height: 720px;
  color: white;
  background: var(--ink);
  clip-path: polygon(0 3%, 7% 1%, 15% 3%, 24% 0, 34% 3%, 44% 1%, 55% 3%, 64% 0, 74% 3%, 84% 0, 93% 2%, 100% 5%, 99% 22%, 100% 36%, 99% 54%, 100% 69%, 99% 83%, 100% 96%, 93% 99%, 84% 97%, 75% 100%, 65% 98%, 56% 100%, 47% 98%, 38% 100%, 29% 97%, 20% 100%, 11% 97%, 2% 100%, 0 94%, 1% 78%, 0 62%, 1% 46%, 0 29%, 1% 14%);
  filter: drop-shadow(12px 13px 0 rgba(0, 0, 0, .22));
}
.title-stack { font-weight: 800; letter-spacing: 0; }
.title-a { position: absolute; left: 72px; top: 150px; width: 760px; height: 430px; font-size: 120px; line-height: 1.08; }
.title-line { white-space: nowrap; }
.accent { color: var(--red); }
.subtitle {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 158px;
  padding-bottom: 20px;
  border-bottom: 4px solid var(--ink);
  font-size: 36px;
  line-height: 1.25;
  font-weight: 500;
}
.photo-frame { position: absolute; z-index: 3; width: 226px; height: 176px; padding: 10px; background: white; border: 4px solid var(--ink); box-shadow: 9px 10px 0 rgba(0,0,0,.24); }
.photo-frame img { width: 100%; height: 100%; object-fit: cover; filter: saturate(.72) contrast(1.08); }
.image-a { top: -54px; right: 44px; transform: rotate(4deg); }
.image-b { right: 26px; bottom: 55px; transform: rotate(-5deg); }
.tape { position: absolute; top: -18px; left: 66px; width: 90px; height: 32px; background: rgba(255, 79, 85, .88); transform: rotate(-3deg); }
.stage-b { position: absolute; top: 250px; left: 0; width: 908px; height: 735px; }
.title-b { position: absolute; top: 20px; left: 0; width: 900px; height: 500px; font-size: 112px; line-height: 1.08; }
.title-b .title-line { display: table; position: relative; margin-bottom: 18px; padding: 20px 42px 25px; color: white; background: var(--ink); clip-path: polygon(1% 4%, 98% 0, 100% 93%, 3% 100%, 0 51%); }
.title-b .title-line:nth-child(2) { margin-left: 78px; transform: rotate(-1.4deg); }
.title-b .title-line:nth-child(3) { margin-left: 22px; transform: rotate(.8deg); }
.title-b .accent { color: var(--red); }
.footer { position: absolute; left: 0; bottom: 0; font-size: 19px; font-weight: 800; }
.footer .mini-rule { display: block; width: 135px; margin-bottom: 18px; border-top: 4px solid var(--ink); }
body.simple .photo-frame { display: none; }
</style>
</head>
<body class="layout-${variant.id}${simple ? ' simple' : ''}" data-render-status="loading">
  <main class="safe">
    <header class="topline">
      <div><div>${escapeHtml(spec.eyebrow)}</div><span class="rule"></span></div>
      <img class="brand-logo" src="${brandLogo}" alt="TranFu" />
    </header>
    ${decorativeIcons}
    ${layoutMarkup}
    <footer class="footer">
      <span class="mini-rule"></span>关注望船夫，持续更新AI干货
    </footer>
  </main>
<script>
async function prepare() {
  await document.fonts.ready;
  const images = [...document.querySelectorAll('img')];
  for (const image of images) {
    try { await image.decode(); } catch { document.body.dataset.renderStatus = 'image-error'; return; }
  }
  const title = document.querySelector('.title-stack');
  let size = Number(title.dataset.maxSize);
  const minimum = 72;
  const overflows = () => title.scrollHeight > title.clientHeight || [...title.children].some((line) => line.scrollWidth > title.clientWidth);
  while (size > minimum && overflows()) {
    size -= 4;
    title.style.fontSize = size + 'px';
  }
  document.body.dataset.renderStatus = overflows() ? 'overflow' : 'ready';
}
prepare();
</script>
</body>
</html>`;
}

function chromeBaseArgs() {
  return [
    '--headless=new',
    '--disable-gpu',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-dev-shm-usage',
    '--disable-sync',
    '--hide-scrollbars',
    '--allow-file-access-from-files',
    '--force-device-scale-factor=1',
    '--window-size=1080,1440',
    '--run-all-compositor-stages-before-draw',
    '--metrics-recording-only',
    '--no-first-run',
    '--no-default-browser-check',
  ];
}

function runChrome(chromePath, args) {
  const result = spawnSync(chromePath, args, {
    encoding: 'utf8',
    timeout: 20000,
    maxBuffer: 8 * 1024 * 1024,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Chrome exited ${result.status}: ${result.stderr.trim()}`);
  }
  return result;
}

function captureVariant(chromePath, tempDir, spec, variant, simple) {
  const htmlPath = join(tempDir, `cover-${variant.id}.html`);
  const screenshotPath = join(tempDir, `cover-${variant.id}.png`);
  writeFileSync(htmlPath, buildHtml(spec, variant, simple));
  const pageUrl = pathToFileURL(htmlPath).href;

  runChrome(chromePath, [
    ...chromeBaseArgs(),
    `--screenshot=${screenshotPath}`,
    pageUrl,
  ]);
  return screenshotPath;
}

function chooseOutputPair(outputDir, outputBasename, overwrite) {
  if (overwrite) {
    return [
      join(outputDir, `${outputBasename}-cover-a.png`),
      join(outputDir, `${outputBasename}-cover-b.png`),
    ];
  }

  for (let number = 1; number < 10000; number += 1) {
    const suffix = number === 1 ? '' : `-${number}`;
    const pair = [
      join(outputDir, `${outputBasename}-cover-a${suffix}.png`),
      join(outputDir, `${outputBasename}-cover-b${suffix}.png`),
    ];
    if (pair.every((filePath) => !existsSync(filePath))) return pair;
  }
  throw new Error(`could not allocate output names for ${outputBasename}`);
}

function runVerifier(paths) {
  const result = spawnSync(process.execPath, [VERIFIER, ...paths], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.trim());
  return JSON.parse(result.stdout);
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const specPath = resolve(options.specPath);
  const spec = JSON.parse(readFileSync(specPath, 'utf8'));
  validateSpec(spec);
  const outputDir = validateOutputDirectory(options.outputDir);
  const targets = chooseOutputPair(outputDir, spec.output_basename, options.overwrite);
  const chromePath = findChrome();
  const tempDir = mkdtempSync(join(tmpdir(), 'create-xhs-covers-'));

  try {
    const staged = [...spec.variants]
      .sort((left, right) => left.id.localeCompare(right.id))
      .map((variant) => captureVariant(chromePath, tempDir, spec, variant, options.simple));
    runVerifier(staged);
    staged.forEach((source, index) => copyFileSync(source, targets[index]));
    const verification = runVerifier(targets);
    process.stdout.write(`${JSON.stringify({
      status: 'pass',
      files: verification.files.map((file) => file.path),
      chrome: basename(chromePath),
    })}\n`);
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`render_covers: ${error.message}\n`);
  process.exitCode = 1;
}
