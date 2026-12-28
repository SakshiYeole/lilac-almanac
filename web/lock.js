/* The lock. Entries and photos are locked on this device before they are sent,
   with the browser's own encryption (Web Crypto). The server never gets a key.

   data key       32 random bytes made at sign-up; locks every entry and photo (AES-GCM, 256 bits)
   password       turned into two separate codes. One signs the person in. The other locks the data key and stays here.
   recovery code  25 random letters and digits (125 bits) that lock the data key a second time

   A locked box is: 1 byte version, 12 random bytes, then the locked text.
   Its place (whose it is, and which entry) is checked too, so boxes can't be swapped around. */
const Lock = (() => {
  const ROUNDS = 600000, VERSION = 1, ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U: easy to mix up
  const S = crypto.subtle, enc = s => new TextEncoder().encode(s), dec = b => new TextDecoder().decode(b);
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  const mail = e => String(e).trim().toLowerCase();

  async function close(key, place, bytes) {
    const iv = random(12), body = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv, additionalData: enc(place) }, key, bytes));
    const box = new Uint8Array(13 + body.length); box[0] = VERSION; box.set(iv, 1); box.set(body, 13); return box;
  }
  async function open(key, place, box) {
    if (box[0] !== VERSION) throw { code: 'newer' };
    return new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: box.slice(1, 13), additionalData: enc(place) }, key, box.slice(13)));
  }
  /* several independent codes out of one secret */
  async function split(secret) {
    const base = await S.importKey('raw', secret, 'HKDF', false, ['deriveBits', 'deriveKey']), how = info => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc(info) });
    return { bits: info => S.deriveBits(how(info), base, 256), key: info => S.deriveKey(how(info), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
  }

  return {
    mail,
    newKey: () => random(32),
    use: raw => S.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']),

    /* the password itself is never sent or kept: signIn goes to the server, key stays here */
    async fromPassword(password, email) {
      const base = await S.importKey('raw', enc(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
      const s = await split(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc('planner lock 1 ' + mail(email)), iterations: ROUNDS }, base, 256));
      return { signIn: [...new Uint8Array(await s.bits('sign in'))].map(b => b.toString(16).padStart(2, '0')).join(''), key: await s.key('lock') };
    },

    newCode() { return [...random(25)].map(b => ABC[b & 31]).join('').match(/.{5}/g).join('-'); },
    /* forgives small letters, spaces, and O, I or L typed for 0 or 1; null when it can't be a code */
    readCode(text) { const c = String(text).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); return c.length === 25 && [...c].every(x => ABC.includes(x)) ? c : null; },
    async fromCode(text) { const c = this.readCode(text); if (!c) throw { code: 'bad-code' }; return (await split(enc(c))).key('recovery'); },

    /* lock the data key itself, with the key from a password or a recovery code */
    wrap: (withKey, raw, uid) => close(withKey, uid + '/key', raw),
    unwrap: (withKey, box, uid) => open(withKey, uid + '/key', box),

    /* lock one entry (any plain object) or one photo (bytes) */
    seal: (key, place, value) => close(key, place, enc(JSON.stringify(value))),
    unseal: async (key, place, box) => JSON.parse(dec(await open(key, place, box))),
    sealBytes: close, unsealBytes: open
  };
})();
