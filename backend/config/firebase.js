// backend/config/firebase.js
// Initializes Firebase Admin using either a service account file or env vars.
// Exports: admin, db, and firebaseReady so routes can fail fast when not initialized.

const admin = require('firebase-admin');
require('dotenv').config();

let serviceAccount;

// Try key file first, then env variables
try {
  // [NEW] Prefer local key file in dev
  serviceAccount = require('./serviceAccountKey.json');
  console.log('🔑 Loaded serviceAccountKey.json for Firebase Admin'); // [NEW]
} catch (err) {
  // [NEW] Fallback to env vars (production-friendly)
  serviceAccount = {
    type: 'service_account',
    project_id: process.env.FIREBASE_PROJECT_ID || 'blue2-245bf',
    private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
    private_key: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    client_email: process.env.FIREBASE_CLIENT_EMAIL,
    client_id: process.env.FIREBASE_CLIENT_ID,
    auth_uri: 'https://accounts.google.com/o/oauth2/auth',
    token_uri: 'https://oauth2.googleapis.com/token',
    auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
    client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
  };
  console.log('🌱 Using Firebase Admin credentials from environment variables'); // [NEW]
}

// [NEW] Track whether Admin successfully initialized
let firebaseReady = false;

try {
  if (!admin.apps.length) {
    if (serviceAccount?.private_key && serviceAccount?.client_email) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: 'https://blue2-245bf-default-rtdb.firebaseio.com',
      });
      firebaseReady = true;
      console.log('✅ Firebase Admin initialized'); // [NEW]
    } else {
      console.error('❌ Firebase credentials missing (private_key / client_email).'); // [NEW]
    }
  } else {
    firebaseReady = true;
  }
} catch (e) {
  console.error('❌ Firebase Admin initialization error:', e); // [NEW]
  firebaseReady = false;
}

// Create Realtime Database and Firestore references only if initialized;
// some routes use Realtime DB (`db.ref`) while others use Firestore (`firestore`).
const db = firebaseReady ? admin.database() : undefined; // Realtime DB (used by auth routes)
const firestore = firebaseReady ? admin.firestore() : undefined; // Firestore (used by events)

module.exports = { admin, db, firestore, firebaseReady };