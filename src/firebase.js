// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD3cXNJa8P0lqf231wE6uJg0ytZ3NqdNyg",
  authDomain: "tripti-food.firebaseapp.com",
  projectId: "tripti-food",
  storageBucket: "tripti-food.firebasestorage.app",
  messagingSenderId: "425570837582",
  appId: "1:425570837582:web:0fc178109def69cc508f1f",
  measurementId: "G-NFK0DCCYCK",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Auth exports
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
