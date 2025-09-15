const Joi = require('joi');
const { sendErrorResponse } = require('../utils/responseHandler');

// User validation schemas
const userValidationSchemas = {
  register: Joi.object({
    firstName: Joi.string().min(2).max(50).trim().required(),
    lastName: Joi.string().min(2).max(50).trim().required(),
    email: Joi.string().email().lowercase().trim().required(),
    username: Joi.string().alphanum().min(3).max(30).trim().required(),
    password: Joi.string().min(6).max(128).required(),
    phone: Joi.string().pattern(/^[+]?[\d\s\-()]{10,15}$/).optional(),
    dateOfBirth: Joi.date().max('now').optional(),
    address: Joi.object({
      street: Joi.string().trim().optional(),
      city: Joi.string().trim().optional(),
      state: Joi.string().trim().optional(),
      zipCode: Joi.string().trim().optional(),
      country: Joi.string().trim().optional()
    }).optional(),
    role: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required()
  }),

  login: Joi.object({
    email: Joi.string().email().lowercase().trim().optional(),
    username: Joi.string().alphanum().min(3).max(30).trim().optional(),
    password: Joi.string().min(6).required()
  }).or('email', 'username'),

  update: Joi.object({
    firstName: Joi.string().min(2).max(50).trim().optional(),
    lastName: Joi.string().min(2).max(50).trim().optional(),
    phone: Joi.string().pattern(/^[+]?[\d\s\-()]{10,15}$/).optional(),
    dateOfBirth: Joi.date().max('now').optional(),
    address: Joi.object({
      street: Joi.string().trim().optional(),
      city: Joi.string().trim().optional(),
      state: Joi.string().trim().optional(),
      zipCode: Joi.string().trim().optional(),
      country: Joi.string().trim().optional()
    }).optional(),
    role: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).optional(),
    isActive: Joi.boolean().optional()
  }),

  bulkUpdateSame: Joi.object({
    userIds: Joi.array().items(Joi.string().pattern(/^[0-9a-fA-F]{24}$/)).min(1).required(),
    updateData: Joi.object({
      firstName: Joi.string().min(2).max(50).trim().optional(),
      lastName: Joi.string().min(2).max(50).trim().optional(),
      phone: Joi.string().pattern(/^[+]?[\d\s\-()]{10,15}$/).optional(),
      isActive: Joi.boolean().optional(),
      role: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).optional()
    }).min(1).required()
  }),

  bulkUpdateDifferent: Joi.object({
    updates: Joi.array().items(
      Joi.object({
        userId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required(),
        updateData: Joi.object({
          firstName: Joi.string().min(2).max(50).trim().optional(),
          lastName: Joi.string().min(2).max(50).trim().optional(),
          email: Joi.string().email().lowercase().trim().optional(),
          phone: Joi.string().pattern(/^[+]?[\d\s\-()]{10,15}$/).optional(),
          isActive: Joi.boolean().optional(),
          role: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).optional()
        }).min(1).required()
      })
    ).min(1).required()
  })
};

// Role validation schemas
const roleValidationSchemas = {
  create: Joi.object({
    roleName: Joi.string().min(2).max(50).trim().required(),
    accessModules: Joi.array().items(Joi.string().trim().min(1)).min(1).required(),
    active: Joi.boolean().optional()
  }),

  update: Joi.object({
    roleName: Joi.string().min(2).max(50).trim().optional(),
    accessModules: Joi.array().items(Joi.string().trim().min(1)).min(1).optional(),
    active: Joi.boolean().optional()
  }),

  updateAccessModules: Joi.object({
    action: Joi.string().valid('add', 'remove').required(),
    module: Joi.string().trim().min(1).required()
  })
};

// Generic validation middleware factory
const validate = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false, // Show all validation errors
      stripUnknown: true // Remove unknown fields
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context.value
      }));

      return sendErrorResponse(res, 'Validation failed', 400, errors);
    }

    // Replace req.body with validated and sanitized data
    req.body = value;
    next();
  };
};

// Specific validation middleware functions
const validateUserRegistration = validate(userValidationSchemas.register);
const validateUserLogin = validate(userValidationSchemas.login);
const validateUserUpdate = validate(userValidationSchemas.update);
const validateBulkUpdateSame = validate(userValidationSchemas.bulkUpdateSame);
const validateBulkUpdateDifferent = validate(userValidationSchemas.bulkUpdateDifferent);

const validateRoleCreation = validate(roleValidationSchemas.create);
const validateRoleUpdate = validate(roleValidationSchemas.update);
const validateAccessModuleUpdate = validate(roleValidationSchemas.updateAccessModules);

// Middleware to validate MongoDB ObjectId parameters
const validateObjectId = (paramName = 'id') => {
  return (req, res, next) => {
    const id = req.params[paramName];

    if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
      return sendErrorResponse(res, `Invalid ${paramName} format`, 400);
    }

    next();
  };
};

// Middleware to validate query parameters
const validateQueryParams = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errors = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context.value
      }));

      return sendErrorResponse(res, 'Query validation failed', 400, errors);
    }

    req.query = value;
    next();
  };
};

// Common query parameters schema for list endpoints
const listQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  sort: Joi.string().optional(),
  search: Joi.string().trim().optional(),
  active: Joi.boolean().optional(),
  role: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).optional()
});

const validateListQuery = validateQueryParams(listQuerySchema);

// Middleware to sanitize and validate search parameters
const validateSearchParams = (req, res, next) => {
  if (req.query.search) {
    // Sanitize search term to prevent injection attacks
    req.query.search = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Limit search term length
    if (req.query.search.length > 100) {
      return sendErrorResponse(res, 'Search term too long (max 100 characters)', 400);
    }
  }
  next();
};

module.exports = {
  // User validations
  validateUserRegistration,
  validateUserLogin,
  validateUserUpdate,
  validateBulkUpdateSame,
  validateBulkUpdateDifferent,

  // Role validations
  validateRoleCreation,
  validateRoleUpdate,
  validateAccessModuleUpdate,

  // General validations
  validateObjectId,
  validateListQuery,
  validateSearchParams,
  validate
};
