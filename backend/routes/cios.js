
const express = require('express');
const { admin, firestore, firebaseReady } = require('../config/firebase');
const { verifyToken, requireAdmin } = require('./auth');

const router = express.Router();


function canUserSeeEvent(user, event) {
  // Normalize private field (could be boolean or string)
  const isPrivate = event.private === true || event.private === 'true';

  // 1. PUBLIC events - everyone can see
  if (!isPrivate) return true;

  // 2. PRIVATE + include all members - check if user is a member of the CIO
  if (event.includeAllMembers === true || event.includeAllMembers === 'true') {
    const isMember = (user.joined_CIOs || []).includes(event.cioID);
    if (isMember) return true;
  }

  // 3. PRIVATE + invited only - check if user is in the invited list
  const isInvited = (event.invitedUserIds || []).includes(user.id);
  return isInvited;
}

// Middleware: ensure Firebase initialized
const ensureFirebase = (req, res, next) => {
  if (!firebaseReady || !firestore) {
    console.error('âŒ Firebase not initialized. Blocked route:', req.method, req.originalUrl);
    return res
      .status(500)
      .json({ error: 'Server not ready: Firebase not initialized. Check backend/config/firebase.js credentials.' });
  }
  return next();
};

// GET /api/cios - return list of public CIOs
router.get('/', ensureFirebase, async (req, res) => {
  try {
    const snap = await firestore.collection('cios').get();
    const list = snap.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((cio) => cio.public === true || cio.public === 'true');

    res.json(list);
  } catch (err) {
    console.error('Error fetching cios:', err);
    res.status(500).json({ error: 'Failed to fetch CIOs' });
  }
});

// GET /api/cios/all - admin only: return all CIOs (no public filtering)
router.get('/all', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const snap = await firestore.collection('cios').get();
    const list = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json(list);
  } catch (err) {
    console.error('Error fetching all cios (admin):', err);
    res.status(500).json({ error: 'Failed to fetch CIOs' });
  }
});

// POST /api/cios/:id/questions - create a question for this CIO (authenticated users)
router.post('/:id/questions', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId } = req.params;
    const userId = req.userId;
    const { question } = req.body || {};

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return res.status(400).json({ error: 'Question text is required' });
    }

    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    const qObj = {
      askerId: userId,
      question: String(question).trim(),
      askedAt: Date.now(),
      answer: '',
      answeredAt: null,
      answeredBy: null,
    };

    const qRef = await cioRef.collection('questions').add(qObj);
    // Also mirror the question under users/{uid}/questions for quick per-user lookups
    try {
      const cioName = cioSnap.data()?.name || null;
      await firestore
        .collection('users')
        .doc(userId)
        .collection('questions')
        .doc(qRef.id)
        .set({ ...qObj, cioId, cioName });
    } catch (e) {
      console.warn('Failed to write user questions mirror for', userId, e);
    }

    res.status(201).json({ id: qRef.id, ...qObj });
  } catch (err) {
    console.error('Error creating question:', err);
    res.status(500).json({ error: 'Failed to create question' });
  }
});

// GET /api/cios/:id/questions - list all questions for this CIO (owner only)
router.get('/:id/questions', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId } = req.params;
    const userId = req.userId;
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioSnap.data();

    const memberEntry = cio.members?.[userId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may view questions' });

    const qSnap = await cioRef.collection('questions').orderBy('askedAt', 'desc').get();
    const list = qSnap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
    res.json(list);
  } catch (err) {
    console.error('Error listing questions:', err);
    res.status(500).json({ error: 'Failed to fetch questions' });
  }
});

// GET /api/cios/:id/questions/me - return current user's question for this CIO (if any)
router.get('/:id/questions/me', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId } = req.params;
    const userId = req.userId;
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    const qSnap = await cioRef.collection('questions').where('askerId', '==', userId).orderBy('askedAt', 'desc').limit(1).get();
    if (qSnap.empty) return res.json(null);
    const doc = qSnap.docs[0];
    res.json({ id: doc.id, ...(doc.data() || {}) });
  } catch (err) {
    console.error('Error fetching my question:', err);
    res.status(500).json({ error: 'Failed to fetch your question' });
  }
});

// PUT /api/cios/:id/questions/:qid/answer - owner answers a question
router.put('/:id/questions/:qid/answer', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId, qid } = req.params;
    const userId = req.userId;
    const { answer } = req.body || {};

    if (typeof answer !== 'string') return res.status(400).json({ error: 'Answer must be a string' });

    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioSnap.data();

    const memberEntry = cio.members?.[userId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may answer questions' });

    const qRef = cioRef.collection('questions').doc(qid);
    const qSnap = await qRef.get();
    if (!qSnap.exists) return res.status(404).json({ error: 'Question not found' });

    await qRef.update({ answer: String(answer).trim(), answeredAt: Date.now(), answeredBy: userId });
    const updated = (await qRef.get()).data();
    // Also update the mirrored user question document if present
    try {
      const askerId = qSnap.data()?.askerId;
      if (askerId) {
        await firestore
          .collection('users')
          .doc(askerId)
          .collection('questions')
          .doc(qid)
          .set({ answer: String(answer).trim(), answeredAt: Date.now(), answeredBy: userId }, { merge: true });
      }
    } catch (e) {
      console.warn('Failed to update mirrored user question for', qid, e);
    }
    res.json({ id: qid, ...updated });
  } catch (err) {
    console.error('Error answering question:', err);
    res.status(500).json({ error: 'Failed to save answer' });
  }
});


// GET /api/cios/:id/groups - get group roster
router.get('/:id/groups', ensureFirebase, async (req, res) => {
  try {
    const { id: cioId } = req.params;
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();

    if (!cioSnap.exists) {
      return res.status(404).json({ error: 'CIO not found' });
    }

    const cioData = cioSnap.data();
    const groups = cioData.groups || {};

    // Format groups
    const groupList = Object.entries(groups).map(([groupId, groupData]) => ({
      groupId,
      name: groupData.name || '',
      memberIds: groupData.memberIds || [],
    }));

    res.json({ groups: groupList });
  } catch (err) {
    console.error('Error fetching groups:', err);
    res.status(500).json({ error: 'Failed to fetch groups' });
  }
});

// GET /api/cios/:id/members - get members roster with user details
router.get('/:id/members', ensureFirebase, async (req, res) => {
  try {
    const { id: cioId } = req.params;
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    const cio = cioSnap.data();
    const members = cio.members || {};
    
    // Fetch all user details in parallel for speed
    const userPromises = Object.entries(members).map(async ([userId, memberData]) => {
      try {
        const userSnap = await firestore.collection('users').doc(userId).get();
        if (userSnap.exists) {
          const userData = userSnap.data();
          return {
            userId,
            firstName: userData.firstName || '',
            lastName: userData.lastName || '',
            email: userData.email || '',
            role: memberData.role || 'member',
          };
        }
        return null;
      } catch (err) {
        console.warn(`Failed to fetch user ${userId}:`, err);
        return null;
      }
    });

    const results = await Promise.all(userPromises);
    const membersList = results.filter(m => m !== null);

    // Sort by role (owner first, then exec, then members) and then by name
    membersList.sort((a, b) => {
      const roleOrder = { owner: 0, cio_exec: 1, member: 2 };
      const aOrder = roleOrder[a.role] ?? 3;
      const bOrder = roleOrder[b.role] ?? 3;
      if (aOrder !== bOrder) return aOrder - bOrder;
      const aName = `${a.firstName} ${a.lastName}`.toLowerCase();
      const bName = `${b.firstName} ${b.lastName}`.toLowerCase();
      return aName.localeCompare(bName);
    });

    res.json(membersList);
  } catch (err) {
    console.error('Error fetching members:', err);
    res.status(500).json({ error: 'Failed to fetch members' });
  }
});

// DELETE /api/cios/:id/members/:userId - remove a member from CIO (owner only)
router.delete('/:id/members/:userId', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId, userId: targetUserId } = req.params;
    const requesterId = req.userId;
    const { block } = req.body || {};

    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    
    const cio = cioSnap.data();
    const requesterEntry = cio.members?.[requesterId];
    const isOwner = !!(requesterEntry && requesterEntry.role === 'owner');
    
    if (!isOwner) {
      return res.status(403).json({ error: 'Forbidden: only the CIO owner may remove members' });
    }

    // Prevent owner from removing themselves
    if (requesterId === targetUserId) {
      return res.status(400).json({ error: 'Cannot remove yourself as owner' });
    }

    const updates = {
      [`members.${targetUserId}`]: admin.firestore.FieldValue.delete()
    };

    // Add to blocked list if requested
    if (block === true) {
      const blockedUsers = cio.blockedUsers || {};
      blockedUsers[targetUserId] = {
        blockedAt: Date.now(),
        blockedBy: requesterId,
      };
      updates.blockedUsers = blockedUsers;
    }

    // Remove member from CIO
    await cioRef.update(updates);

    // Remove user from all groups in this CIO
    const groups = cio.groups || {};
    const groupUpdates = {};
    let hasGroupUpdates = false;
    
    for (const [groupId, groupData] of Object.entries(groups)) {
      if (groupData.memberIds && groupData.memberIds.includes(targetUserId)) {
        groupUpdates[`groups.${groupId}.memberIds`] = groupData.memberIds.filter(id => id !== targetUserId);
        hasGroupUpdates = true;
      }
    }
    
    if (hasGroupUpdates) {
      await cioRef.update(groupUpdates);
    }

    // Remove CIO from user's joined_CIOs and groups
    try {
      const userRef = firestore.collection('users').doc(targetUserId);
      const userSnap = await userRef.get();
      
      if (userSnap.exists) {
        const userData = userSnap.data();
        const updates = {
          joined_CIOs: admin.firestore.FieldValue.arrayRemove(cioId)
        };
        
        // Remove all groups from this CIO
        if (userData.groups) {
          updates.groups = userData.groups.filter(g => g.cioId !== cioId);
        }
        
        await userRef.update(updates);
      }
    } catch (err) {
      console.warn(`Failed to update user ${targetUserId} joined_CIOs:`, err);
    }

    res.json({ success: true, message: 'Member removed successfully' });
  } catch (err) {
    console.error('Error removing member:', err);
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

// GET /api/cios/:id/faqs - get FAQs for this CIO (public)
router.get('/:id/faqs', ensureFirebase, async (req, res) => {
  try {
    const { id: cioId } = req.params;
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    const faqSnap = await cioRef.collection('faqs').orderBy('order', 'asc').get();
    const list = faqSnap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
    res.json(list);
  } catch (err) {
    console.error('Error fetching FAQs:', err);
    res.status(500).json({ error: 'Failed to fetch FAQs' });
  }
});

// POST /api/cios/:id/faqs - create FAQ (owner only)
router.post('/:id/faqs', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId } = req.params;
    const userId = req.userId;
    const { question, answer } = req.body || {};

    if (!question || typeof question !== 'string' || question.trim().length === 0) {
      return res.status(400).json({ error: 'Question is required' });
    }
    if (!answer || typeof answer !== 'string' || answer.trim().length === 0) {
      return res.status(400).json({ error: 'Answer is required' });
    }

    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioSnap.data();

    const memberEntry = cio.members?.[userId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may create FAQs' });

    // Get the current max order to append to the end
    const existingFaqs = await cioRef.collection('faqs').orderBy('order', 'desc').limit(1).get();
    const maxOrder = existingFaqs.empty ? 0 : (existingFaqs.docs[0].data().order || 0);

    const faqObj = {
      question: String(question).trim(),
      answer: String(answer).trim(),
      order: maxOrder + 1,
      createdAt: Date.now(),
      createdBy: userId,
    };

    const faqRef = await cioRef.collection('faqs').add(faqObj);
    res.status(201).json({ id: faqRef.id, ...faqObj });
  } catch (err) {
    console.error('Error creating FAQ:', err);
    res.status(500).json({ error: 'Failed to create FAQ' });
  }
});

// PUT /api/cios/:id/faqs/:faqId - update FAQ (owner only)
router.put('/:id/faqs/:faqId', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId, faqId } = req.params;
    const userId = req.userId;
    const { question, answer } = req.body || {};

    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioSnap.data();

    const memberEntry = cio.members?.[userId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may edit FAQs' });

    const faqRef = cioRef.collection('faqs').doc(faqId);
    const faqSnap = await faqRef.get();
    if (!faqSnap.exists) return res.status(404).json({ error: 'FAQ not found' });

    const updates = {};
    if (question && typeof question === 'string') updates.question = String(question).trim();
    if (answer && typeof answer === 'string') updates.answer = String(answer).trim();

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No updatable fields provided' });
    }

    await faqRef.update(updates);
    const updated = (await faqRef.get()).data();
    res.json({ id: faqId, ...updated });
  } catch (err) {
    console.error('Error updating FAQ:', err);
    res.status(500).json({ error: 'Failed to update FAQ' });
  }
});

// DELETE /api/cios/:id/faqs/:faqId - delete FAQ (owner only)
router.delete('/:id/faqs/:faqId', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId, faqId } = req.params;
    const userId = req.userId;

    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioSnap.data();

    const memberEntry = cio.members?.[userId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may delete FAQs' });

    const faqRef = cioRef.collection('faqs').doc(faqId);
    const faqSnap = await faqRef.get();
    if (!faqSnap.exists) return res.status(404).json({ error: 'FAQ not found' });

    await faqRef.delete();
    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting FAQ:', err);
    res.status(500).json({ error: 'Failed to delete FAQ' });
  }
});

// POST /api/cios - create new CIO (authenticated)
router.post('/', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const { name, description = '', pfp = '', tagline = '', interests = [], requestId } = req.body || {};

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'Name is required and must be a string' });
    }

    if (!requestId) {
      return res.status(400).json({ error: 'An approved requestId is required to create a CIO' });
    }

    const now = new Date().toISOString();

    // Determine member role for creator: normally 'owner', but if user has a one-time canCreateCio flag
    // set by an admin, create the CIO with the creator as an exec and clear the flag.
    const userRef = firestore.collection('users').doc(userId);
    const userSnap = await userRef.get();
    const userDoc = userSnap.exists ? userSnap.data() : {};

    // Require an accepted request that belongs to this user
    const reqSnap = await firestore.collection('cioRequests').doc(requestId).get();
    if (!reqSnap.exists) return res.status(404).json({ error: 'Request not found' });
    const reqData = reqSnap.data();
    if (reqData.userId !== userId) return res.status(403).json({ error: 'Request does not belong to this user' });
    if (reqData.status !== 'accepted' && reqData.granted !== true) {
      return res.status(403).json({ error: 'Request is not approved' });
    }

    const creatorRole = 'owner';

    const cioObj = {
      name: name.trim(),
      description: String(description).trim(),
      pfp: String(pfp).trim(),
      public: true,
      tagline: String(tagline).trim(),
      // allow owner to set initial interests or default to empty array
      interests: Array.isArray(interests) ? interests.map((s) => String(s).trim()).filter(Boolean) : [],
      createdAt: now,
      members: { [userId]: { role: creatorRole } },
    };

    const newDocRef = await firestore.collection('cios').add(cioObj);

    try {
      await firestore.collection('users').doc(userId).collection('cios').doc(newDocRef.id).set({ joined: now });
    } catch (e) {
      console.warn('Failed to write reverse membership mapping for user', userId, e);
    }

    // Also maintain a list on the user document for quick lookup (joined_CIOs)
    try {
      await firestore.collection('users').doc(userId).update({ joined_CIOs: admin.firestore.FieldValue.arrayUnion(newDocRef.id) });
    } catch (e) {
      console.warn('Failed to update users/{uid}.joined_CIOs for', userId, e);
    }

    // Remove the consumed request from user doc, mark fulfilled, then delete the request doc
    try {
      const list = Array.isArray(userDoc.requests) ? userDoc.requests : [];
      const remaining = list.filter((r) => r.id !== requestId);
      await userRef.update({ requests: remaining });
      const reqRef = firestore.collection('cioRequests').doc(requestId);
      await reqRef.set(
        { status: 'fulfilled', granted: true, fulfilledAt: Date.now(), updatedAt: Date.now() },
        { merge: true }
      );
      await reqRef.delete();
    } catch (e) {
      console.warn('Failed to clear request after CIO creation', e);
    }

    res.status(201).json({ id: newDocRef.id, ...cioObj });
  } catch (err) {
    console.error('Error creating CIO:', err);
    res.status(500).json({ error: 'Failed to create CIO' });
  }
});

// GET /api/cios/mine - return CIOs where user is a member
router.get('/mine', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const userCiosSnap = await firestore.collection('users').doc(userId).collection('cios').get();
    const cioIds = userCiosSnap.docs.map((doc) => doc.id);

    const results = [];
    for (const cioId of cioIds) {
      const cioDoc = await firestore.collection('cios').doc(cioId).get();
      if (!cioDoc.exists) continue;
      const cio = cioDoc.data();

      if (!cio.members || !Object.hasOwn(cio.members, userId)) continue;

      results.push({ id: cioId, ...cio });
    }

    res.json(results);
  } catch (err) {
    console.error('Error fetching user CIOs:', err);
    res.status(500).json({ error: 'Failed to fetch user CIOs' });
  }
});

// GET /api/cios/:id - return a single CIO (including announcements subcollection)
router.get('/:id', ensureFirebase, async (req, res) => {
  try {
    const { id } = req.params;
    const cioDoc = await firestore.collection('cios').doc(id).get();
    if (!cioDoc.exists) return res.status(404).json({ error: 'CIO not found' });

    const cio = cioDoc.data() || {};

    // fetch announcements subcollection and return as an object map to match previous RTDB shape
    const annSnap = await firestore.collection('cios').doc(id).collection('announcements').get();
    const announcements = {};
    annSnap.forEach((d) => {
      announcements[d.id] = d.data();
    });

    res.json({ id, ...cio, announcements });
  } catch (err) {
    console.error('Error fetching CIO by id:', err);
    res.status(500).json({ error: 'Failed to fetch CIO' });
  }
});

// DELETE /api/cios/:id - admin only: remove a CIO and related data
router.delete('/:id', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const cioRef = firestore.collection('cios').doc(id);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    // Delete announcements subcollection
    const annSnap = await cioRef.collection('announcements').get();
    const batch = firestore.batch();
    annSnap.docs.forEach((d) => batch.delete(d.ref));

    // Delete CIO doc
    batch.delete(cioRef);

    await batch.commit();

    // Remove CIO from users.joined_CIOs arrays (best-effort)
    try {
      const usersSnap = await firestore.collection('users').get();
      const uBatch = firestore.batch();
      usersSnap.docs.forEach((uDoc) => {
        const u = uDoc.data();
        if (Array.isArray(u.joined_CIOs) && u.joined_CIOs.includes(id)) {
          uBatch.update(uDoc.ref, { joined_CIOs: admin.firestore.FieldValue.arrayRemove(id) });
        }
      });
      await uBatch.commit();
    } catch (e) {
      console.warn('Failed to remove CIO id from users.joined_CIOs', e);
    }

    // Delete events associated with CIO (best-effort)
    try {
      const eventsSnap = await firestore.collection('events').where('cioID', '==', id).get();
      const eBatch = firestore.batch();
      eventsSnap.docs.forEach((d) => eBatch.delete(d.ref));
      await eBatch.commit();
    } catch (e) {
      console.warn('Failed to delete events for CIO', id, e);
    }

    res.json({ message: 'CIO and related data deleted' });
  } catch (err) {
    console.error('Error deleting CIO:', err);
    res.status(500).json({ error: 'Failed to delete CIO' });
  }
});

// POST /api/cios/:id/deleteEvents - admin only: delete all events for this CIO
router.post('/:id/deleteEvents', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const eventsSnap = await firestore.collection('events').where('cioID', '==', id).get();
    if (eventsSnap.empty) return res.json({ deleted: 0 });
    const batch = firestore.batch();
    eventsSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return res.json({ deleted: eventsSnap.docs.length });
  } catch (e) {
    console.error('Failed to delete events for CIO', e);
    return res.status(500).json({ error: 'Failed to delete events' });
  }
});

// PATCH /api/cios/:id/resetMedia - admin only: clear CIO pfp and announcement media
router.patch('/:id/resetMedia', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const cioRef = firestore.collection('cios').doc(id);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    // Clear pfp fields
    await cioRef.update({ pfp: '', pfpKey: admin.firestore.FieldValue.delete() });

    // Clear announcement media
    const annSnap = await cioRef.collection('announcements').get();
    const batch = firestore.batch();
    annSnap.docs.forEach((d) => batch.update(d.ref, { media: { type: 'none', url: '' } }));
    await batch.commit();

    res.json({ message: 'Media reset for CIO' });
  } catch (e) {
    console.error('Failed to reset media for CIO', e);
    res.status(500).json({ error: 'Failed to reset media' });
  }
});

// GET /api/cios/:id/events - return events created by this CIO
router.get('/:id/events/:userid', ensureFirebase, async (req, res) => {
  try {
    const { id, userid } = req.params;
    const userDoc = await firestore.collection("users").doc(userid).get();
    
    if (!userDoc.exists) {
      console.log(`[cios/:id/events] User ${userid} not found`);
      return res.json([]);
    }
    
    const user = { id: userid, ...userDoc.data() };
    const snap = await firestore.collection('events').where('cioID', '==', id).get();
    const events = snap.docs.map((d) => ({ id: d.id, ...(d.data() || {}) }));
    console.log(`userid: ${userid} fetching events for CIO ${id}, total events found: ${events.length}`);
    
    // Filter events based on visibility rules
    const visibleEvents = events.filter((event) => {
      const canSee = canUserSeeEvent(user, event);
      if (!canSee) {
        console.log(`[cios/:id/events] User ${userid} CANNOT see event "${event.title}" (private=${event.private}, includeAllMembers=${event.includeAllMembers}, invitedUserIds=${JSON.stringify(event.invitedUserIds || [])})`);
      }
      return canSee;
    });
    
    console.log(`[cios/:id/events] fetched ${visibleEvents.length} visible events for CIO ${id} (filtered from ${events.length})`);
    res.json(visibleEvents);
  } catch (err) {
    console.error('Error fetching events for CIO:', err);
    res.status(500).json({ error: 'Failed to fetch CIO events' });
  }
});

// POST /api/cios/:id/announcements - create announcement (owner only)
router.post('/:id/announcements', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId } = req.params;
    const userId = req.userId;
    const cioDoc = await firestore.collection('cios').doc(cioId).get();

    if (!cioDoc.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioDoc.data();

    // Only the CIO creator/owner may post announcements
    const memberEntry = cio.members?.[userId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may post announcements' });

    const { description = '', media = { type: 'none', url: '' } } = req.body || {};
    const annObj = {
      description: description.trim(),
      media: { type: media?.type || 'none', url: media?.url || '' },
      postedAt: Date.now(),
      author: userId,
    };

    const annRef = await firestore.collection('cios').doc(cioId).collection('announcements').add(annObj);
    res.status(201).json({ id: annRef.id, ...annObj });
  } catch (err) {
    console.error('Error creating announcement:', err);
    res.status(500).json({ error: 'Failed to create announcement' });
  }
});

// PUT /api/cios/:id/announcements/:annId - edit announcement (owner only)
router.put('/:id/announcements/:annId', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId, annId } = req.params;
    const userId = req.userId;
    const cioDoc = await firestore.collection('cios').doc(cioId).get();

    if (!cioDoc.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioDoc.data();

    const memberEntry = cio.members?.[userId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may edit announcements' });

    const annRef = firestore.collection('cios').doc(cioId).collection('announcements').doc(annId);
    const annSnap = await annRef.get();
    if (!annSnap.exists) return res.status(404).json({ error: 'Announcement not found' });

    const { description, media } = req.body || {};
    const updates = {};
    if (typeof description === 'string') updates.description = description.trim();
    if (media && typeof media === 'object')
      updates.media = { type: media.type || 'none', url: media.url || '' };

    if (Object.keys(updates).length === 0)
      return res.status(400).json({ error: 'No updatable fields provided' });

    await annRef.update(updates);
    const updated = (await annRef.get()).data();
    res.json({ id: annId, ...updated });
  } catch (err) {
    console.error('Error editing announcement:', err);
    res.status(500).json({ error: 'Failed to edit announcement' });
  }
});

// DELETE /api/cios/:id/announcements/:annId - delete announcement (owner only)
router.delete('/:id/announcements/:annId', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId, annId } = req.params;
    const userId = req.userId;

    const cioDoc = await firestore.collection('cios').doc(cioId).get();
    if (!cioDoc.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioDoc.data();

    const memberEntry = cio.members?.[userId];
    const isOwner = !!(memberEntry && memberEntry.role === 'owner');
    // allow owner OR site admin to delete
    if (!isOwner) {
      try {
        const userDoc = await firestore.collection('users').doc(userId).get();
        const u = userDoc.exists ? userDoc.data() : {};
        if (!u || u.role !== 'admin') return res.status(403).json({ error: 'Forbidden: only the CIO owner or site admin may delete announcements' });
      } catch (e) {
        console.warn('Failed to verify admin for announcement delete', e);
        return res.status(500).json({ error: 'Server error' });
      }
    }

    const annRef = firestore.collection('cios').doc(cioId).collection('announcements').doc(annId);
    const annSnap = await annRef.get();
    if (!annSnap.exists) return res.status(404).json({ error: 'Announcement not found' });

    await annRef.delete();
    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting announcement:', err);
    res.status(500).json({ error: 'Failed to delete announcement' });
  }
});

  // PUT /api/cios/:id/description - update CIO description/pfp (owner only)
  router.put('/:id/description', ensureFirebase, verifyToken, async (req, res) => {
    try {
      const { id: cioId } = req.params;
      const userId = req.userId;
      const cioRef = firestore.collection('cios').doc(cioId);
      const cioSnap = await cioRef.get();
      if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
      const cio = cioSnap.data();

      const memberEntry = cio.members?.[userId];
      const isOwner = !!(memberEntry && memberEntry.role === 'owner');
      if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may update description' });

      const { description, pfp } = req.body || {};
      const updates = {};

      if (description !== undefined) {
        if (typeof description !== 'string') return res.status(400).json({ error: 'Description must be a string' });
        updates.description = String(description).trim();
      }

      if (pfp !== undefined) {
        if (typeof pfp !== 'string') return res.status(400).json({ error: 'Profile picture must be a string URL' });
        updates.pfp = String(pfp).trim();
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'No valid fields provided to update' });
      }

      await cioRef.update(updates);
      const updated = (await cioRef.get()).data();
      res.json({ id: cioId, ...updated });
    } catch (err) {
      console.error('Error updating CIO description:', err);
      res.status(500).json({ error: 'Failed to update description' });
    }
  });

  // PUT /api/cios/:id/interests - update CIO interests (owner only)
  router.put('/:id/interests', ensureFirebase, verifyToken, async (req, res) => {
    try {
      const { id: cioId } = req.params;
      const userId = req.userId;
      const cioRef = firestore.collection('cios').doc(cioId);
      const cioSnap = await cioRef.get();
      if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
      const cio = cioSnap.data();

      // Only owner may update interests
      const memberEntry = cio.members?.[userId];
      const isOwner = !!(memberEntry && memberEntry.role === 'owner');
      if (!isOwner) return res.status(403).json({ error: 'Forbidden: only the CIO owner may update interests' });

      const { interests } = req.body || {};
      const safe = Array.isArray(interests) ? interests.map((s) => String(s).trim()).filter(Boolean) : [];

      await cioRef.update({ interests: safe });
      const updated = (await cioRef.get()).data();
      res.json({ id: cioId, ...updated });
    } catch (err) {
      console.error('Error updating CIO interests:', err);
      res.status(500).json({ error: 'Failed to update interests' });
    }
  });

// GET /api/cios/feed/announcements - get all announcements from user's joined CIOs
router.get('/feed/announcements', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ error: 'Authentication required' });

    // Get user's joined CIOs
    const userDoc = await firestore.collection('users').doc(userId).get();
    if (!userDoc.exists) return res.status(404).json({ error: 'User not found' });
    
    const userData = userDoc.data();
    const joinedCIOs = userData.joined_CIOs || [];

    if (joinedCIOs.length === 0) {
      return res.json({ announcements: [] });
    }

    // Fetch all announcements from each joined CIO
    const allAnnouncements = [];
    
    for (const cioId of joinedCIOs) {
      try {
        // Get CIO name
        const cioDoc = await firestore.collection('cios').doc(cioId).get();
        const cioName = cioDoc.exists ? cioDoc.data().name : 'Unknown CIO';
        
        // Get announcements for this CIO
        const annSnap = await firestore.collection('cios').doc(cioId).collection('announcements').get();
        
        annSnap.forEach((doc) => {
          const annData = doc.data();
          allAnnouncements.push({
            id: doc.id,
            cioId,
            cioName,
            description: annData.description || '',
            postedAt: annData.postedAt || Date.now(),
            author: annData.author || '',
            media: annData.media || null
          });
        });
      } catch (e) {
        console.error(`Failed to fetch announcements for CIO ${cioId}:`, e);
      }
    }

    // Sort by postedAt descending (most recent first)
    allAnnouncements.sort((a, b) => b.postedAt - a.postedAt);

    res.json({ announcements: allAnnouncements });
  } catch (err) {
    console.error('Error fetching announcements feed:', err);
    res.status(500).json({ error: 'Failed to fetch announcements' });
  }
});

module.exports = router;

// PATCH /api/cios/:id - admin only: update CIO attributes (name, tagline, description, public, interests)
router.patch('/:id', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, tagline, description, interests, website, featured } = req.body || {};
    const cioRef = firestore.collection('cios').doc(id);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    const updates = {};
    if (typeof name === 'string' && name.trim().length > 0) updates.name = name.trim();
    if (typeof tagline === 'string') updates.tagline = tagline.trim();
    if (typeof description === 'string') updates.description = description.trim();
    // enforce public CIOs regardless of payload
    updates.public = true;
    if (Array.isArray(interests)) updates.interests = interests.map((s) => String(s).trim()).filter(Boolean);
    // allow admin to set profile picture URL or data URL
    if (typeof req.body?.pfp === 'string') {
      updates.pfp = req.body.pfp.trim();
    }
    if (typeof req.body?.pfpKey === 'string') {
      updates.pfpKey = req.body.pfpKey.trim();
    }
    if (typeof website === 'string' && website.trim().length > 0) updates.website = website.trim();
    if (typeof featured === 'boolean') updates.featured = !!featured;

    if (Object.keys(updates).length === 0) return res.status(400).json({ error: 'No valid fields provided to update' });

    await cioRef.update(updates);
    const updated = (await cioRef.get()).data();
    res.json({ id, ...updated });
  } catch (e) {
    console.error('Failed to patch CIO attributes (admin):', e);
    res.status(500).json({ error: 'Failed to update CIO' });
  }
});

// POST /api/cios/:id/join - join a CIO as a member
router.post('/:id/join', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const cioRef = firestore.collection('cios').doc(id);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioSnap.data();

    // Check if user is blocked
    if (cio.blockedUsers && cio.blockedUsers[userId]) {
      return res.status(403).json({ error: 'You are blocked from joining this CIO' });
    }

    if (cio.members && Object.prototype.hasOwnProperty.call(cio.members, userId)) {
      return res.json({ success: true, message: 'Already a member' });
    }

    // Add member entry on CIO
    await cioRef.update({ [`members.${userId}`]: { role: 'member' } });

    // Update user document joined_CIOs array
    try {
      await firestore.collection('users').doc(userId).update({ joined_CIOs: admin.firestore.FieldValue.arrayUnion(id) });
    } catch (e) {
      console.warn('Failed to update joined_CIOs for user', userId, e);
    }

    // Keep legacy reverse mapping as well
    try {
      await firestore.collection('users').doc(userId).collection('cios').doc(id).set({ joined: new Date().toISOString() });
    } catch (e) {
      // ignore
    }

    const updated = (await cioRef.get()).data();
    res.json({ success: true, cio: { id, ...updated } });
  } catch (err) {
    console.error('Error joining CIO:', err);
    res.status(500).json({ error: 'Failed to join CIO' });
  }
});

// POST /api/cios/:id/unblock/:userId - unblock a user (owner only)
router.post('/:id/unblock/:userId', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id: cioId, userId: targetUserId } = req.params;
    const requesterId = req.userId;

    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    
    const cio = cioSnap.data();
    const requesterEntry = cio.members?.[requesterId];
    const isOwner = !!(requesterEntry && requesterEntry.role === 'owner');
    
    if (!isOwner) {
      return res.status(403).json({ error: 'Forbidden: only the CIO owner may unblock users' });
    }

    // Remove from blocked list
    await cioRef.update({
      [`blockedUsers.${targetUserId}`]: admin.firestore.FieldValue.delete()
    });

    res.json({ success: true, message: 'User unblocked successfully' });
  } catch (err) {
    console.error('Error unblocking user:', err);
    res.status(500).json({ error: 'Failed to unblock user' });
  }
});

// POST /api/cios/:id/leave - leave a CIO (unless owner)
router.post('/:id/leave', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;
    const cioRef = firestore.collection('cios').doc(id);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioSnap.data();

    const memberEntry = cio.members?.[userId];
    if (!memberEntry) return res.status(400).json({ error: 'Not a member' });
    if (memberEntry && memberEntry.role === 'owner') return res.status(403).json({ error: 'Owner cannot leave the CIO' });

    // Remove member entry
    await cioRef.update({ [`members.${userId}`]: admin.firestore.FieldValue.delete() });

    // Remove user from all groups in this CIO
    const groups = cio.groups || {};
    const groupUpdates = {};
    let hasGroupUpdates = false;
    
    for (const [groupId, groupData] of Object.entries(groups)) {
      if (groupData.memberIds && groupData.memberIds.includes(userId)) {
        groupUpdates[`groups.${groupId}.memberIds`] = groupData.memberIds.filter(id => id !== userId);
        hasGroupUpdates = true;
      }
    }
    
    if (hasGroupUpdates) {
      await cioRef.update(groupUpdates);
    }

    // Remove from user's joined_CIOs and groups
    try {
      const userRef = firestore.collection('users').doc(userId);
      const userSnap = await userRef.get();
      
      if (userSnap.exists) {
        const userData = userSnap.data();
        const updates = {
          joined_CIOs: admin.firestore.FieldValue.arrayRemove(id)
        };
        
        // Remove all groups from this CIO
        if (userData.groups) {
          updates.groups = userData.groups.filter(g => g.cioId !== id);
        }
        
        await userRef.update(updates);
      }
    } catch (e) {
      console.warn('Failed to remove joined_CIOs for user', userId, e);
    }

    // Remove legacy reverse mapping if present
    try {
      await firestore.collection('users').doc(userId).collection('cios').doc(id).delete();
    } catch (e) {
      // ignore
    }

    const updated = (await cioRef.get()).data();
    res.json({ success: true, cio: { id, ...updated } });
  } catch (err) {
    console.error('Error leaving CIO:', err);
    res.status(500).json({ error: 'Failed to leave CIO' });
  }
});

// POST /api/cios/:id/addMember - admin only: add a user to CIO by email or userId
router.post('/:id/addMember', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { email, userId: incomingUserId } = req.body || {};
    let userId = incomingUserId;
    if (!userId) {
      if (!email || typeof email !== 'string') return res.status(400).json({ error: 'email or userId required' });
      const normalized = email.trim().toLowerCase();
      const snap = await firestore.collection('users').where('email', '==', normalized).limit(1).get();
      if (snap.empty) return res.status(404).json({ error: 'No user found with that email' });
      userId = snap.docs[0].id;
    }

    const cioRef = firestore.collection('cios').doc(id);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    // Add member entry
    await cioRef.update({ [`members.${userId}`]: { role: 'member' } });

    // Update user's joined_CIOs and reverse mapping
    try {
      await firestore.collection('users').doc(userId).update({ joined_CIOs: admin.firestore.FieldValue.arrayUnion(id) });
      await firestore.collection('users').doc(userId).collection('cios').doc(id).set({ joined: new Date().toISOString() });
    } catch (e) {
      console.warn('Failed to write reverse membership mapping for user', userId, e);
    }

    const updated = (await cioRef.get()).data();
    res.json({ success: true, cio: { id, ...updated } });
  } catch (e) {
    console.error('Failed to add member to CIO', e);
    res.status(500).json({ error: 'Failed to add member' });
  }
});

// DELETE /api/cios/:id/members/:uid - admin only: remove a member from CIO
router.delete('/:id/members/:uid', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id, uid } = req.params;
    const cioRef = firestore.collection('cios').doc(id);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });

    const memberEntry = cioSnap.data().members?.[uid];
    if (!memberEntry) return res.status(404).json({ error: 'User is not a member' });

    // Prevent removing owner via this route; require explicit transfer first
    if (memberEntry.role === 'owner') return res.status(400).json({ error: 'Cannot remove the owner. Transfer ownership first.' });

    await cioRef.update({ [`members.${uid}`]: admin.firestore.FieldValue.delete() });
    try {
      await firestore.collection('users').doc(uid).update({ joined_CIOs: admin.firestore.FieldValue.arrayRemove(id) });
      await firestore.collection('users').doc(uid).collection('cios').doc(id).delete();
    } catch (e) {
      console.warn('Failed to remove reverse mapping for user', uid, e);
    }

    const updated = (await cioRef.get()).data();
    res.json({ success: true, cio: { id, ...updated } });
  } catch (e) {
    console.error('Failed to remove member from CIO', e);
    res.status(500).json({ error: 'Failed to remove member' });
  }
});

// POST /api/cios/:id/setExecutive - admin or current CIO owner: set the CIO owner by email or userId
router.post('/:id/setExecutive', ensureFirebase, verifyToken, async (req, res) => {
  try {
    // allow either site-admins or the current CIO owner to transfer/set executive
    const requesterId = req.userId;
    const { id } = req.params;
    const { email, userId: incomingUserId } = req.body || {};
    let newOwnerId = incomingUserId;
    if (!newOwnerId) {
      if (!email || typeof email !== 'string') return res.status(400).json({ error: 'email or userId required' });
      const normalized = email.trim().toLowerCase();
      const snap = await firestore.collection('users').where('email', '==', normalized).limit(1).get();
      if (snap.empty) return res.status(404).json({ error: 'No user found with that email' });
      newOwnerId = snap.docs[0].id;
    }

    const cioRef = firestore.collection('cios').doc(id);
    const cioSnap = await cioRef.get();
    if (!cioSnap.exists) return res.status(404).json({ error: 'CIO not found' });
    const cio = cioSnap.data();

    // authorization: requester must be site admin OR current owner of this CIO
    try {
      const userDoc = await firestore.collection('users').doc(requesterId).get();
      const user = userDoc.exists ? userDoc.data() : {};
      const isAdmin = user && user.role === 'admin';
      const memberEntry = cio.members?.[requesterId];
      const isOwner = !!(memberEntry && memberEntry.role === 'owner');
      if (!isAdmin && !isOwner) return res.status(403).json({ error: 'Forbidden: only site admins or the CIO owner may transfer ownership' });
    } catch (e) {
      console.warn('Failed to verify requester for setExecutive', e);
      return res.status(500).json({ error: 'Server error' });
    }

    // Build batch: demote existing owner(s) to member, promote new owner to owner
    const batch = firestore.batch();
    const cioDocRef = cioRef;
    // demote current owners
    if (cio.members && typeof cio.members === 'object') {
      for (const [uid, m] of Object.entries(cio.members)) {
        if (m && m.role === 'owner' && uid !== newOwnerId) {
          batch.update(cioDocRef, { [`members.${uid}`]: { role: 'member' } });
        }
      }
    }
    // promote/set new owner
    batch.update(cioDocRef, { [`members.${newOwnerId}`]: { role: 'owner' } });

    await batch.commit();
    const updated = (await cioRef.get()).data();
    res.json({ success: true, cio: { id, ...updated } });
  } catch (e) {
    console.error('Failed to set executive for CIO', e);
    res.status(500).json({ error: 'Failed to set executive' });
  }
});

