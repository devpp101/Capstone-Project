const express = require('express');
const { db } = require('../config/firebase');
const { verifyToken, requireRole } = require('./auth');

const router = express.Router();
const clubsRef = db.ref('clubs');

const mapClubsSnapshot = (snapshot) => {
  const value = snapshot.val() || {};
  return Object.entries(value).map(([id, club]) => ({
    id,
    ...club,
  }));
};

const normalizeTags = (tags) => {
  if (!tags) return [];
  if (Array.isArray(tags)) {
    return tags.map((tag) => String(tag).trim()).filter(Boolean);
  }
  if (typeof tags === 'string') {
    return tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  return [];
};

// GET /api/clubs - list clubs. Admins get all, presidents get published + their drafts, users get published only.
router.get('/', verifyToken, async (req, res) => {
  try {
    const snapshot = await clubsRef.once('value');
    let clubs = mapClubsSnapshot(snapshot);

    if (req.userRole === 'admin') {
      // admins get everything
      return res.json({ clubs });
    }

    if (req.userRole === 'cio_leader') {
      clubs = clubs.filter(
        (club) => club.status === 'published' || club.ownerId === req.userId
      );
      return res.json({ clubs });
    }

    // simple users only see published clubs
    clubs = clubs.filter((club) => club.status === 'published');
    res.json({ clubs });
  } catch (error) {
    console.error('Fetch clubs error:', error);
    res.status(500).json({ error: 'Failed to fetch clubs' });
  }
});

// GET /api/clubs/mine - list clubs created by the current user (or all for admin)
router.get('/mine', verifyToken, async (req, res) => {
  try {
    const snapshot = await clubsRef.once('value');
    let clubs = mapClubsSnapshot(snapshot);

    if (req.userRole === 'admin') {
      return res.json({ clubs });
    }

    clubs = clubs.filter((club) => club.ownerId === req.userId);
    res.json({ clubs });
  } catch (error) {
    console.error('Fetch my clubs error:', error);
    res.status(500).json({ error: 'Failed to fetch clubs' });
  }
});

// POST /api/clubs - create a new club (presidents & admins)
router.post('/', verifyToken, requireRole('cio_leader', 'admin'), async (req, res) => {
  try {
    const { name, description, tags } = req.body;

    if (!name || !description) {
      return res.status(400).json({ error: 'Name and description are required' });
    }

    const ownerSnapshot = await db.ref(`users/${req.userId}`).once('value');
    const ownerData = ownerSnapshot.val();
    const ownerName = ownerData
      ? `${ownerData.firstName || ''} ${ownerData.lastName || ''}`.trim()
      : 'Unknown';

    const now = new Date().toISOString();
    const newClubRef = clubsRef.push();
    const clubData = {
      name,
      description,
      tags: normalizeTags(tags),
      ownerId: req.userId,
      ownerName,
      status: req.userRole === 'admin' && req.body.publish ? 'published' : 'draft',
      createdAt: now,
      updatedAt: now,
      publishedAt: null,
    };

    if (clubData.status === 'published') {
      clubData.publishedAt = now;
    }

    await newClubRef.set(clubData);

    res.status(201).json({
      message: 'Club created successfully',
      club: { id: newClubRef.key, ...clubData },
    });
  } catch (error) {
    console.error('Create club error:', error);
    res.status(500).json({ error: 'Failed to create club' });
  }
});

// PATCH /api/clubs/:id - update club details (owner or admin)
router.patch('/:id', verifyToken, requireRole('cio_leader', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    const allowedFields = ['name', 'description', 'tags'];

    allowedFields.forEach((field) => {
      if (field in req.body) {
        updates[field] = field === 'tags' ? normalizeTags(req.body[field]) : req.body[field];
      }
    });

    const clubRef = clubsRef.child(id);
    const snapshot = await clubRef.once('value');

    if (!snapshot.exists()) {
      return res.status(404).json({ error: 'Club not found' });
    }

    const clubData = snapshot.val();

    if (req.userRole !== 'admin' && clubData.ownerId !== req.userId) {
      return res.status(403).json({ error: 'You do not have permission to modify this club' });
    }

    if ('status' in req.body) {
      if (req.userRole !== 'admin') {
        return res.status(403).json({ error: 'Only admins can change club status directly' });
      }
      updates.status = req.body.status;
      updates.publishedAt = req.body.status === 'published' ? new Date().toISOString() : null;
    }

    updates.updatedAt = new Date().toISOString();
    await clubRef.update(updates);

    const updatedSnapshot = await clubRef.once('value');
    res.json({ message: 'Club updated successfully', club: { id, ...updatedSnapshot.val() } });
  } catch (error) {
    console.error('Update club error:', error);
    res.status(500).json({ error: 'Failed to update club' });
  }
});

// POST /api/clubs/:id/publish - publish a club (owner or admin)
router.post('/:id/publish', verifyToken, requireRole('cio_leader', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const clubRef = clubsRef.child(id);
    const snapshot = await clubRef.once('value');

    if (!snapshot.exists()) {
      return res.status(404).json({ error: 'Club not found' });
    }

    const clubData = snapshot.val();

    if (req.userRole !== 'admin' && clubData.ownerId !== req.userId) {
      return res.status(403).json({ error: 'You do not have permission to publish this club' });
    }

    const updates = {
      status: 'published',
      publishedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await clubRef.update(updates);

    res.json({
      message: 'Club published successfully',
      club: { id, ...clubData, ...updates },
    });
  } catch (error) {
    console.error('Publish club error:', error);
    res.status(500).json({ error: 'Failed to publish club' });
  }
});

// DELETE /api/clubs/:id - delete a club (admin only)
router.delete('/:id', verifyToken, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const clubRef = clubsRef.child(id);
    const snapshot = await clubRef.once('value');

    if (!snapshot.exists()) {
      return res.status(404).json({ error: 'Club not found' });
    }

    await clubRef.remove();

    res.json({ message: 'Club deleted successfully' });
  } catch (error) {
    console.error('Delete club error:', error);
    res.status(500).json({ error: 'Failed to delete club' });
  }
});

module.exports = router;
