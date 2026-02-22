const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// SQLite database
const dbPath = path.join(__dirname, '.data', 'database.db');
const db = new Database(dbPath);

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  
  CREATE TABLE IF NOT EXISTS episodes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    audio_url TEXT NOT NULL,
    audio_path TEXT,
    duration INTEGER,
    status TEXT DEFAULT 'pending',
    transcription TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  
  CREATE TABLE IF NOT EXISTS content_outputs (
    id TEXT PRIMARY KEY,
    episode_id TEXT NOT NULL,
    content_type TEXT NOT NULL,
    content TEXT,
    metadata TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  
  CREATE INDEX IF NOT EXISTS idx_episodes_user ON episodes(user_id);
  CREATE INDEX IF NOT EXISTS idx_content_episode ON content_outputs(episode_id);
`);

console.log('✅ Database initialized');

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'podblog-api-glitch',
    timestamp: new Date().toISOString()
  });
});

// Create user
app.post('/api/users', (req, res) => {
  try {
    const { email } = req.body;
    const id = uuidv4();
    const stmt = db.prepare('INSERT INTO users (id, email) VALUES (?, ?)');
    stmt.run(id, email);
    res.json({ id, email, created_at: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user by email
app.get('/api/users/:email', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    const user = stmt.get(req.params.email);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create episode
app.post('/api/episodes', (req, res) => {
  try {
    const { user_id, audio_url, audio_path, duration } = req.body;
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO episodes (id, user_id, audio_url, audio_path, duration, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `);
    stmt.run(id, user_id, audio_url, audio_path, duration);
    res.json({ id, user_id, status: 'pending', created_at: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get episodes by user
app.get('/api/episodes/user/:userId', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM episodes WHERE user_id = ? ORDER BY created_at DESC');
    const episodes = stmt.all(req.params.userId);
    res.json(episodes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update episode status
app.patch('/api/episodes/:id/status', (req, res) => {
  try {
    const { status } = req.body;
    const stmt = db.prepare('UPDATE episodes SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
    stmt.run(status, req.params.id);
    res.json({ id: req.params.id, status });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create content output
app.post('/api/content', (req, res) => {
  try {
    const { episode_id, content_type, content, metadata } = req.body;
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO content_outputs (id, episode_id, content_type, content, metadata)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(id, episode_id, content_type, content, JSON.stringify(metadata || {}));
    res.json({ id, episode_id, content_type, created_at: new Date().toISOString() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get content by episode
app.get('/api/content/episode/:episodeId', (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM content_outputs WHERE episode_id = ?');
    const contents = stmt.all(req.params.episodeId);
    res.json(contents);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Demo data
app.get('/api/demo/setup', (req, res) => {
  try {
    // Create demo user
    const userId = 'demo-user-' + Date.now();
    db.prepare('INSERT OR IGNORE INTO users (id, email) VALUES (?, ?)').run(userId, 'demo@podblog.ai');
    
    // Create demo episode
    const episodeId = 'demo-episode-' + Date.now();
    db.prepare(`
      INSERT INTO episodes (id, user_id, audio_url, status)
      VALUES (?, ?, ?, 'completed')
    `).run(episodeId, userId, 'https://example.com/demo.mp3');
    
    // Create demo contents
    const contents = [
      { type: 'blog_post', text: '# Come Avviare un Podcast nel 2025...' },
      { type: 'linkedin', text: '🎙️ Nuovo episodio sul futuro del podcasting...' },
      { type: 'twitter', text: '🧵 5 consigli per iniziare un podcast...' },
      { type: 'newsletter', text: 'Ciao! Questa settimana parliamo di podcasting...' }
    ];
    
    contents.forEach((c, i) => {
      db.prepare(`
        INSERT INTO content_outputs (id, episode_id, content_type, content)
        VALUES (?, ?, ?, ?)
      `).run('content-' + i, episodeId, c.type, c.text);
    });
    
    res.json({ message: 'Demo data created', userId, episodeId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('🚀 PodBlog API running on port', PORT);
});
