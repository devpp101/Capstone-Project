// backend/scripts/backfillUserMemberships.js
// Backfill /users/{uid}/cios map from existing /cios/*/members data
// Usage: node backfillUserMemberships.js

const { admin, db, firebaseReady } = require('../config/firebase');

if (!firebaseReady) {
  console.error('Firebase not initialized. Set service account or env vars.');
  process.exit(1);
}

function nowMs() {
  return Date.now();
}

async function getUidForMemberKey(key) {
  // We want the RTDB user id (the push key under /users).
  if (!key) return null;
  if (key.includes('@')) {
    // treat as email and look up in /users by email
    try {
      const usersSnap = await db.ref('users').orderByChild('email').equalTo(key).once('value');
      const users = usersSnap.val();
      if (!users) return null;
      const ids = Object.keys(users);
      return ids[0] || null;
    } catch (e) {
      console.warn(`Failed to lookup user by email ${key}: ${e.message || e}`);
      return null;
    }
  }
  // otherwise assume it's already the RTDB user id (push key)
  return key;
}

async function ensureUserCio(uid, cioId) {
  try {
    await db.ref(`users/${uid}/cios/${cioId}`).set(true);
  } catch (e) {
    console.error(`Failed to set users/${uid}/cios/${cioId}:`, e.message || e);
  }
}

(async () => {
  try {
    const snap = await db.ref('cios').once('value');
    const cios = snap.val() || {};
    const cioIds = Object.keys(cios);
    console.log(`Found ${cioIds.length} CIOs`);
    for (const cioId of cioIds) {
      const cio = cios[cioId] || {};
      const members = cio.members || {};
      const memberKeys = Object.keys(members);
      for (const memberKey of memberKeys) {
        const uid = await getUidForMemberKey(memberKey);
        if (!uid) {
          console.log(`Skipping member key ${memberKey} for ${cioId} (no uid)`);
          continue;
        }
        console.log(`Linking user ${uid} -> cio ${cioId}`);
        await ensureUserCio(uid, cioId);
      }
    }
    console.log('Backfill complete.');
  } catch (e) {
    console.error('Backfill failed:', e.message || e);
  } finally {
    process.exit(0);
  }
})();
