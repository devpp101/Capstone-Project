// File: backend/index.js
// [CHANGED] Strong CORS config so Authorization headers on PUT are allowed
// [NEW] OPTIONS handling for preflight

const express = require('express');
const cors = require('cors');
const { router: authRouter, verifyToken } = require('./routes/auth');
const ciosRouter = require('./routes/cios');
const uploadsRouter = require('./routes/uploads');
const eventRouter = require('./routes/events');
const questionsRouter = require('./routes/questions');
const usersRouter = require('./routes/users');
const chatRouter = require('./routes/chat');
const groupsRouter = require('./routes/groups');
const requestsRouter = require('./routes/requests');


const app = express();

// ----- CORS -----
app.use(
  cors({
    origin: true, // reflect requesting origin
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 86400,
  })
);
// [NEW] Handle OPTIONS early
app.options('*', cors());

// Body parser
// Increase JSON/urlencoded limits to allow large data-URI profile pictures uploaded from web clients.
// 10mb should be enough for typical profile images encoded as data URLs; adjust if you expect larger uploads.
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Routes
app.use('/api/auth', authRouter);
app.use('/api/cios', ciosRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/events', eventRouter);
app.use('/api/questions', questionsRouter);
app.use('/api/users', usersRouter);
app.use('/api/chat', chatRouter);
app.use('/api/groups', groupsRouter);
app.use('/api/requests', requestsRouter);

// Simple test routes
app.get('/api/hello', (req, res) => {
  res.json({ message: 'Hello from Express!' });
});
app.get('/api/protected', verifyToken, (req, res) => {
  res.json({ message: 'This is a protected route!', userId: req.userId });
});
app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Start
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});

