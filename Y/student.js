import { auth, db, isTeacher } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { collection, getDocs, query, where } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const grid = document.getElementById("lessonGrid");
const state = document.getElementById("studentState");
const search = document.getElementById("lessonSearch");
const allLessons = [];
document.getElementById("year").textContent = new Date().getFullYear();
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function renderLessons() {
  const term = search.value.trim().toLocaleLowerCase("vi");
  const lessons = allLessons.filter((lesson) => [lesson.title, lesson.summary, lesson.semester].join(" ").toLocaleLowerCase("vi").includes(term));
  document.getElementById("lessonCount").textContent = `${lessons.length} bài học sẵn sàng cho bạn`;
  if (!lessons.length) {
    grid.innerHTML = `<div class="empty-lessons"><span>✧</span><strong>${allLessons.length ? "Không tìm thấy bài học phù hợp" : "Thư viện đang chuẩn bị"}</strong><p>${allLessons.length ? "Thử tìm bằng tên bài học hoặc học kỳ khác nhé." : "Khi cô giáo xuất bản bài học, nội dung sẽ xuất hiện tại đây."}</p></div>`;
    return;
  }
  grid.innerHTML = lessons.map((lesson) => `<article class="lesson-card"><div class="lesson-image">${lesson.image?.startsWith("data:image/") ? `<img src="${escapeHtml(lesson.image)}" alt="" loading="lazy">` : ""}<span class="lesson-image-mark">✦</span></div><div class="lesson-card-copy"><span class="lesson-meta"><i></i>${escapeHtml(lesson.semester || "Bài học")} · Bài ${escapeHtml(lesson.order || "—")}</span><h3>${escapeHtml(lesson.title || "Bài học")}</h3><p>${escapeHtml(lesson.summary || "Mở bài học để khám phá nội dung.")}</p><div class="lesson-card-bottom"><span class="lesson-order">NỘI DUNG ĐÃ XUẤT BẢN</span><button class="lesson-open" type="button" data-open-lesson="${escapeHtml(lesson.id)}">Mở bài <span>↗</span></button></div></div></article>`).join("");
}

async function loadLessons() {
  state.textContent = "Đang tải thư viện bài học…";
  try {
    const snapshot = await getDocs(query(collection(db, "publishedLessons"), where("status", "==", "published")));
    allLessons.splice(0, allLessons.length, ...snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id })).sort((a, b) => Number(a.order || 0) - Number(b.order || 0)));
    state.textContent = "";
    renderLessons();
  } catch (error) {
    console.error("Could not load published lessons", error);
    state.textContent = "Chưa tải được bài học. Hãy thử làm mới trang sau ít phút.";
  }
}

function openLesson(id) {
  const lesson = allLessons.find((entry) => entry.id === id);
  if (!lesson) return;
  document.getElementById("detailMeta").textContent = `${lesson.semester || "Bài học"}${lesson.order ? ` · Bài ${lesson.order}` : ""}`;
  document.getElementById("detailTitle").textContent = lesson.title || "Bài học";
  document.getElementById("detailSummary").textContent = lesson.summary || "";
  const content = document.getElementById("detailContent");
  content.textContent = lesson.body || lesson.content || "Giáo viên chưa thêm phần nội dung chi tiết.";
  const previousImage = content.querySelector("img");
  if (previousImage) previousImage.remove();
  if (lesson.image?.startsWith("data:image/")) {
    const image = document.createElement("img");
    image.className = "detail-image";
    image.src = lesson.image;
    image.alt = `Ảnh minh họa ${lesson.title || "bài học"}`;
    content.prepend(image);
  }
  document.getElementById("lessonModal").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeLesson() { document.getElementById("lessonModal").hidden = true; document.body.style.overflow = ""; }

onAuthStateChanged(auth, (user) => {
  if (!user) { location.replace("/login.html"); return; }
  if (!user.emailVerified) { void signOut(auth); location.replace("/login.html"); return; }
  if (isTeacher(user)) { location.replace("/adminpanel/admin.html"); return; }
  const name = user.displayName?.trim().split(/\s+/)[0] || "bạn";
  document.getElementById("studentName").textContent = user.displayName || user.email;
  document.getElementById("welcomeName").textContent = name;
  void loadLessons();
});
search.addEventListener("input", renderLessons);
grid.addEventListener("click", (event) => { const button = event.target.closest("[data-open-lesson]"); if (button) openLesson(button.dataset.openLesson); });
document.getElementById("signOutButton").addEventListener("click", async () => { await signOut(auth); location.replace("/login.html"); });
document.getElementById("detailClose").addEventListener("click", closeLesson);
document.getElementById("modalScrim").addEventListener("click", closeLesson);
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeLesson(); });
