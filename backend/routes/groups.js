// backend/routes/groups.js
// Group management endpoints for CIOs

const express = require('express');
const router = express.Router();
const { firestore, admin } = require('../config/firebase');
const { verifyToken } = require('./auth');

/**
 * GET /api/groups/:cioId
 * Get all groups for a CIO
 * Only members can view groups
 */
router.get('/:cioId', verifyToken, async (req, res) => {
  try {
    const { cioId } = req.params;
    const userId = req.userId;

    // Verify user is a member
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();

    if (!cioSnap.exists) {
      return res.status(404).json({ error: 'CIO not found' });
    }

    const cioData = cioSnap.data();
    const members = cioData.members || {};

    if (!members[userId]) {
      return res.status(403).json({ error: 'You must be a member to view groups' });
    }

    // Get groups
    const groups = cioData.groups || {};
    
    // Convert to array format
    const groupsList = Object.entries(groups).map(([id, data]) => ({
      id,
      ...data,
    }));

    res.json(groupsList);
  } catch (error) {
    console.error('Failed to fetch groups:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch groups' });
  }
});

/**
 * POST /api/groups/:cioId
 * Create a new group (owner only)
 */
router.post('/:cioId', verifyToken, async (req, res) => {
  try {
    const { cioId } = req.params;
    const userId = req.userId;
    const { name, memberIds } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ error: 'Group name is required' });
    }

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ error: 'At least one member is required' });
    }

    // Verify user is owner
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();

    if (!cioSnap.exists) {
      return res.status(404).json({ error: 'CIO not found' });
    }

    const cioData = cioSnap.data();
    const members = cioData.members || {};
    const userRole = members[userId]?.role;

    if (userRole !== 'owner') {
      return res.status(403).json({ error: 'Only owners can create groups' });
    }

    // Verify all memberIds are valid members
    const invalidMembers = memberIds.filter(id => !members[id]);
    if (invalidMembers.length > 0) {
      return res.status(400).json({ error: 'Some member IDs are not valid CIO members' });
    }

    // Create group
    const groupId = firestore.collection('_').doc().id; // Generate unique ID
    const groupData = {
      name: name.trim(),
      memberIds,
      createdAt: Date.now(),
      createdBy: userId,
    };

    const groups = cioData.groups || {};
    groups[groupId] = groupData;

    await cioRef.update({ groups });

    // Update user documents to add group membership
    const batch = firestore.batch();
    for (const memberId of memberIds) {
      const userRef = firestore.collection('users').doc(memberId);
      const userSnap = await userRef.get();
      
      if (userSnap.exists) {
        const userData = userSnap.data();
        const userGroups = userData.groups || [];
        
        // Add group reference if not already present
        const groupRef = { cioId, groupId, groupName: groupData.name };
        const exists = userGroups.some(g => g.cioId === cioId && g.groupId === groupId);
        
        if (!exists) {
          userGroups.push(groupRef);
          batch.update(userRef, { groups: userGroups });
        }
      }
    }
    await batch.commit();

    res.status(201).json({
      id: groupId,
      ...groupData,
    });
  } catch (error) {
    console.error('Failed to create group:', error);
    res.status(500).json({ error: error.message || 'Failed to create group' });
  }
});

/**
 * PUT /api/groups/:cioId/:groupId
 * Update a group (owner only)
 */
router.put('/:cioId/:groupId', verifyToken, async (req, res) => {
  try {
    const { cioId, groupId } = req.params;
    const userId = req.userId;
    const { name, memberIds } = req.body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return res.status(400).json({ error: 'Group name is required' });
    }

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ error: 'At least one member is required' });
    }

    // Verify user is owner
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();

    if (!cioSnap.exists) {
      return res.status(404).json({ error: 'CIO not found' });
    }

    const cioData = cioSnap.data();
    const members = cioData.members || {};
    const userRole = members[userId]?.role;

    if (userRole !== 'owner') {
      return res.status(403).json({ error: 'Only owners can update groups' });
    }

    const groups = cioData.groups || {};
    if (!groups[groupId]) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Verify all memberIds are valid members
    const invalidMembers = memberIds.filter(id => !members[id]);
    if (invalidMembers.length > 0) {
      return res.status(400).json({ error: 'Some member IDs are not valid CIO members' });
    }

    const oldMemberIds = groups[groupId].memberIds || [];

    // Update group
    groups[groupId] = {
      ...groups[groupId],
      name: name.trim(),
      memberIds,
      updatedAt: Date.now(),
    };

    await cioRef.update({ groups });

    // Update user documents
    const batch = firestore.batch();

    // Remove group from users no longer in it
    const removedMembers = oldMemberIds.filter(id => !memberIds.includes(id));
    for (const memberId of removedMembers) {
      const userRef = firestore.collection('users').doc(memberId);
      const userSnap = await userRef.get();
      
      if (userSnap.exists) {
        const userData = userSnap.data();
        const userGroups = (userData.groups || []).filter(
          g => !(g.cioId === cioId && g.groupId === groupId)
        );
        batch.update(userRef, { groups: userGroups });
      }
    }

    // Add group to new members
    const addedMembers = memberIds.filter(id => !oldMemberIds.includes(id));
    for (const memberId of addedMembers) {
      const userRef = firestore.collection('users').doc(memberId);
      const userSnap = await userRef.get();
      
      if (userSnap.exists) {
        const userData = userSnap.data();
        const userGroups = userData.groups || [];
        const groupRef = { cioId, groupId, groupName: groups[groupId].name };
        
        const exists = userGroups.some(g => g.cioId === cioId && g.groupId === groupId);
        if (!exists) {
          userGroups.push(groupRef);
          batch.update(userRef, { groups: userGroups });
        }
      }
    }

    await batch.commit();

    res.json({
      id: groupId,
      ...groups[groupId],
    });
  } catch (error) {
    console.error('Failed to update group:', error);
    res.status(500).json({ error: error.message || 'Failed to update group' });
  }
});

/**
 * DELETE /api/groups/:cioId/:groupId
 * Delete a group (owner only)
 */
router.delete('/:cioId/:groupId', verifyToken, async (req, res) => {
  try {
    const { cioId, groupId } = req.params;
    const userId = req.userId;

    // Verify user is owner
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();

    if (!cioSnap.exists) {
      return res.status(404).json({ error: 'CIO not found' });
    }

    const cioData = cioSnap.data();
    const members = cioData.members || {};
    const userRole = members[userId]?.role;

    if (userRole !== 'owner') {
      return res.status(403).json({ error: 'Only owners can delete groups' });
    }

    const groups = cioData.groups || {};
    if (!groups[groupId]) {
      return res.status(404).json({ error: 'Group not found' });
    }

    const group = groups[groupId];
    const memberIds = group.memberIds || [];

    // Delete group from CIO
    delete groups[groupId];
    await cioRef.update({ groups });

    // Remove group from all user documents
    const batch = firestore.batch();
    for (const memberId of memberIds) {
      const userRef = firestore.collection('users').doc(memberId);
      const userSnap = await userRef.get();
      
      if (userSnap.exists) {
        const userData = userSnap.data();
        const userGroups = (userData.groups || []).filter(
          g => !(g.cioId === cioId && g.groupId === groupId)
        );
        batch.update(userRef, { groups: userGroups });
      }
    }
    await batch.commit();

    res.json({ message: 'Group deleted successfully' });
  } catch (error) {
    console.error('Failed to delete group:', error);
    res.status(500).json({ error: error.message || 'Failed to delete group' });
  }
});

module.exports = router;
