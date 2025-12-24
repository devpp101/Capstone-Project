// backend/routes/auth.js
// Auth & profile routes backed by Firestore (NOT Realtime DB).

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { firestore, firebaseReady } = require('../config/firebase');
const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Helper: generate JWT
const generateToken = (userId) => jwt.sign({ userId }, JWT_SECRET, { expiresIn: '24h' });

// Helper: password hashing and compare
const hashPassword = async (password) => bcrypt.hash(password, 10);
const comparePassword = async (password, hashed) => bcrypt.compare(password, hashed);

const ALLOWED_ROLES = ['member', 'cio_exec', 'admin'];

// Middleware: ensure Firebase initialized
const ensureFirebase = (req, res, next) => {
  if (!firebaseReady || !firestore) {
    console.error('❌ Firebase not initialized. Blocked route:', req.method, req.originalUrl);
    return res.status(500).json({
      error: 'Server not ready: Firebase not initialized. Check backend/config/firebase.js credentials.',
    });
  }
  next();
};

// ===== SIGNUP =====
router.post('/signup', ensureFirebase, async (req, res) => {
  try {
    const { firstName, lastName, email, password, role } = req.body;

    if (!firstName || !lastName || !email || !password)
      return res.status(400).json({ error: 'All fields are required' });

    // Restrict to @virginia.edu
    const UVA_EMAIL_REGEX = /^[^@\s]+@virginia\.edu$/i;
    if (!UVA_EMAIL_REGEX.test(email.trim()))
      return res.status(400).json({ error: 'You must sign up with your @virginia.edu email.' });

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRole = String(role || 'member').toLowerCase();

    if (!ALLOWED_ROLES.includes(normalizedRole))
      return res.status(400).json({ error: 'Invalid role. Must be member, cio_exec, or admin' });

    // Check if user exists
    const existingSnap = await firestore
      .collection('users')
      .where('email', '==', normalizedEmail)
      .get();

    if (!existingSnap.empty)
      return res.status(400).json({ error: 'User already exists with this email' });

    // Create new user
    const hashedPassword = await hashPassword(password);

    const userData = {
      firstName,
      lastName,
      email: normalizedEmail,
      role: normalizedRole,
      password: hashedPassword,
      description: '',
      createdAt: new Date().toISOString(),
      isActive: true,
      interests: [],
      links: {},
      skills: [],
      // track CIOs this user has joined (array of CIO ids)
      joined_CIOs: [],
    };

    const newUserRef = await firestore.collection('users').add(userData);
    const token = generateToken(newUserRef.id);

    const { password: _, ...userWithoutPassword } = userData;
    res.status(201).json({
      message: 'User created successfully',
      user: { ...userWithoutPassword, id: newUserRef.id },
      token,
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== LOGIN =====
router.post('/login', ensureFirebase, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'Email and password are required' });

    const userSnap = await firestore
      .collection('users')
      .where('email', '==', email.trim().toLowerCase())
      .limit(1)
      .get();

    if (userSnap.empty) return res.status(401).json({ error: 'Invalid credentials' });

    const doc = userSnap.docs[0];
    const user = doc.data();

    if (!user.isActive)
      return res.status(401).json({ error: 'Account is deactivated' });

    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid)
      return res.status(401).json({ error: 'Invalid credentials' });

    const token = generateToken(doc.id);
    const { password: _, ...userWithoutPassword } = user;
    console.log('[auth] login successful for userId=', doc.id);
    res.json({
      message: 'Login successful',
      user: { ...userWithoutPassword, id: doc.id },
      token,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== VERIFY TOKEN =====
const verifyToken = (req, res, next) => {
  const authHeader = req.header('Authorization');
  const token = authHeader?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Access denied. No token provided.' });
  if (!token) {
    console.warn('[auth] verifyToken: missing token in Authorization header');
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    console.warn('[auth] verifyToken: invalid token', error?.message || error);
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Middleware: require admin role
const requireAdmin = async (req, res, next) => {
  try {
    if (!req.userId) return res.status(401).json({ error: 'Unauthorized' });
    const doc = await firestore.collection('users').doc(req.userId).get();
    if (!doc.exists) return res.status(401).json({ error: 'Unauthorized' });
    const user = doc.data();
    if (user && user.role === 'admin') {
      return next();
    }
    return res.status(403).json({ error: 'Forbidden: admin only' });
  } catch (e) {
    console.error('requireAdmin error', e);
    return res.status(500).json({ error: 'Server error' });
  }
};

// ===== GET PROFILE =====
router.get('/profile', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const docSnap = await firestore.collection('users').doc(req.userId).get();
    if (!docSnap.exists)
      return res.status(404).json({ error: 'User not found' });

    const user = docSnap.data();
    const { password, ...userWithoutPassword } = user;
    res.json({ user: { ...userWithoutPassword, id: req.userId } });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== LOGOUT =====
router.post('/logout', verifyToken, (req, res) => {
  res.json({ message: 'Logout successful' });
});

// ===== UPDATE DESCRIPTION =====
router.put('/description', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { description } = req.body;
    if (typeof description !== 'string')
      return res.status(400).json({ error: 'Description must be a string' });

    const userRef = firestore.collection('users').doc(req.userId);
    await userRef.update({ description });

    const updated = await userRef.get();
    const user = updated.data();
    const { password, ...userWithoutPassword } = user;

    res.json({
      message: 'Description updated successfully',
      user: { ...userWithoutPassword, id: req.userId },
    });
  } catch (error) {
    console.error('Update description error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== UPDATE INTERESTS =====
router.put('/interests', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { interests } = req.body;
    const list = Array.isArray(interests)
      ? Array.from(
          new Set(
            interests
              .filter((t) => typeof t === 'string')
              .map((t) => t.trim())
              .filter((t) => t.length > 0)
          )
        ).slice(0, 60)
      : [];

    const userRef = firestore.collection('users').doc(req.userId);
    await userRef.update({ interests: list });

    const updated = await userRef.get();
    const user = updated.data();
    const { password, ...userWithoutPassword } = user;

    res.json({
      message: 'Interests updated successfully',
      user: { ...userWithoutPassword, id: req.userId },
    });
  } catch (error) {
    console.error('Update interests error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== UPDATE LINKS =====
router.put('/links', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const links = req.body?.links || {};
    const github = typeof links.github === 'string' ? links.github.trim() : '';
    const linkedin = typeof links.linkedin === 'string' ? links.linkedin.trim() : '';

    const ghOk = !github || /^https?:\/\/(www\.)?github\.com\/[A-Za-z0-9-_.]+\/?$/.test(github);
    const liOk =
      !linkedin ||
      /^https?:\/\/(www\.)?linkedin\.com\/(in|school|company)\/[A-Za-z0-9-_.%]+\/?$/.test(linkedin);

    if (!ghOk || !liOk)
      return res.status(400).json({ error: 'Invalid link format' });

    const userRef = firestore.collection('users').doc(req.userId);
    await userRef.update({ links: { github, linkedin } });

    const updated = await userRef.get();
    const user = updated.data();
    const { password, ...userWithoutPassword } = user;

    res.json({
      message: 'Links updated successfully',
      user: { ...userWithoutPassword, id: req.userId },
    });
  } catch (e) {
    console.error('Update links error:', e);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== UPDATE SKILLS =====
router.put('/skills', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const incoming = Array.isArray(req.body?.skills) ? req.body.skills : [];
    const skills = Array.from(
      new Set(incoming.map((s) => String(s).trim()).filter(Boolean))
    ).slice(0, 60);

    const userRef = firestore.collection('users').doc(req.userId);
    await userRef.update({ skills });

    const updated = await userRef.get();
    const user = updated.data();
    const { password, ...userWithoutPassword } = user;

    res.json({
      message: 'Skills updated successfully',
      user: { ...userWithoutPassword, id: req.userId },
    });
  } catch (e) {
    console.error('Update skills error:', e);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== UPDATE PROFILE PHOTO =====
router.put('/photo', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const { url, key } = req.body || {};
    if (typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({ error: 'Photo URL is required' });
    }

    const updates = {
      pfp: url.trim(),
    };
    if (typeof key === 'string' && key.trim()) {
      updates.pfpKey = key.trim();
    }

    const userRef = firestore.collection('users').doc(req.userId);
    await userRef.update(updates);

    const updated = await userRef.get();
    const user = updated.data();
    const { password, ...userWithoutPassword } = user;

    res.json({
      message: 'Profile photo updated successfully',
      user: { ...userWithoutPassword, id: req.userId },
    });
  } catch (e) {
    console.error('Update profile photo error:', e);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ===== RESET PASSWORD =====
router.post('/reset-password', ensureFirebase, async (req, res) => {

// ===== ADMIN: LIST USERS =====
router.get('/users', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const snap = await firestore.collection('users').get();
    const users = snap.docs.map((d) => {
      const data = d.data();
      const { password, ...rest } = data || {};
      return { id: d.id, ...rest };
    });
    res.json({ users });
  } catch (e) {
    console.error('Admin list users error', e);
    res.status(500).json({ error: 'Failed to list users' });
  }
});

// Lightweight batch user fetch for multiple uids.
// Body: { ids: ['uid1','uid2', ...] }
// Authenticated users may call this to resolve a small set of users.
router.post('/users/batch', ensureFirebase, verifyToken, async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map((s) => String(s).trim()).filter(Boolean) : [];
    if (ids.length === 0) return res.json({ users: [] });
    // Limit to 200 ids to avoid abuse
    if (ids.length > 200) return res.status(400).json({ error: 'Too many ids' });

    const users = [];
    // Fetch docs in parallel
    await Promise.all(
      ids.map(async (id) => {
        try {
          const doc = await firestore.collection('users').doc(id).get();
          if (!doc.exists) return users.push({ id, missing: true });
          const data = doc.data() || {};
          const { password, ...rest } = data;
          users.push({ id: doc.id, ...rest });
        } catch (e) {
          users.push({ id, missing: true });
        }
      })
    );

    res.json({ users });
  } catch (e) {
    console.error('Batch users fetch failed', e);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// ===== ADMIN: Promote user by email to be allowed to create one CIO =====
// Body: { email: string }
router.post('/users/promoteByEmail', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const snap = await firestore.collection('users').where('email', '==', email).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'No user found with that email' });

    const doc = snap.docs[0];
    const userId = doc.id;
    // Set a one-time flag allowing creation of one CIO
    await firestore.collection('users').doc(userId).update({ canCreateCio: true });
    res.json({ message: 'User promoted to create one CIO', userId });
  } catch (e) {
    console.error('Promote by email error', e);
    res.status(500).json({ error: 'Failed to promote user' });
  }
});

// ===== ADMIN: Change a user's role (promote/demote) =====
// PATCH /users/:id/role Body: { role: 'admin'|'cio_exec'|'member' }
router.patch('/users/:id/role', ensureFirebase, verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const role = String(req.body?.role || '').trim().toLowerCase();
    const allowed = ['member', 'cio_exec', 'admin'];
    if (!allowed.includes(role)) return res.status(400).json({ error: 'Invalid role' });
    const ref = firestore.collection('users').doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    await ref.update({ role });
    const updated = (await ref.get()).data();
    const { password, ...rest } = updated || {};
    res.json({ message: 'Role updated', user: { id, ...rest } });
  } catch (e) {
    console.error('Change role error', e);
    res.status(500).json({ error: 'Failed to change role' });
  }
});
  try {
    const { email, newPassword } = req.body;
    
    if (!email || !newPassword) {
      return res.status(400).json({ error: 'Email and new password are required' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    
    // Find user by email
    const userSnap = await firestore
      .collection('users')
      .where('email', '==', normalizedEmail)
      .limit(1)
      .get();

    if (userSnap.empty) {
      return res.status(404).json({ error: 'No account found with this email' });
    }

    const doc = userSnap.docs[0];
    const hashedPassword = await hashPassword(newPassword);

    // Update password
    await firestore.collection('users').doc(doc.id).update({
      password: hashedPassword,
    });

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = { router, verifyToken, requireAdmin };
