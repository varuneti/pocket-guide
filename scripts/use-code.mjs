// Turns a pasted setup code into private/key.txt. The passphrase itself never arrives here.
import { constants, privateDecrypt } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const code = readFileSync(0, 'utf8').replace(/\s/g, '').replace(/^SETUP-/, '');
const key = privateDecrypt({ key: readFileSync('private/setup.key'), padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(code, 'base64'));
if (key.length !== 32) throw new Error('That code is not complete.');
writeFileSync('private/key.txt', key.toString('base64') + '\n', { mode: 0o600 });
console.log('Key saved to private/key.txt');
