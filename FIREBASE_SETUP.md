# Firebase Setup Guide

## Prerequisites
1. Firebase project created at https://console.firebase.google.com
2. Realtime Database enabled
3. Service account key generated

## Backend Setup

### 1. Get Firebase Service Account Key
1. Go to Firebase Console → Project Settings → Service Accounts
2. Click "Generate new private key"
3. Download the JSON file
4. Rename it to `serviceAccountKey.json`
5. Place it in `/backend/config/serviceAccountKey.json`

### 2. Update Firebase Configuration
The Firebase configuration is already set up in `/backend/config/firebase.js` with your database URL:
```
https://blue2-245bf-default-rtdb.firebaseio.com
```

### 3. Set Environment Variables (Optional)
Create a `.env` file in the backend directory:

> ⚠️ Never commit the real AWS skeys to git. Store them in deployment secrets or a protected vault.

## Database Structure
Your Firebase Realtime Database will store users in this structure:
```
users/
  - {userId}/
    - firstName: "John"
    - lastName: "Doe"
    - email: "john@example.com"
    - password: "hashed_password"
    - createdAt: "2024-01-01T00:00:00.000Z"
    - isActive: true
```

## API Endpoints

### Authentication Routes
- `POST /api/auth/signup` - Create new user account
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get user profile (protected)
- `POST /api/auth/logout` - Logout user

### Request/Response Examples

#### Signup
```json
POST /api/auth/signup
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

#### Login
```json
POST /api/auth/login
{
  "email": "john@example.com",
  "password": "password123"
}
```

## Frontend Integration
The frontend is already configured with:
- Authentication context for state management
- AsyncStorage for token persistence
- Automatic route protection
- User session management

## Testing the Setup

### 1. Start Backend
```bash
cd backend
npm install
node index.js
```

### 2. Start Frontend
```bash
cd frontend
npm install
npm start
```

### 3. Test Authentication
1. Open the app
2. Try to sign up with a new account
3. Login with the created account
4. Verify you can access protected routes
5. Test logout functionality

## Security Notes
- Passwords are hashed using bcryptjs
- JWT tokens are used for authentication
- Tokens expire after 24 hours
- All authentication routes are properly validated
- CORS is enabled for frontend communication

## Troubleshooting
- Ensure Firebase service account key is properly placed
- Check that Realtime Database rules allow read/write
- Verify backend is running on port 3000
- Check console for any error messages
