import { auth, isTeacher } from "./firebase.js";
import { db } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { doc, getDoc, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const mode = document.body.dataset.authMode;
const form = document.getElementById("authForm");
const message = document.getElementById("authMessage");
const submit = document.getElementById("submitButton");
document.querySelectorAll("[data-year]").forEach((node) => node.textContent = new Date().getFullYear());

function showMessage(text, type = "") {
  message.textContent = text;
  message.className = "auth-message" + (type ? " " + type : "");
}
async function ensureStudentProfile(user) {
  const profileRef = doc(db, "users", user.uid);
  const profileSnapshot = await getDoc(profileRef);
  if (profileSnapshot.exists()) return profileSnapshot.data();
  const profile = {
    uid: user.uid,
    email: user.email || "",
    displayName: user.displayName || "Học sinh",
    photoURL: user.photoURL || "",
    role: "student",
    locked: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  await setDoc(profileRef, profile);
  return profile;
}
async function routeUser(user) {
  if (!user) return;
  if (!user.emailVerified) {
    showMessage("Hãy xác minh email qua hộp thư trước khi vào lớp học.", "error");
    return;
  }
  if (isTeacher(user)) { location.replace("/adminpanel/admin.html"); return; }
  try {
    const profile = await ensureStudentProfile(user);
    if (profile.role !== "student" || profile.locked === true) {
      await signOut(auth);
      showMessage("Tài khoản này hiện chưa được phép vào khu vực học sinh.", "error");
      return;
    }
    location.replace("/dashboard");
  } catch (error) {
    console.error("Could not load student profile", error);
    showMessage("Chưa tạo được hồ sơ học sinh trong Firestore. Hãy thử lại sau khi cấu hình Firestore Rules.", "error");
  }
}
onAuthStateChanged(auth, routeUser);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submit.disabled = true;
  showMessage(mode === "register" ? "Đang tạo tài khoản…" : "Đang xác thực…");
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  try {
    if (mode === "register") {
      if (password.length < 8) throw new Error("Mật khẩu cần có ít nhất 8 ký tự.");
      if (password !== form.elements.confirmPassword.value) throw new Error("Hai mật khẩu chưa khớp.");
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: form.elements.displayName.value.trim() });
      await ensureStudentProfile(credential.user);
      await sendEmailVerification(credential.user);
      await signOut(auth);
      showMessage("Đã tạo tài khoản học sinh. Hãy mở email xác minh, sau đó đăng nhập để vào thư viện.", "success");
      form.reset();
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      if (!credential.user.emailVerified) {
        await sendEmailVerification(credential.user);
        await signOut(auth);
        showMessage("Email chưa được xác minh. Firebase đã gửi lại thư xác minh; hãy kiểm tra hộp thư và thử đăng nhập lại.", "error");
        return;
      }
      routeUser(credential.user);
    }
  } catch (error) {
    console.error("Authentication error", error);
    const messages = {
      "auth/invalid-credential": "Email hoặc mật khẩu chưa chính xác.",
      "auth/email-already-in-use": "Email này đã có tài khoản. Hãy đăng nhập.",
      "auth/weak-password": "Mật khẩu chưa đủ mạnh; hãy dùng ít nhất 8 ký tự.",
      "auth/invalid-email": "Địa chỉ email không hợp lệ.",
      "auth/too-many-requests": "Bạn đã thử quá nhiều lần. Hãy đợi một chút rồi thử lại.",
      "auth/network-request-failed": "Không kết nối được mạng. Hãy kiểm tra Internet rồi thử lại.",
      "auth/operation-not-allowed": "Email/Password chưa được bật trong Firebase Authentication."
    };
    showMessage(messages[error.code] || error.message || "Có lỗi xảy ra. Vui lòng thử lại.", "error");
  } finally {
    submit.disabled = false;
  }
});

document.getElementById("googleLogin")?.addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  showMessage("Đang kết nối tài khoản Google…");
  try {
    const credential = await signInWithPopup(auth, new GoogleAuthProvider());
    routeUser(credential.user);
  } catch (error) {
    console.error("Google sign-in error", error);
    const text = error.code === "auth/unauthorized-domain"
      ? "Hãy thêm domain website vào Firebase Authentication → Authorized domains."
      : error.code === "auth/popup-closed-by-user" ? "Cửa sổ đăng nhập đã đóng trước khi hoàn tất."
      : error.message || "Chưa đăng nhập được bằng Google.";
    showMessage(text, "error");
  } finally { button.disabled = false; }
});

document.getElementById("showPassword")?.addEventListener("change", (event) => {
  form.elements.password.type = event.target.checked ? "text" : "password";
});
document.getElementById("resetPassword")?.addEventListener("click", async () => {
  const email = form.elements.email.value.trim();
  if (!email) { showMessage("Nhập email trước để nhận liên kết đặt lại mật khẩu.", "error"); form.elements.email.focus(); return; }
  try {
    await sendPasswordResetEmail(auth, email);
    showMessage("Đã gửi hướng dẫn đặt lại mật khẩu tới email của bạn.", "success");
  } catch (error) {
    showMessage(error.code === "auth/user-not-found" ? "Không tìm thấy tài khoản với email này." : "Chưa gửi được email đặt lại mật khẩu. Hãy thử lại.", "error");
  }
});
