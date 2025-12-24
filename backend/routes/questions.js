const express = require('express');
const { admin, firestore, firebaseReady } = require('../config/firebase');
const { verifyToken } = require('./auth');

const router = express.Router();

// Middleware: ensure Firebase initialized (same as in cios.js)
const ensureFirebase = (req, res, next) => {
  if (!firebaseReady || !firestore) {
    console.error('❌ Firebase not initialized. Blocked route:', req.method, req.originalUrl);
    return res
      .status(500)
      .json({ error: 'Server not ready: Firebase not initialized. Check backend/config/firebase.js credentials.' });
  }
  return next();
};

// GET /api/questions/mine - list all questions asked by the authenticated user across all CIOs
router.get('/mine', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    // Prefer reading from the user's mirrored questions collection for performance
    const userQuestionsRef = firestore.collection('users').doc(userId).collection('questions');
    const userSnap = await userQuestionsRef.orderBy('askedAt', 'desc').get();
    if (!userSnap.empty) {
      const list = userSnap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
      return res.json(list);
    }

    // Fallback: collection group query across all 'questions' subcollections
    const qSnap = await firestore.collectionGroup('questions').where('askerId', '==', userId).orderBy('askedAt', 'desc').get();
    const list = [];
    for (const d of qSnap.docs) {
      const data = d.data() || {};
      const cioDocRef = d.ref.parent.parent;
      const cioId = cioDocRef ? cioDocRef.id : null;
      let cioName = null;
      try {
        if (cioDocRef) {
          const cSnap = await cioDocRef.get();
          if (cSnap.exists) cioName = cSnap.data()?.name || null;
        }
      } catch (e) {
        // ignore per-item failures
      }
      list.push({ id: d.id, cioId, cioName, ...(data) });
    }

    res.json(list);
  } catch (err) {
    console.error('Error fetching my questions:', err);
    res.status(500).json({ error: 'Failed to fetch your questions' });
  }
});

module.exports = router;
