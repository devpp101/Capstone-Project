// ...existing code...
/**
 * Usage:
 *   # Read directly from RTDB (default)
 *   node migrateRtdbToFirestore.js
 *
 *   # Or import from a JSON file previously downloaded
 *   node migrateRtdbToFirestore.js ./tmp/cios_dump.json
 *
 * WARNING: Run against emulator or a test project first.
 */
const fs = require('fs');
const path = require('path');
const { admin, db, firebaseReady } = require('../config/firebase');

if (!firebaseReady) {
  console.error('Firebase not initialized. Set service account or env vars.');
  process.exit(1);
}

const firestore = admin.firestore();

function toTimestamp(millis) {
  if (millis == null) return null;
  const n = Number(millis);
  if (Number.isNaN(n)) return null;
  return admin.firestore.Timestamp.fromMillis(n);
}

async function migrateFromObject(ciosObj) {
  const ids = Object.keys(ciosObj || {});
  console.log(`Found ${ids.length} CIOs to migrate`);
  for (const id of ids) {
    const cio = ciosObj[id] || {};
    console.log(`Migrating CIO ${id} (${cio.name || 'unnamed'})`);

    // core fields for document
    const core = {
      name: cio.name || null,
      pfp: cio.pfp || null,
      description: cio.description || null,
      public: typeof cio.public === 'boolean' ? cio.public : true,
      createdAt: toTimestamp(cio.createdAt) || admin.firestore.FieldValue.serverTimestamp(),
    };

    const cioRef = firestore.collection('cios').doc(id);
    await cioRef.set(core, { merge: true });

    // members -> subcollection 'members'
    if (cio.members && typeof cio.members === 'object') {
      const members = cio.members;
      for (const [uid, mdata] of Object.entries(members)) {
        const mem = {
          role: mdata?.role ?? 'member',
          joinedAt: toTimestamp(mdata?.joinedAt) || null,
        };
        await cioRef.collection('members').doc(uid).set(mem, { merge: true });
      }
    }

    // events -> subcollection 'events' (doc IDs are event ids)
    if (cio.events && typeof cio.events === 'object') {
      for (const eventId of Object.keys(cio.events)) {
        await cioRef.collection('events').doc(eventId).set({ ref: eventId }, { merge: true });
      }
    }

    // announcements -> subcollection 'announcements'
    if (cio.announcements && typeof cio.announcements === 'object') {
      for (const [annId, ann] of Object.entries(cio.announcements)) {
        const annDoc = {
          postedAt: toTimestamp(ann?.postedAt) || null,
          description: ann?.description || null,
          media: ann?.media ?? null,
        };
        await cioRef.collection('announcements').doc(annId).set(annDoc, { merge: true });
      }
    }

    // banned -> subcollection 'banned'
    if (cio.banned && typeof cio.banned === 'object') {
      for (const [uid, bdata] of Object.entries(cio.banned)) {
        const ban = {
          reason: bdata?.reason ?? null,
          bannedAt: toTimestamp(bdata?.bannedAt) || null,
        };
        await cioRef.collection('banned').doc(uid).set(ban, { merge: true });
      }
    }
  }

  console.log('Migration complete');
}

async function main() {
  const arg = process.argv[2];
  if (arg) {
    // read JSON file
    const filePath = path.resolve(arg);
    if (!fs.existsSync(filePath)) {
      console.error('File not found:', filePath);
      process.exit(2);
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const obj = JSON.parse(raw);
    await migrateFromObject(obj);
  } else {
    // read directly from RTDB
    const snap = await db.ref('cios').once('value');
    const obj = snap.val() || {};
    await migrateFromObject(obj);
  }
  process.exit(0);
}

main().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
// ...existing code...