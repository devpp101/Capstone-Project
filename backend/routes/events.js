const express = require('express');
const { createEvent, getEvents, getEventById, rsvpEvent, unrsvpEvent, getUserRsvpEvents, getPublicEvents, getUserEvents} = require('../controllers/eventsController');
const { verifyToken } = require('./auth');
const router = express.Router();

//Event Routes
// Creating an event requires authentication and owner permissions (enforced in controller)
router.post('/', verifyToken, createEvent);
router.get('/', getEvents);

// RSVP routes - must come before /:id to avoid route conflicts
router.get('/rsvp/mine', verifyToken, getUserRsvpEvents);
router.post('/:id/rsvp', verifyToken, rsvpEvent);
router.delete('/:id/rsvp', verifyToken, unrsvpEvent);
router.get('/public', getPublicEvents);
router.get('/user/:userId', getUserEvents);
router.get('/:id', getEventById);
// router.get('/events/UserID', getEventsForUser);

module.exports = router;