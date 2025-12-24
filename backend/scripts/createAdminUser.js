// backend/scripts/createAdminUser.js
// Run this script to create an admin user
// Usage: node backend/scripts/createAdminUser.js

const bcrypt = require('bcryptjs');
const { firestore, firebaseReady } = require('../config/firebase');

const hashPassword = async (password) => bcrypt.hash(password, 10);

async function createAdminUser() {
  console.log('Creating admin user...');

  if (!firebaseReady || !firestore) {
    console.error('❌ Firebase not initialized. Check backend/config/firebase.js');
    process.exit(1);
  }

  // CONFIGURE YOUR ADMIN USER HERE:
  const adminData = {
    firstName: 'Admin',
    lastName: 'Tristan',
    email: 'admin@virginia.edu',
    password: 'adminadmin123456789',
    role: 'admin',
    description: 'System Administrator',
    interests: [],
    links: {},
    skills: [],
    joined_CIOs: [],
    createdAt: new Date().toISOString(),
    isActive: true,
  };

  try {
    // Check if user already exists
    const existingSnap = await firestore
      .collection('users')
      .where('email', '==', adminData.email.toLowerCase())
      .get();

    if (!existingSnap.empty) {
      console.log('⚠️  User with this email already exists!');
      console.log('User ID:', existingSnap.docs[0].id);
      console.log('Current role:', existingSnap.docs[0].data().role);
      
      // Option to upgrade existing user to admin
      const readline = require('readline').createInterface({
        input: process.stdin,
        output: process.stdout
      });
      
      readline.question('Do you want to upgrade this user to admin? (yes/no): ', async (answer) => {
        if (answer.toLowerCase() === 'yes') {
          await firestore.collection('users').doc(existingSnap.docs[0].id).update({
            role: 'admin',
            description: adminData.description
          });
          console.log('✅ User upgraded to admin successfully!');
        } else {
          console.log('Operation cancelled.');
        }
        readline.close();
        process.exit(0);
      });
      return;
    }

    // Hash password
    const hashedPassword = await hashPassword(adminData.password);
    adminData.password = hashedPassword;
    adminData.email = adminData.email.toLowerCase();

    // Create admin user
    const newUserRef = await firestore.collection('users').add(adminData);
    
    console.log('✅ Admin user created successfully!');
    console.log('User ID:', newUserRef.id);
    console.log('Email:', adminData.email);
    console.log('Role: admin');
    console.log('\n⚠️  Remember to change the password after first login!');

  } catch (error) {
    console.error('❌ Error creating admin user:', error);
    process.exit(1);
  }

  process.exit(0);
}

// Wait a moment for Firebase to initialize
setTimeout(() => {
  createAdminUser();
}, 1000);
