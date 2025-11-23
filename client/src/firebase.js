
// client/src/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAZy9RLZPSYU8TLkTN6AoYqOjVSUTs6-E0",
  authDomain: "foodmap-dd4c7.firebaseapp.com",
  projectId: "foodmap-dd4c7",
  storageBucket: "foodmap-dd4c7.firebasestorage.app",
  messagingSenderId: "273514423450",
  appId: "1:273514423450:web:b1858eef6bca49ba51eb23",
  measurementId: "G-GWEHBC7WX5"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);