// migrateToFirestore.js
const admin = require('firebase-admin');

// Initialize Admin SDK
const serviceAccount = require('./config/serviceAccountKey.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: 'https://blue2-245bf-default-rtdb.firebaseio.com',
});

const rtdb = admin.database();
const firestore = admin.firestore();

async function migrateNode(rtdbPath, firestoreCollection) {
  const snapshot = await rtdb.ref(rtdbPath).once('value');
  const data = snapshot.val();

  if (!data) {
    console.log(`⚠️ No data found in Realtime Database at path: ${rtdbPath}`);
    return;
  }

  const batch = firestore.batch();

  Object.entries(data).forEach(([id, value]) => {
    const docRef = firestore.collection(firestoreCollection).doc(id);
    batch.set(docRef, value);
  });

  await batch.commit();
  console.log(`✅ Migrated '${rtdbPath}' → Firestore collection '${firestoreCollection}'`);
}

async function migrateData() {
  try {
    console.log('🚀 Starting migration from Realtime Database → Firestore...');
    await migrateNode('users', 'users');
    await migrateNode('cios', 'cios');
    console.log('🎉 Migration complete!');
  } catch (err) {
    console.error('❌ Error migrating data:', err);
  }
}

migrateData();
