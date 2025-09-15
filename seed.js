const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('./models/User');
const Role = require('./models/Role');

// Database connection
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Database connected');
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    process.exit(1);
  }
};

// Seed roles
const seedRoles = async () => {
  try {
    // Check if roles already exist
    const existingRoles = await Role.countDocuments();
    if (existingRoles > 0) {
      console.log('⚠️  Roles already exist, skipping role seeding');
      return await Role.find();
    }

    const roles = [
      {
        roleName: 'super_admin',
        accessModules: [
          'user_management',
          'role_management',
          'system_config',
          'reports',
          'audit_logs',
          'settings'
        ],
        active: true
      },
      {
        roleName: 'admin',
        accessModules: [
          'user_management',
          'role_management',
          'reports'
        ],
        active: true
      },
      {
        roleName: 'manager',
        accessModules: [
          'user_management',
          'reports'
        ],
        active: true
      },
      {
        roleName: 'employee',
        accessModules: [
          'profile'
        ],
        active: true
      },
      {
        roleName: 'guest',
        accessModules: [
          'profile'
        ],
        active: true
      }
    ];

    const createdRoles = await Role.insertMany(roles);
    console.log('✅ Roles seeded successfully');
    return createdRoles;
  } catch (error) {
    console.error('❌ Error seeding roles:', error);
    throw error;
  }
};

// Seed users
const seedUsers = async (roles) => {
  try {
    // Check if users already exist
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      console.log('⚠️  Users already exist, skipping user seeding');
      return;
    }

    // Find role IDs
    const superAdminRole = roles.find(role => role.roleName === 'super_admin');
    const adminRole = roles.find(role => role.roleName === 'admin');
    const managerRole = roles.find(role => role.roleName === 'manager');
    const employeeRole = roles.find(role => role.roleName === 'employee');

    const users = [
      {
        firstName: 'Super',
        lastName: 'Admin',
        email: 'superadmin@example.com',
        username: 'superadmin',
        password: 'password123',
        phone: '+1234567890',
        role: superAdminRole._id,
        isActive: true,
        address: {
          street: '123 Admin Street',
          city: 'Admin City',
          state: 'Admin State',
          zipCode: '12345',
          country: 'India'
        }
      },
      {
        firstName: 'John',
        lastName: 'Admin',
        email: 'admin@example.com',
        username: 'johnadmin',
        password: 'password123',
        phone: '+1234567891',
        role: adminRole._id,
        isActive: true,
        address: {
          street: '456 Admin Avenue',
          city: 'Admin City',
          state: 'Admin State',
          zipCode: '12346',
          country: 'India'
        }
      },
      {
        firstName: 'Jane',
        lastName: 'Manager',
        email: 'manager@example.com',
        username: 'janemanager',
        password: 'password123',
        phone: '+1234567892',
        role: managerRole._id,
        isActive: true,
        dateOfBirth: new Date('1985-06-15'),
        address: {
          street: '789 Manager Road',
          city: 'Manager City',
          state: 'Manager State',
          zipCode: '12347',
          country: 'India'
        }
      },
      {
        firstName: 'Bob',
        lastName: 'Employee',
        email: 'employee@example.com',
        username: 'bobemployee',
        password: 'password123',
        phone: '+1234567893',
        role: employeeRole._id,
        isActive: true,
        dateOfBirth: new Date('1990-03-20'),
        address: {
          street: '321 Employee Lane',
          city: 'Employee City',
          state: 'Employee State',
          zipCode: '12348',
          country: 'India'
        }
      },
      {
        firstName: 'Alice',
        lastName: 'Worker',
        email: 'alice@example.com',
        username: 'aliceworker',
        password: 'password123',
        phone: '+1234567894',
        role: employeeRole._id,
        isActive: true,
        dateOfBirth: new Date('1988-11-10'),
        address: {
          street: '654 Worker Street',
          city: 'Worker City',
          state: 'Worker State',
          zipCode: '12349',
          country: 'India'
        }
      }
    ];

    const createdUsers = await User.insertMany(users);
    console.log('✅ Users seeded successfully');
    return createdUsers;
  } catch (error) {
    console.error('❌ Error seeding users:', error);
    throw error;
  }
};

// Main seed function
const seedDatabase = async () => {
  try {
    console.log('🌱 Starting database seeding...');

    await connectDB();

    // Seed roles first
    const roles = await seedRoles();

    // Seed users
    await seedUsers(roles);

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📋 Default Users Created:');
    console.log('   • Super Admin: superadmin@example.com / password123');
    console.log('   • Admin: admin@example.com / password123');
    console.log('   • Manager: manager@example.com / password123');
    console.log('   • Employee: employee@example.com / password123');
    console.log('   • Employee 2: alice@example.com / password123');
    console.log('\n🚀 You can now start testing the API endpoints!');

  } catch (error) {
    console.error('❌ Database seeding failed:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔒 Database connection closed');
    process.exit(0);
  }
};

// Run seeding if script is called directly
if (require.main === module) {
  seedDatabase();
}

module.exports = { seedDatabase, seedRoles, seedUsers };
