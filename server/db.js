import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DATA, generateId } from '../shared/defaultData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'data.json');

let writeQueue = Promise.resolve();

export async function readDB() {
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') {
      const seed = structuredClone(DEFAULT_DATA);
      if (process.env.ADMIN_PIN) seed.settings.adminPin = process.env.ADMIN_PIN;
      await fs.writeFile(DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
    throw err;
  }
}

export function writeDB(data) {
  writeQueue = writeQueue.then(() =>
    fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), 'utf8')
  );
  return writeQueue;
}

export { generateId };
