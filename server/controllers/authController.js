const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { getJwtSecret } = require('../middleware/auth');
const { ROLES, ROLE_VALUES } = require('../config/constants');

const signToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
      dealershipId: user.dealershipId,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

const register = async (req, res, next) => {
  try {
    const { name, email, password, role, dealershipId } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const assignedRole =
      role && ROLE_VALUES.includes(role) ? role : ROLES.ADVISOR;

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash: password,
      role: assignedRole,
      dealershipId: dealershipId || 'DLR-HYD-01',
    });

    const token = signToken(user);

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: String(user._id),
      actorRole: user.role,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: String(user._id),
      afterState: { email: user.email, role: user.role, dealershipId: user.dealershipId },
      reason: 'User self-registration',
      ipAddress: req.ip || '',
    });

    return res.status(201).json({
      success: true,
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(user);

    await AuditLog.create({
      logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
      actorId: String(user._id),
      actorRole: user.role,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: String(user._id),
      afterState: { email: user.email, role: user.role },
      reason: 'User authenticated via JWT login',
      ipAddress: req.ip || '',
    });

    return res.status(200).json({
      success: true,
      token,
      user: user.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
};

const getMe = async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      user: req.user,
    });
  } catch (err) {
    return next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    if (req.user) {
      await AuditLog.create({
        logId: `LOG-${uuidv4().slice(0, 8).toUpperCase()}`,
        actorId: String(req.user._id),
        actorRole: req.user.role,
        action: 'USER_LOGOUT',
        entityType: 'User',
        entityId: String(req.user._id),
        reason: 'User logged out',
        ipAddress: req.ip || '',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  register,
  login,
  getMe,
  logout,
};
