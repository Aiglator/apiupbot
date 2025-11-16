/**
 * Application de test pour démontrer la détection automatique
 */

const express = require('express');
const apiupbot = require('./index');

const app = express();
const PORT = 4000;

app.use(express.json());

// ==========================================
// ROUTES DE TEST
// ==========================================

// Route principale
app.get('/', (req, res) => {
  res.json({
    message: 'Bienvenue sur l\'API de test',
    version: '1.0.0',
    endpoints: ['/api/users', '/api/products', '/api/stats']
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString()
  });
});

// CRUD Users
app.get('/api/users', (req, res) => {
  res.json({
    users: [
      { id: 1, name: 'Alice', email: 'alice@example.com' },
      { id: 2, name: 'Bob', email: 'bob@example.com' }
    ],
    total: 2
  });
});

app.get('/api/users/:id', (req, res) => {
  res.json({
    user: {
      id: req.params.id,
      name: 'Alice',
      email: 'alice@example.com'
    }
  });
});

app.post('/api/users', (req, res) => {
  res.status(201).json({
    success: true,
    message: 'Utilisateur créé',
    id: 3
  });
});

app.put('/api/users/:id', (req, res) => {
  res.json({
    success: true,
    message: 'Utilisateur mis à jour'
  });
});

app.delete('/api/users/:id', (req, res) => {
  res.json({
    success: true,
    message: 'Utilisateur supprimé'
  });
});

// Products
app.get('/api/products', (req, res) => {
  res.json({
    products: [
      { id: 1, name: 'Laptop', price: 999 },
      { id: 2, name: 'Mouse', price: 29 }
    ],
    total: 2
  });
});

app.get('/api/products/:id', (req, res) => {
  res.json({
    product: {
      id: req.params.id,
      name: 'Laptop',
      price: 999
    }
  });
});

// Stats
app.get('/api/stats', (req, res) => {
  res.json({
    totalUsers: 50,
    totalProducts: 120,
    totalOrders: 230,
    revenue: 15000
  });
});

// Orders
app.get('/api/orders', (req, res) => {
  res.json({
    orders: [
      { id: 1, userId: 1, total: 999 },
      { id: 2, userId: 2, total: 29 }
    ],
    total: 2
  });
});

// ==========================================
// APIUPBOT MONITORING
// ==========================================

app.use('/monitoring', apiupbot);

// ==========================================
// DEMARRAGE
// ==========================================

app.listen(PORT, () => {
  console.log('\n' + '='.repeat(50));
  console.log('🚀 APPLICATION DE TEST LANCÉE');
  console.log('='.repeat(50));
  console.log(`📡 Serveur: http://localhost:${PORT}`);
  console.log(`📊 Dashboard APIUpBot: http://localhost:${PORT}/monitoring/status`);
  console.log(`📈 Stats API: http://localhost:${PORT}/monitoring/api/stats`);
  console.log(`🏥 Services: http://localhost:${PORT}/monitoring/api/services`);
  console.log('='.repeat(50) + '\n');

  console.log('💡 Endpoints disponibles:');
  console.log('  - GET  / (Page d\'accueil)');
  console.log('  - GET  /health (Santé du serveur)');
  console.log('  - GET  /api/users (Liste des utilisateurs)');
  console.log('  - GET  /api/users/:id (Utilisateur spécifique)');
  console.log('  - POST /api/users (Créer un utilisateur)');
  console.log('  - PUT  /api/users/:id (Modifier un utilisateur)');
  console.log('  - DEL  /api/users/:id (Supprimer un utilisateur)');
  console.log('  - GET  /api/products (Liste des produits)');
  console.log('  - GET  /api/products/:id (Produit spécifique)');
  console.log('  - GET  /api/stats (Statistiques)');
  console.log('  - GET  /api/orders (Commandes)');
  console.log('\n' + '='.repeat(50) + '\n');
});

module.exports = app;
