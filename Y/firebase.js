import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app-check.js";

export const ADMIN_EMAIL = "nguyencongvinh123213@gmail.com";
export const firebaseApp = initializeApp({
  apiKey: "AIzaSyA9-dJQmGoeN7WuvEM040KFvCmDxOy-SPs",
  authDomain: "monika-s-literature-club.firebaseapp.com",
  projectId: "monika-s-literature-club",
  messagingSenderId: "42478800819",
  appId: "1:42478800819:web:825c4313e52e018bebc5c6",
  measurementId: "G-Z1KZ21R2JN"
});
const appCheckSiteKey = document.querySelector('meta[name="firebase-app-check-site-key"]')?.content.trim();
export const appCheck = appCheckSiteKey
  ? initializeAppCheck(firebaseApp, { provider: new ReCaptchaEnterpriseProvider(appCheckSiteKey), isTokenAutoRefreshEnabled: true })
  : null;
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
export function isTeacher(user) {
  return Boolean(user && user.emailVerified && user.email?.trim().toLowerCase() === ADMIN_EMAIL);
}
