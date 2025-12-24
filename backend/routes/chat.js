// backend/routes/chat.js
// Real-time chat endpoints for CIOs

const express = require('express');
const router = express.Router();
const { firestore } = require('../config/firebase');
const { verifyToken } = require('./auth');

/**
 * GET /api/chat/:cioId/messages
 * Get recent chat messages for a CIO (last 100)
 * Only members can view messages
 */
router.get('/:cioId/messages', verifyToken, async (req, res) => {
  try {
    const { cioId } = req.params;
    const userId = req.userId;

    // Verify user is a member of this CIO
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();

    if (!cioSnap.exists) {
      return res.status(404).json({ error: 'CIO not found' });
    }

    const cioData = cioSnap.data();
    const members = cioData.members || {};

    if (!members[userId]) {
      return res.status(403).json({ error: 'You must be a member to view chat' });
    }

    // Fetch last 100 messages
    const messagesSnap = await cioRef
      .collection('chat')
      .orderBy('timestamp', 'desc')
      .limit(100)
      .get();

    const messages = [];
    messagesSnap.forEach((doc) => {
      messages.push({
        id: doc.id,
        ...doc.data(),
      });
    });

    // Return in chronological order (oldest first)
    messages.reverse();

    res.json(messages);
  } catch (error) {
    console.error('Failed to fetch chat messages:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch messages' });
  }
});

/**
 * POST /api/chat/:cioId/messages
 * Send a new chat message
 * Only members can send messages
 */
router.post('/:cioId/messages', verifyToken, async (req, res) => {
  try {
    const { cioId } = req.params;
    const userId = req.userId;
    const { message } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message cannot be empty' });
    }

    if (message.length > 2000) {
      return res.status(400).json({ error: 'Message too long (max 2000 characters)' });
    }

    // Verify user is a member
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();

    if (!cioSnap.exists) {
      return res.status(404).json({ error: 'CIO not found' });
    }

    const cioData = cioSnap.data();
    const members = cioData.members || {};

    if (!members[userId]) {
      return res.status(403).json({ error: 'You must be a member to send messages' });
    }

    // Get user info
    const userSnap = await firestore.collection('users').doc(userId).get();
    const userData = userSnap.exists ? userSnap.data() : {};
    const userRole = members[userId]?.role || 'member';

    // Create message
    const messageData = {
      userId,
      userName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Unknown User',
      userRole,
      message: message.trim(),
      timestamp: Date.now(),
    };

    const messageRef = await cioRef.collection('chat').add(messageData);

    res.status(201).json({
      id: messageRef.id,
      ...messageData,
    });
  } catch (error) {
    console.error('Failed to send chat message:', error);
    res.status(500).json({ error: error.message || 'Failed to send message' });
  }
});

/**
 * DELETE /api/chat/:cioId/messages/:messageId
 * Delete a chat message (message author or owner)
 */
router.delete('/:cioId/messages/:messageId', verifyToken, async (req, res) => {
  try {
    const { cioId, messageId } = req.params;
    const userId = req.userId;

    // Verify user is a member
    const cioRef = firestore.collection('cios').doc(cioId);
    const cioSnap = await cioRef.get();

    if (!cioSnap.exists) {
      return res.status(404).json({ error: 'CIO not found' });
    }

    const cioData = cioSnap.data();
    const members = cioData.members || {};
    const userRole = members[userId]?.role;

    if (!members[userId]) {
      return res.status(403).json({ error: 'You must be a member to delete messages' });
    }

    // Get the message to check ownership
    const messageDoc = await cioRef.collection('chat').doc(messageId).get();
    
    if (!messageDoc.exists) {
      return res.status(404).json({ error: 'Message not found' });
    }

    const messageData = messageDoc.data();
    const isOwner = userRole === 'owner';
    const isAuthor = messageData.userId === userId;

    // Allow deletion if user is the author or an owner
    if (!isOwner && !isAuthor) {
      return res.status(403).json({ error: 'You can only delete your own messages' });
    }

    // Delete message
    await cioRef.collection('chat').doc(messageId).delete();

    res.json({ message: 'Message deleted successfully' });
  } catch (error) {
    console.error('Failed to delete chat message:', error);
    res.status(500).json({ error: error.message || 'Failed to delete message' });
  }
});

module.exports = router;
