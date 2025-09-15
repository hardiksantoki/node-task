const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema({
  roleName: {
    type: String,
    required: [true, 'Role name is required'],
    unique: true,
    trim: true,
    minlength: [2, 'Role name must be at least 2 characters long'],
    maxlength: [50, 'Role name cannot exceed 50 characters']
  },
  accessModules: [{
    type: String,
    required: true,
    trim: true,
    validate: {
      validator: function(v) {
        return v && v.length > 0;
      },
      message: 'Access module cannot be empty'
    }
  }],
  active: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true,
  versionKey: false
});

// Index for better query performance
roleSchema.index({ roleName: 1 });
roleSchema.index({ active: 1 });
roleSchema.index({ createdAt: -1 });

// Pre-save middleware to ensure unique access modules and update timestamp
roleSchema.pre('save', function(next) {
  // Remove duplicates from accessModules
  this.accessModules = [...new Set(this.accessModules)];

  // Update updatedAt timestamp
  this.updatedAt = new Date();

  next();
});

// Pre-update middleware to ensure unique access modules
roleSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], function(next) {
  const update = this.getUpdate();

  // Update updatedAt timestamp
  if (update.$set) {
    update.$set.updatedAt = new Date();
  } else {
    update.updatedAt = new Date();
  }

  // Remove duplicates from accessModules if being updated
  if (update.$set && update.$set.accessModules) {
    update.$set.accessModules = [...new Set(update.$set.accessModules)];
  } else if (update.accessModules) {
    update.accessModules = [...new Set(update.accessModules)];
  }

  next();
});

// Instance method to add access module
roleSchema.methods.addAccessModule = function(module) {
  if (!this.accessModules.includes(module)) {
    this.accessModules.push(module);
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to remove access module
roleSchema.methods.removeAccessModule = function(module) {
  this.accessModules = this.accessModules.filter(mod => mod !== module);
  return this.save();
};

// Static method to find active roles
roleSchema.statics.findActive = function() {
  return this.find({ active: true });
};

// Static method to search roles by name
roleSchema.statics.searchByName = function(searchTerm) {
  return this.find({
    roleName: { $regex: searchTerm, $options: 'i' }
  });
};

// Virtual for role display name
roleSchema.virtual('displayName').get(function() {
  return this.roleName.charAt(0).toUpperCase() + this.roleName.slice(1);
});

// Transform output
roleSchema.methods.toJSON = function() {
  const role = this.toObject();
  return {
    _id: role._id,
    roleName: role.roleName,
    accessModules: role.accessModules,
    active: role.active,
    createdAt: role.createdAt,
    updatedAt: role.updatedAt
  };
};

module.exports = mongoose.model('Role', roleSchema);
