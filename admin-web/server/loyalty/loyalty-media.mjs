import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
export class LoyaltyMedia {
  constructor(database, directory) {
    this.database = database; this.directory = path.resolve(directory);
    database.db.exec('CREATE TABLE IF NOT EXISTS loyalty_media(id TEXT PRIMARY KEY, scope_key TEXT NOT NULL, filename TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, created_at TEXT NOT NULL)');
  }
  save(scope, bytes) {
    if (!bytes.length || bytes.length > 2 * 1024 * 1024) { const e = Error('图片不得超过2MB。'); e.status = 413; throw e; }
    const png = bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    const jpg = bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[bytes.length - 2] === 255 && bytes[bytes.length - 1] === 217;
    if (!png && !jpg) { const e = Error('仅支持PNG或JPEG图片。'); e.status = 415; throw e; }
    const id = randomUUID(), filename = id + (png ? '.png' : '.jpg'); mkdirSync(this.directory, { recursive: true });
    writeFileSync(path.join(this.directory, filename), bytes, { flag: 'wx' });
    this.database.db.prepare('INSERT INTO loyalty_media VALUES(?,?,?,?,?,?)').run(id, scope.key, filename, png ? 'image/png' : 'image/jpeg', bytes.length, new Date().toISOString());
    return { id, url: '/api/v1/loyalty/media/' + id, mime: png ? 'image/png' : 'image/jpeg', bytes: bytes.length };
  }
  metadata(id) { return this.database.db.prepare('SELECT * FROM loyalty_media WHERE id=?').get(id); }
  read(row) { if (path.basename(row.filename) !== row.filename) throw Error('图片路径不正确。'); return readFileSync(path.join(this.directory, row.filename)); }
}
