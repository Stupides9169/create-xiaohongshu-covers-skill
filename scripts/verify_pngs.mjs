#!/usr/bin/env node

import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function readPngInfo(filePath) {
  const absolutePath = resolve(filePath);
  if (extname(absolutePath).toLowerCase() !== '.png') {
    throw new Error(`${absolutePath}: expected a .png extension`);
  }

  const data = readFileSync(absolutePath);
  if (data.length < 24 || !data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error(`${absolutePath}: expected a valid PNG signature`);
  }

  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  if (width !== 1080 || height !== 1440) {
    throw new Error(`${absolutePath}: expected 1080x1440, received ${width}x${height}`);
  }

  return {
    path: absolutePath,
    width,
    height,
    bytes: data.length,
  };
}

function main() {
  const paths = process.argv.slice(2);
  if (paths.length !== 2) {
    throw new Error('expected exactly two PNG paths');
  }

  const absolutePaths = paths.map((filePath) => resolve(filePath));
  if (absolutePaths[0] === absolutePaths[1]) {
    throw new Error('expected two distinct PNG paths');
  }

  const files = absolutePaths.map(readPngInfo);
  process.stdout.write(`${JSON.stringify({ status: 'pass', files })}\n`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`verify_pngs: ${error.message}\n`);
  process.exitCode = 1;
}
