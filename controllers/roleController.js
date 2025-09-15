const Role = require('../models/Role');
const User = require('../models/User');
const {
  sendSuccessResponse,
  sendErrorResponse,
  sendPaginatedResponse,
  asyncHandler,
  createSearchQuery,
  createSortQuery,
  createFilterQuery,
  createPaginationMeta
} = require('../utils/responseHandler');

/**
 * Create a new role
 * @route POST /api/roles
 * @access Private (Admin only)
 */
const createRole = asyncHandler(async (req, res) => {
  const { roleName, accessModules, active } = req.body;

  try {
    // Check if role already exists
    const existingRole = await Role.findOne({ 
      roleName: { $regex: `^${roleName}$`, $options: 'i' } 
    });

    if (existingRole) {
      return sendErrorResponse(res, 'Role with this name already exists', 409);
    }

    // Create role
    const role = await Role.create({
      roleName: roleName.trim(),
      accessModules: [...new Set(accessModules)], // Remove duplicates
      active: active !== undefined ? active : true
    });

    sendSuccessResponse(res, 'Role created successfully', role, 201);

  } catch (error) {
    console.error('Create role error:', error);

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return sendErrorResponse(res, 'Validation failed', 400, errors);
    }

    if (error.code === 11000) {
      return sendErrorResponse(res, 'Role name already exists', 409);
    }

    sendErrorResponse(res, 'Failed to create role', 500);
  }
});

/**
 * Get all roles with pagination and search
 * @route GET /api/roles
 * @access Private
 */
const getRoles = asyncHandler(async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      active,
      sort = '-createdAt'
    } = req.query;

    // Build filter query
    let filter = {};

    // Add search functionality
    if (search) {
      filter = {
        ...filter,
        ...createSearchQuery(search, ['roleName'])
      };
    }

    // Filter by active status
    if (active !== undefined) {
      filter.active = active === 'true';
    }

    // Create sort query
    const sortQuery = createSortQuery(sort);

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get roles with pagination
    const [roles, total] = await Promise.all([
      Role.find(filter)
        .sort(sortQuery)
        .skip(skip)
        .limit(parseInt(limit)),
      Role.countDocuments(filter)
    ]);

    // Create pagination metadata
    const pagination = createPaginationMeta(parseInt(page), parseInt(limit), total);

    sendPaginatedResponse(res, 'Roles retrieved successfully', roles, pagination);

  } catch (error) {
    console.error('Get roles error:', error);
    sendErrorResponse(res, 'Failed to retrieve roles', 500);
  }
});

/**
 * Get role by ID
 * @route GET /api/roles/:id
 * @access Private
 */
const getRoleById = asyncHandler(async (req, res) => {
  try {
    const role = await Role.findById(req.params.id);

    if (!role) {
      return sendErrorResponse(res, 'Role not found', 404);
    }

    // Get users count for this role
    const usersCount = await User.countDocuments({ role: role._id });

    const roleData = {
      ...role.toJSON(),
      usersCount
    };

    sendSuccessResponse(res, 'Role retrieved successfully', roleData);

  } catch (error) {
    console.error('Get role by ID error:', error);
    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid role ID', 400);
    }
    sendErrorResponse(res, 'Failed to retrieve role', 500);
  }
});

/**
 * Update role
 * @route PUT /api/roles/:id
 * @access Private (Admin only)
 */
const updateRole = asyncHandler(async (req, res) => {
  try {
    const { roleName, accessModules, active } = req.body;

    // Check if role exists
    const existingRole = await Role.findById(req.params.id);
    if (!existingRole) {
      return sendErrorResponse(res, 'Role not found', 404);
    }

    // Check if another role with the same name exists (excluding current role)
    if (roleName && roleName.toLowerCase() !== existingRole.roleName.toLowerCase()) {
      const duplicateRole = await Role.findOne({ 
        roleName: { $regex: `^${roleName}$`, $options: 'i' },
        _id: { $ne: req.params.id }
      });

      if (duplicateRole) {
        return sendErrorResponse(res, 'Role with this name already exists', 409);
      }
    }

    // Build update object
    const updates = {};
    if (roleName) updates.roleName = roleName.trim();
    if (accessModules) updates.accessModules = [...new Set(accessModules)];
    if (active !== undefined) updates.active = active;

    // Update role
    const role = await Role.findByIdAndUpdate(
      req.params.id,
      updates,
      { 
        new: true, 
        runValidators: true 
      }
    );

    sendSuccessResponse(res, 'Role updated successfully', role);

  } catch (error) {
    console.error('Update role error:', error);

    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid role ID', 400);
    }

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return sendErrorResponse(res, 'Validation failed', 400, errors);
    }

    sendErrorResponse(res, 'Failed to update role', 500);
  }
});

/**
 * Delete role
 * @route DELETE /api/roles/:id
 * @access Private (Admin only)
 */
const deleteRole = asyncHandler(async (req, res) => {
  try {
    const role = await Role.findById(req.params.id);

    if (!role) {
      return sendErrorResponse(res, 'Role not found', 404);
    }

    // Check if any users are assigned to this role
    const usersWithRole = await User.countDocuments({ role: req.params.id });

    if (usersWithRole > 0) {
      return sendErrorResponse(res, `Cannot delete role. ${usersWithRole} user(s) are assigned to this role`, 400);
    }

    // Delete role
    await Role.findByIdAndDelete(req.params.id);

    sendSuccessResponse(res, 'Role deleted successfully');

  } catch (error) {
    console.error('Delete role error:', error);

    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid role ID', 400);
    }

    sendErrorResponse(res, 'Failed to delete role', 500);
  }
});

/**
 * Update access modules for a role (add or remove)
 * @route PATCH /api/roles/:id/access-modules
 * @access Private (Admin only)
 */
const updateAccessModules = asyncHandler(async (req, res) => {
  const { action, module } = req.body;

  try {
    const role = await Role.findById(req.params.id);

    if (!role) {
      return sendErrorResponse(res, 'Role not found', 404);
    }

    let updatedRole;

    if (action === 'add') {
      // Add module if not already present
      if (!role.accessModules.includes(module)) {
        updatedRole = await role.addAccessModule(module);
      } else {
        return sendErrorResponse(res, 'Module already exists in access list', 400);
      }
    } else if (action === 'remove') {
      // Remove module if present
      if (role.accessModules.includes(module)) {
        updatedRole = await role.removeAccessModule(module);
      } else {
        return sendErrorResponse(res, 'Module not found in access list', 400);
      }
    } else {
      return sendErrorResponse(res, 'Invalid action. Use "add" or "remove"', 400);
    }

    sendSuccessResponse(res, `Module ${action === 'add' ? 'added to' : 'removed from'} access list successfully`, updatedRole);

  } catch (error) {
    console.error('Update access modules error:', error);

    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid role ID', 400);
    }

    sendErrorResponse(res, 'Failed to update access modules', 500);
  }
});

/**
 * Get all active roles (simplified list)
 * @route GET /api/roles/active
 * @access Private
 */
const getActiveRoles = asyncHandler(async (req, res) => {
  try {
    const roles = await Role.findActive().select('roleName accessModules');

    sendSuccessResponse(res, 'Active roles retrieved successfully', roles);

  } catch (error) {
    console.error('Get active roles error:', error);
    sendErrorResponse(res, 'Failed to retrieve active roles', 500);
  }
});

/**
 * Get role statistics
 * @route GET /api/roles/stats
 * @access Private (Admin only)
 */
const getRoleStats = asyncHandler(async (req, res) => {
  try {
    const [
      totalRoles,
      activeRoles,
      inactiveRoles,
      roleUsageStats
    ] = await Promise.all([
      Role.countDocuments(),
      Role.countDocuments({ active: true }),
      Role.countDocuments({ active: false }),
      Role.aggregate([
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: 'role',
            as: 'users'
          }
        },
        {
          $project: {
            roleName: 1,
            active: 1,
            accessModules: 1,
            usersCount: { $size: '$users' },
            createdAt: 1
          }
        },
        {
          $sort: { usersCount: -1 }
        }
      ])
    ]);

    const stats = {
      totalRoles,
      activeRoles,
      inactiveRoles,
      roleUsage: roleUsageStats
    };

    sendSuccessResponse(res, 'Role statistics retrieved successfully', stats);

  } catch (error) {
    console.error('Get role stats error:', error);
    sendErrorResponse(res, 'Failed to retrieve role statistics', 500);
  }
});

/**
 * Search roles by name
 * @route GET /api/roles/search
 * @access Private
 */
const searchRoles = asyncHandler(async (req, res) => {
  const { q: searchTerm, limit = 10 } = req.query;

  if (!searchTerm) {
    return sendErrorResponse(res, 'Search term is required', 400);
  }

  try {
    const roles = await Role.searchByName(searchTerm)
      .limit(parseInt(limit))
      .select('roleName accessModules active');

    sendSuccessResponse(res, 'Search results retrieved successfully', roles);

  } catch (error) {
    console.error('Search roles error:', error);
    sendErrorResponse(res, 'Failed to search roles', 500);
  }
});

module.exports = {
  createRole,
  getRoles,
  getRoleById,
  updateRole,
  deleteRole,
  updateAccessModules,
  getActiveRoles,
  getRoleStats,
  searchRoles
};
