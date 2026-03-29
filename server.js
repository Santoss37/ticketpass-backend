// server.js — Point d'entrée principal TicketPass API
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────
// SÉCURITÉ & MIDDLEWARE GLOBAUX
// ─────────────────────────────────────────
app.use(helmet());

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Le webhook Stripe a besoin du body brut — doit être AVANT express.json()
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '10kb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Rate limiting global
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  message: { error: 'Trop de requêtes, réessayez dans 15 minutes' },
});
app.use('/api/', globalLimiter);

// Rate limiting strict sur l'auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Trop de tentatives de connexion, réessayez dans 15 minutes' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// ─────────────────────────────────────────
// ROUTES
// ─────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/listings', require('./routes/listings'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/messages', require('./routes/messages'));

// ─────────────────────────────────────────
// ROUTE DE SANTÉ (Health check pour Railway)
// ─────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'TicketPass API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Route racine
app.get('/', (req, res) => {
  res.json({
    message: '🎫 TicketPass API — Bienvenue !',
    version: '1.0.0',
    docs: '/api/docs',
    endpoints: {
      auth:     '/api/auth',
      listings: '/api/listings',
      payments: '/api/payments',
      messages: '/api/messages',
    },
  });
});

// ─────────────────────────────────────────
// GESTION DES ERREURS 404
// ─────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route introuvable : ${req.method} ${req.path}` });
});

// ─────────────────────────────────────────
// GESTION DES ERREURS GLOBALES
// ─────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Erreur non gérée :', err);
  res.status(500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Erreur serveur interne'
      : err.message,
  });
});

// ─────────────────────────────────────────
// DÉMARRAGE
// ─────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('🎫  TicketPass API démarrée !');
  console.log(`🌐  http://localhost:${PORT}`);
  console.log(`🛠️   Environnement : ${process.env.NODE_ENV || 'development'}`);
  console.log('');
  console.log('📋  Endpoints disponibles :');
  console.log(`    POST   /api/auth/register`);
  console.log(`    POST   /api/auth/login`);
  console.log(`    GET    /api/auth/me`);
  console.log(`    GET    /api/listings`);
  console.log(`    POST   /api/listings`);
  console.log(`    POST   /api/payments/create-intent`);
  console.log(`    POST   /api/payments/webhook`);
  console.log(`    GET    /api/payments/orders`);
  console.log(`    GET    /api/messages/conversations`);
  console.log('');
});

module.exports = app;
