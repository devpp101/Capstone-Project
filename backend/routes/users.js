var express = require('express');
const { firestore } = require('../config/firebase');
var router = express.Router();

/* GET users listing. */
router.get('/', function(req, res, next) {
  res.send('respond with a resource');
});

/* GET user by ID */
router.get('/:id', async function(req, res) {
  try {
    const { id } = req.params;
    console.log('[users] Fetching user with ID:', id);
    const userDoc = await firestore.collection('users').doc(id).get();
    
    if (!userDoc.exists) {
      console.log('[users] User not found:', id);
      return res.status(404).json({ error: 'User not found' });
    }
    
    const userData = userDoc.data();
    console.log('[users] Found user data:', { id, firstName: userData.firstName, lastName: userData.lastName });
    // Return only public fields
    const publicData = {
      uid: id,
      firstName: userData.firstName || '',
      lastName: userData.lastName || '',
      email: userData.email || '',
      role: userData.role || 'member',
      description: userData.description || '',
      interests: userData.interests || [],
      skills: userData.skills || [],
      links: userData.links || {},
      isAdmin: userData.role === 'admin'
    };
    
    console.log('[users] Sending response:', publicData);
    res.json(publicData);
  } catch (err) {
    console.error('Error fetching user:', err);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

module.exports = router;
