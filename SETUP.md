# Quick Setup Guide

## 1. Prerequisites
- Node.js (v14+)
- MongoDB (v4.4+)
- Postman (for API testing)

## 2. Installation Steps


# Install dependencies
npm install


# Seed the database with initial data
npm run seed

# Start the development server
npm run dev

## 3. Testing with Postman

# Import the `postman_collection.json` file into Postman


## 4. Default Users (after seeding)

- **Super Admin**: superadmin@example.com / password123
- **Admin**: admin@example.com / password123
- **Manager**: manager@example.com / password123
- **Employee**: employee@example.com / password123
- **Employee 2**: alice@example.com / password123

## 5. Testing Workflow

1. **Authentication**
   - Login with super admin credentials
   - Token is automatically saved

2. **Role Management**
   - Create new roles
   - Add/remove access modules
   - Test role-based access

3. **User Management**
   - Create new users
   - Test bulk operations
   - Test search functionality
   - Check module access

4. **Advanced Features**
   - Test bulk update with same data
   - Test bulk update with different data
   - Test access control
   - Test search and pagination

## 6. API Endpoints Summary

### Authentication
- POST `/api/auth/register` - Register user
- POST `/api/auth/login` - Login user
- GET `/api/auth/profile` - Get profile
- POST `/api/auth/check-access` - Check module access

### Role Management
- POST `/api/roles` - Create role
- GET `/api/roles` - List roles (with search)
- GET `/api/roles/:id` - Get role by ID
- PUT `/api/roles/:id` - Update role
- DELETE `/api/roles/:id` - Delete role
- PATCH `/api/roles/:id/access-modules` - Add/remove access modules

### User Management
- POST `/api/users` - Create user
- GET `/api/users` - List users (with search)
- GET `/api/users/:id` - Get user by ID
- PUT `/api/users/:id` - Update user
- DELETE `/api/users/:id` - Delete user
- PATCH `/api/users/bulk-update-same` - Bulk update (same data)
- PATCH `/api/users/bulk-update-different` - Bulk update (different data)
- GET `/api/users/:id/check-access/:module` - Check user module access

## 7. Key Features Implemented

- User CRUD operations
- Role CRUD operations with access modules
- JWT authentication
- Role-based authorization
- Module-based access control
- Search functionality
- Pagination
- Bulk update operations (same & different data)
- Access module management (add/remove unique values)
- User module access checking
- Input validation
- Error handling
- Security features (rate limiting, CORS, helmet)
- Database seeding
- Comprehensive API documentation

All task requirements have been implemented with production-ready code structure and best practices.