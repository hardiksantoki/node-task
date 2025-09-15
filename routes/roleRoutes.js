const express = require('express');
const {
  createRole,
  getRoles,
  getRoleById,
  updateRole,
  deleteRole,
  updateAccessModules,
  getActiveRoles,
  getRoleStats,
  searchRoles
} = require('../controllers/roleController');

const {
  validateRoleCreation,
  validateRoleUpdate,
  validateAccessModuleUpdate,
  validateObjectId,
  validateListQuery,
  validateSearchParams
} = require('../middleware/validation');

const {
  protect,
  restrictToRole,
  checkModuleAccess
} = require('../middleware/auth');

const router = express.Router();

/**
 * @route   GET /api/roles/search
 * @desc    Search roles by name
 * @access  Private
 */
router.get('/search', protect, validateSearchParams, searchRoles);

/**
 * @route   GET /api/roles/active
 * @desc    Get all active roles
 * @access  Private
 */
router.get('/active', protect, getActiveRoles);

/**
 * @route   GET /api/roles/stats
 * @desc    Get role statistics
 * @access  Private (Admin only)
 */
router.get('/stats', 
  protect, 
  restrictToRole('admin', 'super_admin'),
  getRoleStats
);

/**
 * @route   POST /api/roles
 * @desc    Create a new role
 * @access  Private (Admin only)
 */
router.post('/', 
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('role_management'),
  validateRoleCreation,
  createRole
);

/**
 * @route   GET /api/roles
 * @desc    Get all roles with pagination and search
 * @access  Private
 */
router.get('/', 
  protect,
  checkModuleAccess('role_management'),
  validateListQuery,
  validateSearchParams,
  getRoles
);

/**
 * @route   GET /api/roles/:id
 * @desc    Get role by ID
 * @access  Private
 */
router.get('/:id',
  protect,
  checkModuleAccess('role_management'),
  validateObjectId('id'),
  getRoleById
);

/**
 * @route   PUT /api/roles/:id
 * @desc    Update role
 * @access  Private (Admin only)
 */
router.put('/:id',
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('role_management'),
  validateObjectId('id'),
  validateRoleUpdate,
  updateRole
);

/**
 * @route   DELETE /api/roles/:id
 * @desc    Delete role
 * @access  Private (Admin only)
 */
router.delete('/:id',
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('role_management'),
  validateObjectId('id'),
  deleteRole
);

/**
 * @route   PATCH /api/roles/:id/access-modules
 * @desc    Update access modules for a role (add or remove)
 * @access  Private (Admin only)
 */
router.patch('/:id/access-modules',
  protect,
  restrictToRole('admin', 'super_admin'),
  checkModuleAccess('role_management'),
  validateObjectId('id'),
  validateAccessModuleUpdate,
  updateAccessModules
);

module.exports = router;
