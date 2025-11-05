// Import Firebase core and products
import { initializeApp } from "firebase/app";
import { getFirestore, collection, serverTimestamp, doc, setDoc } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyD1Nwa6CDJTNOQ1uIiQPpHi-nKU5jSYLHo",
  authDomain: "heyy-d1b85.firebaseapp.com",
  projectId: "heyy-d1b85",
  storageBucket: "heyy-d1b85.firebasestorage.app",
  messagingSenderId: "968131351531",
  appId: "1:968131351531:web:4e86f888825db8bf77bfae",
  measurementId: "G-L8X31LXH91"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
// Initialize Firestore
const db = getFirestore(app);

// Export what we need
export { 
  db,
  collection,
  serverTimestamp,
  doc,
  setDoc
};
