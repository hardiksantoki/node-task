const User = require('../models/User');
const Role = require('../models/Role');
const {
  sendSuccessResponse,
  sendErrorResponse,
  asyncHandler,
  generateToken,
  sanitizeUserData
} = require('../utils/responseHandler');

/**
 * Register a new user
 * @route POST /api/auth/register
 * @access Public
 */
const register = asyncHandler(async (req, res) => {
  const {
    firstName,
    lastName,
    email,
    username,
    password,
    phone,
    dateOfBirth,
    address,
    role
  } = req.body;

  try {
    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        { email },
        { username }
      ]
    });

    if (existingUser) {
      if (existingUser.email === email) {
        return sendErrorResponse(res, 'User with this email already exists', 409);
      }
      if (existingUser.username === username) {
        return sendErrorResponse(res, 'User with this username already exists', 409);
      }
    }

    // Check if role exists and is active
    const userRole = await Role.findById(role);
    if (!userRole) {
      return sendErrorResponse(res, 'Invalid role specified', 400);
    }

    if (!userRole.active) {
      return sendErrorResponse(res, 'Cannot assign inactive role', 400);
    }

    // Create user
    const user = await User.create({
      firstName,
      lastName,
      email,
      username,
      password,
      phone,
      dateOfBirth,
      address,
      role
    });

    // Populate role information
    await user.populate('role', 'roleName accessModules');

    // Generate JWT token
    const token = generateToken(user._id);

    // Update last login
    await user.updateLastLogin();

    // Sanitize user data
    const userData = sanitizeUserData(user);

    sendSuccessResponse(res, 'User registered successfully', {
      user: userData,
      token
    }, 201);

  } catch (error) {
    console.error('Registration error:', error);

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return sendErrorResponse(res, 'Validation failed', 400, errors);
    }

    if (error.code === 11000) {
      const field = Object.keys(error.keyValue)[0];
      return sendErrorResponse(res, `${field} already exists`, 409);
    }

    sendErrorResponse(res, 'Registration failed', 500);
  }
});

/**
 * Login user
 * @route POST /api/auth/login
 * @access Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, username, password } = req.body;

  try {
    // Build query to find user by email or username
    const query = {};
    if (email) {
      query.email = email;
    } else if (username) {
      query.username = username;
    } else {
      return sendErrorResponse(res, 'Email or username is required', 400);
    }

    // Find user and include password field
    const user = await User.findOne(query)
      .select('+password')
      .populate('role', 'roleName accessModules active');

    if (!user) {
      return sendErrorResponse(res, 'Invalid credentials', 401);
    }

    // Check if user is active
    if (!user.isActive) {
      return sendErrorResponse(res, 'Account is deactivated', 401);
    }

    // Check if role is active
    if (!user.role.active) {
      return sendErrorResponse(res, 'User role is deactivated', 401);
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return sendErrorResponse(res, 'Invalid credentials', 401);
    }

    // Generate JWT token
    const token = generateToken(user._id);

    // Update last login
    await user.updateLastLogin();

    // Sanitize user data
    const userData = sanitizeUserData(user);

    sendSuccessResponse(res, 'Login successful', {
      user: userData,
      token
    });

  } catch (error) {
    console.error('Login error:', error);
    sendErrorResponse(res, 'Login failed', 500);
  }
});

/**
 * Get current user profile
 * @route GET /api/auth/profile
 * @access Private
 */
const getProfile = asyncHandler(async (req, res) => {
  try {
    // User is already attached to req by auth middleware
    const user = await User.findById(req.user._id)
      .populate('role', 'roleName accessModules active')
      .select('-password');

    if (!user) {
      return sendErrorResponse(res, 'User not found', 404);
    }

    const userData = sanitizeUserData(user);

    sendSuccessResponse(res, 'Profile retrieved successfully', userData);

  } catch (error) {
    console.error('Get profile error:', error);
    sendErrorResponse(res, 'Failed to retrieve profile', 500);
  }
});

/**
 * Update current user profile
 * @route PUT /api/auth/profile
 * @access Private
 */
const updateProfile = asyncHandler(async (req, res) => {
  try {
    const allowedUpdates = ['firstName', 'lastName', 'phone', 'dateOfBirth', 'address'];
    const updates = {};

    // Filter allowed updates
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    if (Object.keys(updates).length === 0) {
      return sendErrorResponse(res, 'No valid updates provided', 400);
    }

    // Update user
    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { 
        new: true, 
        runValidators: true 
      }
    ).populate('role', 'roleName accessModules');

    if (!user) {
      return sendErrorResponse(res, 'User not found', 404);
    }

    const userData = sanitizeUserData(user);

    sendSuccessResponse(res, 'Profile updated successfully', userData);

  } catch (error) {
    console.error('Update profile error:', error);

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return sendErrorResponse(res, 'Validation failed', 400, errors);
    }

    sendErrorResponse(res, 'Failed to update profile', 500);
  }
});

/**
 * Check if user has access to specific module
 * @route POST /api/auth/check-access
 * @access Private
 */
const checkModuleAccess = asyncHandler(async (req, res) => {
  const { module } = req.body;

  if (!module) {
    return sendErrorResponse(res, 'Module name is required', 400);
  }

  try {
    const user = req.user;
    const hasAccess = user.role.accessModules.includes(module);

    sendSuccessResponse(res, 'Access check completed', {
      userId: user._id,
      username: user.username,
      role: user.role.roleName,
      module,
      hasAccess,
      userAccessModules: user.role.accessModules
    });

  } catch (error) {
    console.error('Check access error:', error);
    sendErrorResponse(res, 'Access check failed', 500);
  }
});

/**
 * Change password
 * @route PUT /api/auth/change-password
 * @access Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return sendErrorResponse(res, 'Current password and new password are required', 400);
  }

  if (newPassword.length < 6) {
    return sendErrorResponse(res, 'New password must be at least 6 characters long', 400);
  }

  try {
    // Get user with password
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return sendErrorResponse(res, 'User not found', 404);
    }

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return sendErrorResponse(res, 'Current password is incorrect', 400);
    }

    // Update password
    user.password = newPassword;
    await user.save();

    sendSuccessResponse(res, 'Password changed successfully');

  } catch (error) {
    console.error('Change password error:', error);
    sendErrorResponse(res, 'Failed to change password', 500);
  }
});

/**
 * Refresh token
 * @route POST /api/auth/refresh-token
 * @access Private
 */
const refreshToken = asyncHandler(async (req, res) => {
  try {
    // Generate new token
    const token = generateToken(req.user._id);

    sendSuccessResponse(res, 'Token refreshed successfully', { token });

  } catch (error) {
    console.error('Refresh token error:', error);
    sendErrorResponse(res, 'Failed to refresh token', 500);
  }
});

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  checkModuleAccess,
  changePassword,
  refreshToken
};
