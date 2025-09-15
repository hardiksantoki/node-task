const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendErrorResponse } = require('../utils/responseHandler');


// Middleware to protect routes - requires valid JWT token
const protect = async (req, res, next) => {
  try {
    let token;

    // Check for token in headers
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }
    // Check for token in cookies (if implemented)
    else if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    }

    // Check if token exists
    if (!token) {
      return sendErrorResponse(res, 'Access denied. No token provided.', 401);
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from database and exclude password
      const user = await User.findById(decoded.id)
        .populate('role', 'roleName accessModules active')
        .select('-password');

      if (!user) {
        return sendErrorResponse(res, 'Token is valid but user not found', 401);
      }

      // Check if user is active
      if (!user.isActive) {
        return sendErrorResponse(res, 'User account is deactivated', 401);
      }

      // Check if role is active
      if (!user.role.active) {
        return sendErrorResponse(res, 'User role is deactivated', 401);
      }

      // Add user to request object
      req.user = user;
      next();

    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return sendErrorResponse(res, 'Token expired', 401);
      } else if (error.name === 'JsonWebTokenError') {
        return sendErrorResponse(res, 'Invalid token', 401);
      } else {
        return sendErrorResponse(res, 'Token verification failed', 401);
      }
    }

  } catch (error) {
    console.error('Auth middleware error:', error);
    return sendErrorResponse(res, 'Authentication failed', 500);
  }
};

// Middleware to check if user has access to specific module
const checkModuleAccess = (requiredModule) => {
  return (req, res, next) => {
    try {
      // Check if user is authenticated
      if (!req.user) {
        return sendErrorResponse(res, 'Authentication required', 401);
      }

      // Check if user role has access to the required module
      const userAccessModules = req.user.role.accessModules || [];

      if (!userAccessModules.includes(requiredModule)) {
        return sendErrorResponse(res, `Access denied. Required module: ${requiredModule}`, 403);
      }

      next();
    } catch (error) {
      console.error('Module access check error:', error);
      return sendErrorResponse(res, 'Access check failed', 500);
    }
  };
};

// Middleware to check if user has specific role
const restrictToRole = (...roles) => {
  return (req, res, next) => {
    try {
      // Check if user is authenticated
      if (!req.user) {
        return sendErrorResponse(res, 'Authentication required', 401);
      }

      // Check if user role is in allowed roles
      if (!roles.includes(req.user.role.roleName)) {
        return sendErrorResponse(res, `Access denied. Required roles: ${roles.join(', ')}`, 403);
      }

      next();
    } catch (error) {
      console.error('Role restriction error:', error);
      return sendErrorResponse(res, 'Role check failed', 500);
    }
  };
};

// Middleware to check if user can access their own data or is admin
const restrictToOwnDataOrRole = (...allowedRoles) => {
  return (req, res, next) => {
    try {
      // Check if user is authenticated
      if (!req.user) {
        return sendErrorResponse(res, 'Authentication required', 401);
      }

      const userId = req.params.id || req.params.userId;
      const currentUserId = req.user._id.toString();
      const userRole = req.user.role.roleName;

      // Allow if accessing own data or has allowed role
      if (currentUserId === userId || allowedRoles.includes(userRole)) {
        return next();
      }

      return sendErrorResponse(res, 'Access denied. You can only access your own data.', 403);

    } catch (error) {
      console.error('Data access restriction error:', error);
      return sendErrorResponse(res, 'Access check failed', 500);
    }
  };
};

// Optional authentication - doesn't fail if no token provided
const optionalAuth = async (req, res, next) => {
  try {
    let token;

    // Check for token in headers
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.id)
          .populate('role', 'roleName accessModules active')
          .select('-password');

        if (user && user.isActive && user.role.active) {
          req.user = user;
        }
      } catch (error) {
        // Token is invalid, but we continue without user
        console.log('Optional auth failed:', error.message);
      }
    }

    next();
  } catch (error) {
    console.error('Optional auth error:', error);
    next();
  }
};

module.exports = {
  protect,
  checkModuleAccess,
  restrictToRole,
  restrictToOwnDataOrRole,
  optionalAuth
};
