// Standard response handler utilities

/**
 * Send success response
 * @param {Object} res - Express response object
 * @param {String} message - Success message
 * @param {Object} data - Response data
 * @param {Number} statusCode - HTTP status code (default: 200)
 * @param {Object} meta - Additional metadata (pagination, etc.)
 */
const sendSuccessResponse = (res, message, data = null, statusCode = 200, meta = null) => {
  const response = {
    status: 'success',
    message,
    statusCode,
    data,
    timestamp: new Date().toISOString()
  };

  if (meta) {
    response.meta = meta;
  }

  return res.status(statusCode).json(response);
};

/**
 * Send error response
 * @param {Object} res - Express response object
 * @param {String} message - Error message
 * @param {Number} statusCode - HTTP status code (default: 500)
 * @param {Array|Object} errors - Detailed error information
 */
const sendErrorResponse = (res, message, statusCode = 500, errors = null) => {
  const response = {
    status: 'error',
    message,
    statusCode,
    timestamp: new Date().toISOString()
  };

  if (errors) {
    response.errors = errors;
  }

  return res.status(statusCode).json(response);
};

/**
 * Send paginated response
 * @param {Object} res - Express response object
 * @param {String} message - Success message
 * @param {Array} data - Response data
 * @param {Object} pagination - Pagination information
 * @param {Number} statusCode - HTTP status code (default: 200)
 */
const sendPaginatedResponse = (res, message, data, pagination, statusCode = 200) => {
  const response = {
    status: 'success',
    message,
    statusCode,
    data,
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      pages: Math.ceil(pagination.total / pagination.limit),
      hasNextPage: pagination.page < Math.ceil(pagination.total / pagination.limit),
      hasPreviousPage: pagination.page > 1
    },
    timestamp: new Date().toISOString()
  };

  return res.status(statusCode).json(response);
};

/**
 * Create pagination metadata
 * @param {Number} page - Current page number
 * @param {Number} limit - Items per page
 * @param {Number} total - Total number of items
 * @returns {Object} Pagination metadata
 */
const createPaginationMeta = (page, limit, total) => {
  const totalPages = Math.ceil(total / limit);

  return {
    page: parseInt(page),
    limit: parseInt(limit),
    total: parseInt(total),
    pages: totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
    nextPage: page < totalPages ? page + 1 : null,
    previousPage: page > 1 ? page - 1 : null
  };
};

/**
 * Handle async route errors
 * @param {Function} fn - Async function
 * @returns {Function} Express middleware function
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Create search query for MongoDB
 * @param {String} searchTerm - Search term
 * @param {Array} fields - Fields to search in
 * @returns {Object} MongoDB query object
 */
const createSearchQuery = (searchTerm, fields) => {
  if (!searchTerm || !fields.length) {
    return {};
  }

  const searchRegex = { $regex: searchTerm, $options: 'i' };
  return {
    $or: fields.map(field => ({ [field]: searchRegex }))
  };
};

/**
 * Create sort query for MongoDB
 * @param {String} sortString - Sort string (e.g., '-createdAt,name')
 * @returns {Object} MongoDB sort object
 */
const createSortQuery = (sortString) => {
  if (!sortString) {
    return { createdAt: -1 }; // Default sort
  }

  const sortFields = sortString.split(',');
  const sortObj = {};

  sortFields.forEach(field => {
    if (field.startsWith('-')) {
      sortObj[field.substring(1)] = -1;
    } else {
      sortObj[field] = 1;
    }
  });

  return sortObj;
};

/**
 * Generate JWT token
 * @param {String} userId - User ID
 * @returns {String} JWT token
 */
const generateToken = (userId) => {
  const jwt = require('jsonwebtoken');

  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

/**
 * Format validation errors
 * @param {Object} error - Mongoose validation error
 * @returns {Array} Formatted error array
 */
const formatValidationErrors = (error) => {
  if (error.name !== 'ValidationError') {
    return [{ message: error.message }];
  }

  return Object.values(error.errors).map(err => ({
    field: err.path,
    message: err.message,
    value: err.value
  }));
};

/**
 * Check if user has access to specific module
 * @param {Object} user - User object with populated role
 * @param {String} module - Module name to check
 * @returns {Boolean} Access status
 */
const hasModuleAccess = (user, module) => {
  if (!user || !user.role || !user.role.accessModules) {
    return false;
  }

  return user.role.accessModules.includes(module);
};

/**
 * Sanitize user data for response (remove sensitive information)
 * @param {Object} user - User object
 * @returns {Object} Sanitized user object
 */
const sanitizeUserData = (user) => {
  const sanitized = user.toObject ? user.toObject() : { ...user };
  delete sanitized.password;
  return sanitized;
};

/**
 * Create filter query from request query parameters
 * @param {Object} query - Request query parameters
 * @param {Array} allowedFilters - Allowed filter fields
 * @returns {Object} MongoDB filter object
 */
const createFilterQuery = (query, allowedFilters = []) => {
  const filter = {};

  allowedFilters.forEach(field => {
    if (query[field] !== undefined) {
      if (field === 'active' || field === 'isActive') {
        filter[field] = query[field] === 'true';
      } else if (field === 'role' && query[field]) {
        filter[field] = query[field];
      } else if (query[field]) {
        filter[field] = query[field];
      }
    }
  });

  return filter;
};

module.exports = {
  sendSuccessResponse,
  sendErrorResponse,
  sendPaginatedResponse,
  createPaginationMeta,
  asyncHandler,
  createSearchQuery,
  createSortQuery,
  generateToken,
  formatValidationErrors,
  hasModuleAccess,
  sanitizeUserData,
  createFilterQuery
};
