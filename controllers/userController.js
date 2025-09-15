const User = require('../models/User');
const Role = require('../models/Role');
const {
  sendSuccessResponse,
  sendErrorResponse,
  sendPaginatedResponse,
  asyncHandler,
  createSearchQuery,
  createSortQuery,
  createFilterQuery,
  createPaginationMeta,
  sanitizeUserData
} = require('../utils/responseHandler');

/**
 * Create a new user
 * @route POST /api/users
 * @access Private (Admin only)
 */
const createUser = asyncHandler(async (req, res) => {
  const {
    firstName,
    lastName,
    email,
    username,
    password,
    phone,
    dateOfBirth,
    address,
    role,
    isActive
  } = req.body;

  try {
    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      if (existingUser.email === email) {
        return sendErrorResponse(res, 'User with this email already exists', 409);
      }
      if (existingUser.username === username) {
        return sendErrorResponse(res, 'User with this username already exists', 409);
      }
    }

    // Verify role exists and is active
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
      role,
      isActive: isActive !== undefined ? isActive : true
    });

    // Populate role information
    await user.populate('role', 'roleName accessModules');

    const userData = sanitizeUserData(user);

    sendSuccessResponse(res, 'User created successfully', userData, 201);

  } catch (error) {
    console.error('Create user error:', error);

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

    sendErrorResponse(res, 'Failed to create user', 500);
  }
});

/**
 * Get all users with pagination and search
 * @route GET /api/users
 * @access Private
 */
const getUsers = asyncHandler(async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      active,
      role,
      sort = '-createdAt'
    } = req.query;

    // Build filter query
    let filter = {};

    // Add search functionality
    if (search) {
      filter = {
        ...filter,
        ...createSearchQuery(search, ['firstName', 'lastName', 'email', 'username'])
      };
    }

    // Filter by active status
    if (active !== undefined) {
      filter.isActive = active === 'true';
    }

    // Filter by role
    if (role) {
      filter.role = role;
    }

    // Create sort query
    const sortQuery = createSortQuery(sort);

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get users with pagination and populate only required role fields
    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('role', 'roleName accessModules')
        .sort(sortQuery)
        .skip(skip)
        .limit(parseInt(limit))
        .select('-password'),
      User.countDocuments(filter)
    ]);

    // Create pagination metadata
    const pagination = createPaginationMeta(parseInt(page), parseInt(limit), total);

    sendPaginatedResponse(res, 'Users retrieved successfully', users, pagination);

  } catch (error) {
    console.error('Get users error:', error);
    sendErrorResponse(res, 'Failed to retrieve users', 500);
  }
});

/**
 * Get user by ID
 * @route GET /api/users/:id
 * @access Private
 */
const getUserById = asyncHandler(async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('role', 'roleName accessModules active')
      .select('-password');

    if (!user) {
      return sendErrorResponse(res, 'User not found', 404);
    }

    sendSuccessResponse(res, 'User retrieved successfully', user);

  } catch (error) {
    console.error('Get user by ID error:', error);
    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid user ID', 400);
    }
    sendErrorResponse(res, 'Failed to retrieve user', 500);
  }
});

/**
 * Update user
 * @route PUT /api/users/:id
 * @access Private
 */
const updateUser = asyncHandler(async (req, res) => {
  try {
    const userId = req.params.id;
    const updates = req.body;

    // Check if user exists
    const existingUser = await User.findById(userId);
    if (!existingUser) {
      return sendErrorResponse(res, 'User not found', 404);
    }

    // If updating role, verify it exists and is active
    if (updates.role) {
      const role = await Role.findById(updates.role);
      if (!role) {
        return sendErrorResponse(res, 'Invalid role specified', 400);
      }
      if (!role.active) {
        return sendErrorResponse(res, 'Cannot assign inactive role', 400);
      }
    }

    // If updating email or username, check for duplicates
    if (updates.email || updates.username) {
      const duplicateQuery = [];

      if (updates.email && updates.email !== existingUser.email) {
        duplicateQuery.push({ email: updates.email });
      }

      if (updates.username && updates.username !== existingUser.username) {
        duplicateQuery.push({ username: updates.username });
      }

      if (duplicateQuery.length > 0) {
        const duplicateUser = await User.findOne({
          $or: duplicateQuery,
          _id: { $ne: userId }
        });

        if (duplicateUser) {
          if (duplicateUser.email === updates.email) {
            return sendErrorResponse(res, 'Email already exists', 409);
          }
          if (duplicateUser.username === updates.username) {
            return sendErrorResponse(res, 'Username already exists', 409);
          }
        }
      }
    }

    // Remove password from updates if present (should use separate endpoint)
    delete updates.password;

    // Update user
    const user = await User.findByIdAndUpdate(
      userId,
      updates,
      { 
        new: true, 
        runValidators: true 
      }
    ).populate('role', 'roleName accessModules').select('-password');

    sendSuccessResponse(res, 'User updated successfully', user);

  } catch (error) {
    console.error('Update user error:', error);

    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid user ID', 400);
    }

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return sendErrorResponse(res, 'Validation failed', 400, errors);
    }

    sendErrorResponse(res, 'Failed to update user', 500);
  }
});

/**
 * Delete user
 * @route DELETE /api/users/:id
 * @access Private (Admin only)
 */
const deleteUser = asyncHandler(async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return sendErrorResponse(res, 'User not found', 404);
    }

    // Prevent users from deleting themselves
    if (req.user._id.toString() === req.params.id) {
      return sendErrorResponse(res, 'Cannot delete your own account', 400);
    }

    await User.findByIdAndDelete(req.params.id);

    sendSuccessResponse(res, 'User deleted successfully');

  } catch (error) {
    console.error('Delete user error:', error);

    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid user ID', 400);
    }

    sendErrorResponse(res, 'Failed to delete user', 500);
  }
});

/**
 * Update many users with same data
 * @route PATCH /api/users/bulk-update-same
 * @access Private (Admin only)
 */
const bulkUpdateSameData = asyncHandler(async (req, res) => {
  const { userIds, updateData } = req.body;

  try {
    // Validate that all user IDs exist
    const existingUsers = await User.find({ _id: { $in: userIds } });

    if (existingUsers.length !== userIds.length) {
      const foundIds = existingUsers.map(user => user._id.toString());
      const missingIds = userIds.filter(id => !foundIds.includes(id));
      return sendErrorResponse(res, `Users not found: ${missingIds.join(', ')}`, 404);
    }

    // If updating role, verify it exists and is active
    if (updateData.role) {
      const role = await Role.findById(updateData.role);
      if (!role) {
        return sendErrorResponse(res, 'Invalid role specified', 400);
      }
      if (!role.active) {
        return sendErrorResponse(res, 'Cannot assign inactive role', 400);
      }
    }

    // Prevent updating email or username in bulk (to avoid duplicates)
    if (updateData.email || updateData.username) {
      return sendErrorResponse(res, 'Cannot update email or username in bulk operations', 400);
    }

    // Update all users
    const result = await User.updateMany(
      { _id: { $in: userIds } },
      updateData,
      { runValidators: true }
    );

    // Get updated users
    const updatedUsers = await User.find({ _id: { $in: userIds } })
      .populate('role', 'roleName accessModules')
      .select('-password');

    sendSuccessResponse(res, `Successfully updated ${result.modifiedCount} users`, {
      modifiedCount: result.modifiedCount,
      users: updatedUsers
    });

  } catch (error) {
    console.error('Bulk update same data error:', error);

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return sendErrorResponse(res, 'Validation failed', 400, errors);
    }

    sendErrorResponse(res, 'Failed to update users', 500);
  }
});

/**
 * Update many users with different data
 * @route PATCH /api/users/bulk-update-different
 * @access Private (Admin only)
 */
const bulkUpdateDifferentData = asyncHandler(async (req, res) => {
  const { updates } = req.body;

  try {
    const userIds = updates.map(update => update.userId);

    // Validate that all user IDs exist
    const existingUsers = await User.find({ _id: { $in: userIds } });

    if (existingUsers.length !== userIds.length) {
      const foundIds = existingUsers.map(user => user._id.toString());
      const missingIds = userIds.filter(id => !foundIds.includes(id));
      return sendErrorResponse(res, `Users not found: ${missingIds.join(', ')}`, 404);
    }

    // Validate roles if any are being updated
    const roleUpdates = updates.filter(update => update.updateData.role);
    if (roleUpdates.length > 0) {
      const roleIds = roleUpdates.map(update => update.updateData.role);
      const uniqueRoleIds = [...new Set(roleIds)];
      const validRoles = await Role.find({ 
        _id: { $in: uniqueRoleIds },
        active: true 
      });

      if (validRoles.length !== uniqueRoleIds.length) {
        return sendErrorResponse(res, 'One or more invalid or inactive roles specified', 400);
      }
    }

    // Check for email/username duplicates
    const emailUpdates = updates.filter(update => update.updateData.email);
    const usernameUpdates = updates.filter(update => update.updateData.username);

    if (emailUpdates.length > 0 || usernameUpdates.length > 0) {
      const emails = emailUpdates.map(update => update.updateData.email);
      const usernames = usernameUpdates.map(update => update.updateData.username);

      // Check for duplicates in the update data itself
      const emailDuplicates = emails.filter((email, index) => emails.indexOf(email) !== index);
      const usernameDuplicates = usernames.filter((username, index) => usernames.indexOf(username) !== index);

      if (emailDuplicates.length > 0) {
        return sendErrorResponse(res, `Duplicate emails in update data: ${emailDuplicates.join(', ')}`, 400);
      }

      if (usernameDuplicates.length > 0) {
        return sendErrorResponse(res, `Duplicate usernames in update data: ${usernameDuplicates.join(', ')}`, 400);
      }

      // Check for existing emails/usernames in database
      const existingEmailsUsernames = await User.find({
        $or: [
          { email: { $in: emails } },
          { username: { $in: usernames } }
        ],
        _id: { $nin: userIds }
      });

      if (existingEmailsUsernames.length > 0) {
        const conflictingEmails = existingEmailsUsernames.filter(user => emails.includes(user.email)).map(user => user.email);
        const conflictingUsernames = existingEmailsUsernames.filter(user => usernames.includes(user.username)).map(user => user.username);

        let message = 'Conflicts found: ';
        if (conflictingEmails.length > 0) message += `emails: ${conflictingEmails.join(', ')} `;
        if (conflictingUsernames.length > 0) message += `usernames: ${conflictingUsernames.join(', ')}`;

        return sendErrorResponse(res, message, 409);
      }
    }

    // Perform bulk updates using bulkWrite
    const bulkOps = updates.map(({ userId, updateData }) => ({
      updateOne: {
        filter: { _id: userId },
        update: { ...updateData, updatedAt: new Date() },
        upsert: false
      }
    }));

    const result = await User.bulkWrite(bulkOps, { ordered: false });

    // Get updated users
    const updatedUsers = await User.find({ _id: { $in: userIds } })
      .populate('role', 'roleName accessModules')
      .select('-password');

    sendSuccessResponse(res, `Successfully updated ${result.modifiedCount} users`, {
      modifiedCount: result.modifiedCount,
      matchedCount: result.matchedCount,
      users: updatedUsers
    });

  } catch (error) {
    console.error('Bulk update different data error:', error);

    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      return sendErrorResponse(res, 'Validation failed', 400, errors);
    }

    sendErrorResponse(res, 'Failed to update users', 500);
  }
});

/**
 * Check if user has access to specific module
 * @route GET /api/users/:id/check-access/:module
 * @access Private
 */
const checkUserModuleAccess = asyncHandler(async (req, res) => {
  const { id: userId, module } = req.params;

  try {
    const user = await User.findById(userId).populate('role', 'roleName accessModules active');

    if (!user) {
      return sendErrorResponse(res, 'User not found', 404);
    }

    if (!user.isActive) {
      return sendErrorResponse(res, 'User account is deactivated', 400);
    }

    if (!user.role.active) {
      return sendErrorResponse(res, 'User role is deactivated', 400);
    }

    const hasAccess = user.role.accessModules.includes(module);

    sendSuccessResponse(res, 'Access check completed', {
      userId: user._id,
      username: user.username,
      fullName: user.fullName,
      role: user.role.roleName,
      module,
      hasAccess,
      userAccessModules: user.role.accessModules
    });

  } catch (error) {
    console.error('Check user module access error:', error);

    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid user ID', 400);
    }

    sendErrorResponse(res, 'Access check failed', 500);
  }
});

/**
 * Get users by role
 * @route GET /api/users/by-role/:roleId
 * @access Private
 */
const getUsersByRole = asyncHandler(async (req, res) => {
  try {
    const { roleId } = req.params;
    const { page = 1, limit = 10, active } = req.query;

    // Verify role exists
    const role = await Role.findById(roleId);
    if (!role) {
      return sendErrorResponse(res, 'Role not found', 404);
    }

    // Build filter
    const filter = { role: roleId };
    if (active !== undefined) {
      filter.isActive = active === 'true';
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get users
    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('role', 'roleName accessModules')
        .select('-password')
        .sort('-createdAt')
        .skip(skip)
        .limit(parseInt(limit)),
      User.countDocuments(filter)
    ]);

    const pagination = createPaginationMeta(parseInt(page), parseInt(limit), total);

    sendPaginatedResponse(res, `Users with role '${role.roleName}' retrieved successfully`, users, pagination);

  } catch (error) {
    console.error('Get users by role error:', error);

    if (error.name === 'CastError') {
      return sendErrorResponse(res, 'Invalid role ID', 400);
    }

    sendErrorResponse(res, 'Failed to retrieve users by role', 500);
  }
});

/**
 * Search users
 * @route GET /api/users/search
 * @access Private
 */
const searchUsers = asyncHandler(async (req, res) => {
  const { q: searchTerm, limit = 10, active, role } = req.query;

  if (!searchTerm) {
    return sendErrorResponse(res, 'Search term is required', 400);
  }

  try {
    let filter = {};

    // Add active filter
    if (active !== undefined) {
      filter.isActive = active === 'true';
    }

    // Add role filter
    if (role) {
      filter.role = role;
    }

    // Combine search and filters
    const searchQuery = createSearchQuery(searchTerm, ['firstName', 'lastName', 'email', 'username']);
    filter = { ...filter, ...searchQuery };

    const users = await User.find(filter)
      .populate('role', 'roleName accessModules')
      .select('-password')
      .limit(parseInt(limit))
      .sort('-createdAt');

    sendSuccessResponse(res, 'Search results retrieved successfully', users);

  } catch (error) {
    console.error('Search users error:', error);
    sendErrorResponse(res, 'Failed to search users', 500);
  }
});

/**
 * Get user statistics
 * @route GET /api/users/stats
 * @access Private (Admin only)
 */
const getUserStats = asyncHandler(async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      inactiveUsers,
      usersByRole,
      recentUsers
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),
      User.aggregate([
        {
          $group: {
            _id: '$role',
            count: { $sum: 1 }
          }
        },
        {
          $lookup: {
            from: 'roles',
            localField: '_id',
            foreignField: '_id',
            as: 'roleInfo'
          }
        },
        {
          $unwind: '$roleInfo'
        },
        {
          $project: {
            roleName: '$roleInfo.roleName',
            count: 1
          }
        },
        {
          $sort: { count: -1 }
        }
      ]),
      User.find()
        .populate('role', 'roleName')
        .select('firstName lastName email createdAt')
        .sort('-createdAt')
        .limit(5)
    ]);

    const stats = {
      totalUsers,
      activeUsers,
      inactiveUsers,
      usersByRole,
      recentUsers
    };

    sendSuccessResponse(res, 'User statistics retrieved successfully', stats);

  } catch (error) {
    console.error('Get user stats error:', error);
    sendErrorResponse(res, 'Failed to retrieve user statistics', 500);
  }
});

module.exports = {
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
};
