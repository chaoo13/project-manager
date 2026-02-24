const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../models/database');
const { generateVerificationToken, sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');

// =====================================================
// Authentication Middleware
// =====================================================
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

function requireManager(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.session.user.role !== 'admin' && req.session.user.role !== 'manager') {
    return res.status(403).json({ error: 'Manager access required' });
  }
  next();
}

// =====================================================
// Register
// =====================================================
router.post('/register', async (req, res) => {
  try {
    const { email, password, name, role } = req.body;

    if (!email || !password || !name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    // Check if email already exists
    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingUser) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    // Only admin can create users with admin/manager role
    // First user becomes admin automatically
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
    let userRole = 'viewer';
    let emailVerified = 0;

    if (userCount === 0) {
      userRole = 'admin'; // First user is admin
      emailVerified = 1; // First user doesn't need verification
    } else if (role && req.session.user && req.session.user.role === 'admin') {
      userRole = role; // Admin can assign roles
      emailVerified = 1; // Admin-created users don't need verification
    }

    // Generate verification token
    const verificationToken = generateVerificationToken();
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24 hours

    const stmt = db.prepare(`
      INSERT INTO users (email, password_hash, name, role, email_verified, verification_token, verification_expires)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(email, passwordHash, name, userRole, emailVerified, emailVerified ? null : verificationToken, emailVerified ? null : verificationExpires);

    // Send verification email if not auto-verified
    if (!emailVerified) {
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      await sendVerificationEmail(email, name, verificationToken, baseUrl);
    }

    const newUser = db.prepare('SELECT id, email, name, role, email_verified, created_at FROM users WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      ...newUser,
      message: emailVerified ? 'Registration successful' : 'Registration successful. Please check your email to verify your account.'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Verify Email
// =====================================================
router.get('/verify-email', (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({ error: 'Verification token is required' });
    }

    const user = db.prepare(`
      SELECT * FROM users WHERE verification_token = ? AND verification_expires > datetime('now')
    `).get(token);

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired verification token' });
    }

    // Update user as verified
    db.prepare(`
      UPDATE users
      SET email_verified = 1, verification_token = NULL, verification_expires = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(user.id);

    res.json({ message: 'Email verified successfully. You can now log in.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Resend Verification Email
// =====================================================
router.post('/resend-verification', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      // Don't reveal if email exists
      return res.json({ message: 'If the email exists, a verification link has been sent.' });
    }

    if (user.email_verified) {
      return res.status(400).json({ error: 'Email is already verified' });
    }

    // Generate new token
    const verificationToken = generateVerificationToken();
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    db.prepare(`
      UPDATE users SET verification_token = ?, verification_expires = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(verificationToken, verificationExpires, user.id);

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    await sendVerificationEmail(email, user.name, verificationToken, baseUrl);

    res.json({ message: 'Verification email sent. Please check your inbox.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Login
// =====================================================
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is disabled' });
    }

    // Check email verification
    if (!user.email_verified) {
      return res.status(401).json({
        error: 'Please verify your email before logging in',
        needsVerification: true,
        email: user.email
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Set session
    req.session.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    };

    res.json({
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Logout
// =====================================================
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ message: 'Logout successful' });
  });
});

// =====================================================
// Get current user
// =====================================================
router.get('/me', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  res.json(req.session.user);
});

// =====================================================
// Get all users (Admin only)
// =====================================================
router.get('/users', requireAdmin, (req, res) => {
  try {
    const users = db.prepare(`
      SELECT id, email, name, role, is_active, created_at
      FROM users
      ORDER BY created_at DESC
    `).all();
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Update user (Admin only)
// =====================================================
router.put('/users/:id', requireAdmin, (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { name, role, is_active } = req.body;
    db.prepare(`
      UPDATE users SET name = ?, role = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      name || user.name,
      role || user.role,
      is_active !== undefined ? is_active : user.is_active,
      req.params.id
    );

    const updated = db.prepare('SELECT id, email, name, role, is_active, created_at FROM users WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Delete user (Admin only)
// =====================================================
router.delete('/users/:id', requireAdmin, (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent deleting self
    if (user.id === req.session.user.id) {
      return res.status(400).json({ error: 'Cannot delete yourself' });
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// =====================================================
// Project Permissions
// =====================================================
router.get('/permissions', requireAdmin, (req, res) => {
  try {
    const { user_id, project_id } = req.query;
    let query = `
      SELECT pp.*, u.name as user_name, u.email, p.name as project_name
      FROM project_permissions pp
      JOIN users u ON pp.user_id = u.id
      JOIN projects p ON pp.project_id = p.id
      WHERE 1=1
    `;
    const params = [];

    if (user_id) {
      query += ' AND pp.user_id = ?';
      params.push(user_id);
    }
    if (project_id) {
      query += ' AND pp.project_id = ?';
      params.push(project_id);
    }

    query += ' ORDER BY u.name, p.name';
    res.json(db.prepare(query).all(...params));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/permissions', requireAdmin, (req, res) => {
  try {
    const { user_id, project_id, permission_type } = req.body;

    if (!user_id || !project_id || !permission_type) {
      return res.status(400).json({ error: 'user_id, project_id, and permission_type are required' });
    }

    if (!['edit', 'view'].includes(permission_type)) {
      return res.status(400).json({ error: 'permission_type must be "edit" or "view"' });
    }

    const stmt = db.prepare(`
      INSERT OR REPLACE INTO project_permissions (user_id, project_id, permission_type)
      VALUES (?, ?, ?)
    `);
    const result = stmt.run(user_id, project_id, permission_type);

    const permission = db.prepare(`
      SELECT pp.*, u.name as user_name, p.name as project_name
      FROM project_permissions pp
      JOIN users u ON pp.user_id = u.id
      JOIN projects p ON pp.project_id = p.id
      WHERE pp.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json(permission);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/permissions/:id', requireAdmin, (req, res) => {
  try {
    const permission = db.prepare('SELECT * FROM project_permissions WHERE id = ?').get(req.params.id);
    if (!permission) {
      return res.status(404).json({ error: 'Permission not found' });
    }
    db.prepare('DELETE FROM project_permissions WHERE id = ?').run(req.params.id);
    res.json({ message: 'Permission deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Export middleware for use in other routes
module.exports = router;
module.exports.requireAuth = requireAuth;
module.exports.requireAdmin = requireAdmin;
module.exports.requireManager = requireManager;
