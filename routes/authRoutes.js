const express = require('express');
const {
  register,
  login,
  getProfile,
  updateProfile,
  checkModuleAccess,
  changePassword,
  refreshToken
} = require('../controllers/authController');

const {
  validateUserRegistration,
  validateUserLogin
} = require('../middleware/validation');

const { protect } = require('../middleware/auth');

const router = express.Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', validateUserRegistration, register);

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', validateUserLogin, login);

/**
 * @route   GET /api/auth/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/profile', protect, getProfile);

/**
 * @route   PUT /api/auth/profile
 * @desc    Update current user profile
 * @access  Private
 */
router.put('/profile', protect, updateProfile);

/**
 * @route   POST /api/auth/check-access
 * @desc    Check if current user has access to specific module
 * @access  Private
 */
router.post('/check-access', protect, checkModuleAccess);

/**
 * @route   PUT /api/auth/change-password
 * @desc    Change current user password
 * @access  Private
 */
router.put('/change-password', protect, changePassword);

/**
 * @route   POST /api/auth/refresh-token
 * @desc    Refresh JWT token
 * @access  Private
 */
router.post('/refresh-token', protect, refreshToken);

module.exports = router;
