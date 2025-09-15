const express = require('express');
const {
  createUser,
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  bulkUpdateSameData,
  bulkUpdateDifferentData,
  checkUserModuleAccess,
  getUsersByRole,
  searchUsers,
  getUserStats
} = require('../controllers/userController');

const {
  validateUserRegistration,
  validateUserUpdate,
  validateBulkUpdateSame,
  validateBulkUpdateDifferent,
  validateObjectId,
  validateListQuery,
  validateSearchParams
} = require('../middleware/validation');

const {
  protect,
  restrictToRole,
  restrictToOwnDataOrRole,
  checkModuleAccess
} = require('../middleware/auth');

const router = express.Router();

/**
 * @route   GET /api/users/search
 * @desc    Search users
 * @access  Private
 */
router.get('/search', 
  protect,
  checkModuleAccess('user_management'),
  validateSearchParams,
  searchUsers
);

/**
 * @route   GET /api/users/stats
 * @desc    Get user statistics
 * @access  Private (Admin only)
 */
router.get('/stats',
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('user_management'),
  getUserStats
);

/**
 * @route   GET /api/users/by-role/:roleId
 * @desc    Get users by role
 * @access  Private
 */
router.get('/by-role/:roleId',
  protect,
  checkModuleAccess('user_management'),
  validateObjectId('roleId'),
  getUsersByRole
);

/**
 * @route   PATCH /api/users/bulk-update-same
 * @desc    Update many users with same data
 * @access  Private (Admin only)
 */
router.patch('/bulk-update-same',
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('user_management'),
  validateBulkUpdateSame,
  bulkUpdateSameData
);

/**
 * @route   PATCH /api/users/bulk-update-different
 * @desc    Update many users with different data
 * @access  Private (Admin only)
 */
router.patch('/bulk-update-different',
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('user_management'),
  validateBulkUpdateDifferent,
  bulkUpdateDifferentData
);

/**
 * @route   POST /api/users
 * @desc    Create a new user
 * @access  Private (Admin only)
 */
router.post('/',
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('user_management'),
  validateUserRegistration,
  createUser
);

/**
 * @route   GET /api/users
 * @desc    Get all users with pagination and search
 * @access  Private
 */
router.get('/',
  protect,
  checkModuleAccess('user_management'),
  validateListQuery,
  validateSearchParams,
  getUsers
);

/**
 * @route   GET /api/users/:id
 * @desc    Get user by ID
 * @access  Private (Own data or Admin)
 */
router.get('/:id',
  protect,
  validateObjectId('id'),
  restrictToOwnDataOrRole('admin', 'super_admin'),
  getUserById
);

/**
 * @route   PUT /api/users/:id
 * @desc    Update user
 * @access  Private (Own data or Admin)
 */
router.put('/:id',
  protect,
  validateObjectId('id'),
  restrictToOwnDataOrRole('admin', 'super_admin'),
  validateUserUpdate,
  updateUser
);

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete user
 * @access  Private (Admin only)
 */
router.delete('/:id',
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('user_management'),
  validateObjectId('id'),
  deleteUser
);

/**
 * @route   GET /api/users/:id/check-access/:module
 * @desc    Check if user has access to specific module
 * @access  Private
 */
router.get('/:id/check-access/:module',
  protect,
  checkModuleAccess('user_management'),
  validateObjectId('id'),
  checkUserModuleAccess
);

module.exports = router;
