const express = require('express');
const { firestore, admin, firebaseReady } = require('../config/firebase');
const { verifyToken, requireAdmin } = require('./auth');

const router = express.Router();

const ensureFirebase = (req, res, next) => {
  if (!firebaseReady || !firestore) {
    console.error('❌ Firebase not initialized. Blocked route:', req.method, req.originalUrl);
    return res
      .status(500)
      .json({ error: 'Server not ready: Firebase not initialized. Check backend/config/firebase.js credentials.' });
  }
  return next();
};

// User submits a CIO request
router.post('/', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const { name, description = '' } = req.body || {};
    if (!name || typeof name !== 'string') return res.status(400).json({ error: 'Name is required' });

    const now = Date.now();
    const reqId = firestore.collection('cioRequests').doc().id;
    const record = {
      id: reqId,
      userId,
      name: name.trim(),
      description: String(description || '').trim(),
      status: 'pending',
      granted: false,
      reason: '',
      createdAt: now,
      updatedAt: now,
    };

    await firestore.collection('cioRequests').doc(reqId).set(record);
    await firestore.collection('users').doc(userId).set(
      { requests: admin.firestore.FieldValue.arrayUnion(record) },
      { merge: true }
    );

    res.status(201).json(record);
  } catch (e) {
    console.error('Failed to create CIO request', e);
    res.status(500).json({ error: 'Failed to create request' });
  }
});

// User: list own requests
router.get('/mine', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const snap = await firestore.collection('users').doc(userId).get();
    const data = snap.exists ? snap.data() : {};
    const list = Array.isArray(data.requests) ? data.requests : [];
    res.json(list);
  } catch (e) {
    console.error('Failed to fetch my requests', e);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// Admin: list all requests (optionally filter by status)
router.get('/', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    let q = firestore.collection('cioRequests');
    if (status) q = q.where('status', '==', status);
    const snap = await q.get();
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    // Enrich with user first/last names for admin display
    const userIds = [...new Set(list.map((r) => r.userId).filter(Boolean))];
    const userMap = {};
    if (userIds.length) {
      const userSnaps = await firestore.getAll(...userIds.map((id) => firestore.collection('users').doc(id)));
      userSnaps.forEach((uSnap, idx) => {
        if (uSnap.exists) {
          const udata = uSnap.data();
          userMap[userIds[idx]] = {
            firstName: udata.firstName || '',
            lastName: udata.lastName || '',
          };
        }
      });
    }

    const enriched = list.map((r) => {
      const u = userMap[r.userId] || {};
      return {
        ...r,
        firstName: u.firstName,
        lastName: u.lastName,
      };
    });

    res.json(enriched);
  } catch (e) {
    console.error('Failed to fetch all requests', e);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
});

// Admin: accept or decline a request
router.post('/:id/decision', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason = '' } = req.body || {};
    if (!['accepted', 'declined'].includes(status)) {
      return res.status(400).json({ error: 'Status must be accepted or declined' });
    }

    const reqRef = firestore.collection('cioRequests').doc(id);
    const reqSnap = await reqRef.get();
    if (!reqSnap.exists) return res.status(404).json({ error: 'Request not found' });
    const reqData = reqSnap.data();
    const granted = status === 'accepted';
    const updated = { ...reqData, status, granted, reason: reason || '', updatedAt: Date.now() };
    await reqRef.set(updated, { merge: true });

    // Update user doc request entry
    const userRef = firestore.collection('users').doc(reqData.userId);
    const userSnap = await userRef.get();
    const userData = userSnap.exists ? userSnap.data() : {};
    const list = Array.isArray(userData.requests) ? userData.requests : [];
    const nextList = list.map((r) => (r.id === id ? { ...r, status, granted, reason: reason || '', updatedAt: Date.now() } : r));
    await userRef.set({ requests: nextList }, { merge: true });

    res.json(updated);
  } catch (e) {
    console.error('Failed to update request', e);
    res.status(500).json({ error: 'Failed to update request' });
  }
});

module.exports = router;
