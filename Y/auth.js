import { auth, db, isTeacher } from "./firebase.js";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { doc, getDoc, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const mode = document.body.dataset.authMode;
const form = document.getElementById("authForm");
const message = document.getElementById("authMessage");
const submit = document.getElementById("submitButton");
document.querySelectorAll("[data-year]").forEach((node) => { node.textContent = new Date().getFullYear(); });

function showMessage(text, type = "") {
  message.textContent = text;
  message.className = `auth-message${type ? ` ${type}` : ""}`;
}

async function ensureStudentProfile(user) {
  const profileRef = doc(db, "users", user.uid);
  const snapshot = await getDoc(profileRef);
  if (snapshot.exists()) return snapshot.data();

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

let pendingRoute = null;
function routeUser(user) {
  if (!pendingRoute) pendingRoute = routeUserOnce(user).finally(() => { pendingRoute = null; });
  return pendingRoute;
}

async function routeUserOnce(user) {
  if (!user) return false;
  if (!user.emailVerified) {
    showMessage("Email chưa được xác minh. Hãy mở thư xác minh trong hộp thư của bạn.", "error");
    return false;
  }
  if (isTeacher(user)) {
    location.replace("/adminpanel/admin.html");
    return true;
  }

  try {
    const profile = await ensureStudentProfile(user);
    if (profile.role !== "student" || profile.locked === true) {
      await signOut(auth);
      showMessage("Tài khoản này hiện chưa được phép vào khu vực học sinh.", "error");
      return false;
    }
    location.replace("/dashboard");
    return true;
  } catch (error) {
    console.error("Could not load student profile", error);
    showMessage(error.code === "permission-denied"
      ? "Firestore đang từ chối tạo hồ sơ. Hãy triển khai Firestore Rules mới rồi đăng nhập lại."
      : `Chưa tạo được hồ sơ học sinh (${error.code || "lỗi kết nối"}). Hãy thử lại sau.`, "error");
    return false;
  }
}

onAuthStateChanged(auth, (user) => {
  if (user) void routeUser(user);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  submit.disabled = true;
  showMessage(mode === "register" ? "Đang tạo tài khoản…" : "Đang đăng nhập…");
  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;
  let newlyCreatedUser = null;
  let verificationSent = false;

  try {
    if (mode === "register") {
      const displayName = form.elements.displayName.value.trim();
      if (displayName.length < 2) throw new Error("Tên hiển thị cần có ít nhất 2 ký tự.");
      if (password.length < 8) throw new Error("Mật khẩu cần có ít nhất 8 ký tự.");
      if (password !== form.elements.confirmPassword.value) throw new Error("Hai mật khẩu chưa khớp.");

      const credential = await createUserWithEmailAndPassword(auth, email, password);
      newlyCreatedUser = credential.user;
      await updateProfile(credential.user, { displayName });
      await sendEmailVerification(credential.user);
      verificationSent = true;
      await ensureStudentProfile(credential.user);
      await signOut(auth);
      showMessage("Đăng ký thành công! Hãy mở email để xác minh tài khoản, rồi quay lại đăng nhập.", "success");
      form.reset();
      return;
    }

    const credential = await signInWithEmailAndPassword(auth, email, password);
    if (!credential.user.emailVerified) {
      try {
        await sendEmailVerification(credential.user);
        showMessage("Email chưa xác minh. Firebase đã gửi lại thư xác minh; kiểm tra hộp thư rồi đăng nhập lại.", "error");
      } finally {
        await signOut(auth);
      }
      return;
    }
    await routeUser(credential.user);
  } catch (error) {
    console.error("Authentication error", error);
    if (newlyCreatedUser && auth.currentUser) {
      try { await signOut(auth); } catch (signOutError) { console.error("Could not sign out after registration error", signOutError); }
    }
    if (newlyCreatedUser) {
      showMessage(verificationSent && error.code === "permission-denied"
        ? "Đã tạo tài khoản và gửi thư xác minh, nhưng Firestore từ chối lưu hồ sơ. Hãy triển khai Firestore Rules mới, xác minh email rồi đăng nhập lại."
        : verificationSent
          ? "Tài khoản đã tạo và thư xác minh đã gửi. Hồ sơ sẽ được thử tạo lại khi bạn đăng nhập sau khi xác minh email."
          : "Tài khoản đã tạo nhưng thư xác minh chưa gửi được. Hãy đăng nhập để thử gửi lại.", "error");
      return;
    }
    const messages = {
      "auth/invalid-credential": "Email hoặc mật khẩu chưa chính xác.",
      "auth/user-not-found": "Không tìm thấy tài khoản. Hãy kiểm tra email hoặc đăng ký mới.",
      "auth/email-already-in-use": "Email này đã có tài khoản. Hãy đăng nhập thay vì đăng ký lại.",
      "auth/weak-password": "Mật khẩu chưa đủ mạnh; hãy dùng ít nhất 8 ký tự.",
      "auth/invalid-email": "Địa chỉ email không hợp lệ.",
      "auth/too-many-requests": "Bạn đã thử nhiều lần. Hãy đợi một chút rồi thử lại.",
      "auth/network-request-failed": "Không kết nối được mạng. Hãy kiểm tra Internet rồi thử lại.",
      "auth/operation-not-allowed": "Firebase chưa bật đăng nhập bằng Email/Mật khẩu.",
      "auth/unauthorized-domain": "Domain website chưa được thêm vào Firebase Authentication → Authorized domains.",
      "auth/popup-closed-by-user": "Cửa sổ đăng nhập Google đã đóng trước khi hoàn tất."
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
    await routeUser(credential.user);
  } catch (error) {
    console.error("Google sign-in error", error);
    const friendly = error.code === "auth/unauthorized-domain"
      ? "Hãy thêm domain website vào Firebase Authentication → Authorized domains."
      : error.code === "auth/popup-closed-by-user"
        ? "Cửa sổ đăng nhập đã đóng trước khi hoàn tất."
        : error.message || "Chưa đăng nhập được bằng Google.";
    showMessage(friendly, "error");
  } finally {
    button.disabled = false;
  }
});

document.querySelectorAll("[data-show-password]").forEach((toggle) => {
  toggle.addEventListener("change", () => {
    const fields = toggle.dataset.showPassword.split(",");
    fields.forEach((name) => { if (form.elements[name]) form.elements[name].type = toggle.checked ? "text" : "password"; });
  });
});

document.getElementById("resetPassword")?.addEventListener("click", async () => {
  const email = form.elements.email.value.trim();
  if (!email) {
    showMessage("Nhập email trước để nhận liên kết đặt lại mật khẩu.", "error");
    form.elements.email.focus();
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showMessage("Nếu email này đã đăng ký, hướng dẫn đặt lại mật khẩu sẽ được gửi tới hộp thư.", "success");
  } catch (error) {
    console.error("Password reset error", error);
    const text = error.code === "auth/invalid-email"
      ? "Địa chỉ email không hợp lệ."
      : error.code === "auth/unauthorized-domain"
        ? "Domain website chưa được thêm vào Firebase Authentication → Authorized domains."
        : "Chưa gửi được email đặt lại mật khẩu. Hãy thử lại sau.";
    showMessage(text, "error");
  }
});
