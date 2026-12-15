import { auth, db, isTeacher } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const grid = document.getElementById("lessonGrid");
const state = document.getElementById("studentState");
const search = document.getElementById("lessonSearch");
const libraries = { lessons: [], essays: [], exercises: [] };
let activeLibrary = "lessons";
let student = null;
let completed = new Set();
let favorites = new Set();
document.getElementById("year").textContent = new Date().getFullYear();
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const storeRef = (name, id) => doc(db, name, student.uid, "items", id);

function renderLibrary() {
  const list = libraries[activeLibrary];
  const term = search.value.trim().toLocaleLowerCase("vi");
  const filtered = list.filter((item) => [item.title, item.summary, item.category, item.semester].join(" ").toLocaleLowerCase("vi").includes(term));
  document.getElementById("libraryTitle").textContent = { lessons: "Bài học đã xuất bản", essays: "Thư viện văn mẫu", exercises: "Bài tập luyện tập" }[activeLibrary];
  document.getElementById("lessonCount").textContent = `${filtered.length} nội dung sẵn sàng cho bạn`;
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-lessons"><span>✧</span><strong>${list.length ? "Không tìm thấy nội dung phù hợp" : "Thư viện đang chuẩn bị"}</strong><p>${list.length ? "Thử đổi từ khóa tìm kiếm nhé." : "Nội dung sẽ xuất hiện tại đây sau khi cô giáo xuất bản."}</p></div>`;
    return;
  }
  grid.innerHTML = filtered.map((item) => {
    const isLesson = activeLibrary === "lessons";
    const marked = isLesson && completed.has(item.id);
    const image = item.image?.startsWith("data:image/") ? `<img src="${escapeHtml(item.image)}" alt="" loading="lazy">` : "";
    return `<article class="lesson-card"><div class="lesson-image">${image}<span class="lesson-image-mark">✦</span></div><div class="lesson-card-copy"><span class="lesson-meta"><i></i>${escapeHtml(item.category || item.semester || (isLesson ? "Bài học" : activeLibrary === "essays" ? "Văn mẫu" : "Luyện tập"))}</span><h3>${escapeHtml(item.title || "Nội dung học tập")}</h3><p>${escapeHtml(item.summary || item.body || "Mở nội dung để bắt đầu khám phá.")}</p><div class="lesson-card-bottom"><button class="student-favorite ${favorites.has(item.id) ? "is-favorite" : ""}" data-favorite="${escapeHtml(item.id)}" aria-label="${favorites.has(item.id) ? "Bỏ yêu thích" : "Lưu yêu thích"}">${favorites.has(item.id) ? "♥" : "♡"}</button>${isLesson ? `<button class="student-complete ${marked ? "is-complete" : ""}" data-complete="${escapeHtml(item.id)}">${marked ? "Đã hoàn thành ✓" : "Đánh dấu hoàn thành"}</button>` : ""}<button class="lesson-open" data-open-content="${escapeHtml(item.id)}">Mở nội dung <span>↗</span></button></div></div></article>`;
  }).join("");
}

async function readPrivateSet(name) {
  const snapshot = await getDocs(collection(db, name, student.uid, "items"));
  return new Set(snapshot.docs.map((entry) => entry.id));
}
async function loadLibrary() {
  state.textContent = "Đang tải thư viện học tập…";
  try {
    const names = { lessons: "publishedLessons", essays: "publishedEssays", exercises: "publishedExercises" };
    await Promise.all(Object.entries(names).map(async ([key, collectionName]) => {
      const result = await getDocs(query(collection(db, collectionName), where("status", "==", "published")));
      libraries[key] = result.docs.map((entry) => ({ ...entry.data(), id: entry.id })).sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
    }));
    const [progress, saved] = await Promise.all([readPrivateSet("user_progress"), readPrivateSet("favorites")]);
    completed = progress;
    favorites = saved;
    state.textContent = "";
    renderLibrary();
  } catch (error) {
    console.error("Could not load student library", error);
    state.textContent = "Chưa tải được thư viện. Hãy kiểm tra Firestore Rules hoặc thử làm mới trang.";
  }
}
function showContent(item) {
  document.getElementById("detailMeta").textContent = `${item.category || item.semester || "Monika Literature Club"}${item.order ? ` · Bài ${item.order}` : ""}`;
  document.getElementById("detailTitle").textContent = item.title || "Nội dung học tập";
  document.getElementById("detailSummary").textContent = item.summary || "";
  const content = document.getElementById("detailContent");
  content.replaceChildren();
  if (item.image?.startsWith("data:image/")) {
    const image = document.createElement("img"); image.className = "detail-image"; image.src = item.image; image.alt = `Ảnh minh họa ${item.title || "nội dung"}`; content.append(image);
  }
  const essayBody = [item.outline && `DÀN Ý CHI TIẾT\n${item.outline}`, item.introduction && `MỞ BÀI\n${item.introduction}`, item.mainBody && `THÂN BÀI\n${item.mainBody}`, item.conclusion && `KẾT BÀI\n${item.conclusion}`, item.analysis && `PHÂN TÍCH TỪNG ĐOẠN\n${item.analysis}`].filter(Boolean).join("\n\n");
  const body = (activeLibrary === "essays" ? essayBody : item.body) || "Giáo viên chưa thêm phần nội dung chi tiết.";
  const text = document.createElement("p"); text.textContent = body; content.append(text);
  if (activeLibrary === "exercises" && Array.isArray(item.questions)) {
    const quiz = document.createElement("div"); quiz.className = "student-quiz";
    quiz.innerHTML = item.questions.map((q, index) => `<fieldset class="quiz-question"><legend>${index + 1}. ${escapeHtml(q.prompt)}</legend>${q.type === "essay" ? `<textarea rows="4" placeholder="Viết câu trả lời của bạn"></textarea>` : ["a", "b", "c", "d"].filter((key) => q[key]).map((key) => `<label><input type="radio" name="q-${index}" value="${key}"> ${escapeHtml(q[key])}</label>`).join("")}</fieldset>`).join("") + '<button type="button" class="button-primary" id="checkAnswers">Kiểm tra đáp án</button><p id="quizResult" role="status"></p>';
    quiz.addEventListener("click", (event) => {
      if (event.target.id !== "checkAnswers") return;
      let score = 0; let total = 0;
      item.questions.forEach((q, index) => { if (q.type === "essay") return; total++; const answer = quiz.querySelector(`input[name="q-${index}"]:checked`)?.value; if (answer && answer === q.correct) score++; });
      quiz.querySelector("#quizResult").textContent = total ? `Bạn trả lời đúng ${score}/${total} câu. ${item.questions.map((q, i) => q.explanation ? `${i + 1}. ${q.explanation}` : "").filter(Boolean).join(" ")}` : "Bài tự luận đã được ghi nhận để bạn tự xem lại.";
      void setDoc(doc(db, "user_progress", student.uid, "items", `exercise-${item.id}`), { itemId: item.id, type: "exercise", score, total, updatedAt: serverTimestamp() }, { merge: true });
    });
    content.append(quiz);
  }
  document.getElementById("lessonModal").hidden = false;
  document.body.style.overflow = "hidden";
}
function closeLesson() { document.getElementById("lessonModal").hidden = true; document.body.style.overflow = ""; }

onAuthStateChanged(auth, async (user) => {
  if (!user) { location.replace("/login.html"); return; }
  if (!user.emailVerified) { await signOut(auth); location.replace("/login.html"); return; }
  if (isTeacher(user)) { location.replace("/adminpanel/admin.html"); return; }
  student = user;
  try {
    const profile = await getDoc(doc(db, "users", user.uid));
    if (!profile.exists() || profile.data().role !== "student" || profile.data().locked === true) { await signOut(auth); location.replace("/login.html"); return; }
    document.getElementById("studentName").textContent = profile.data().displayName || user.displayName || user.email;
    document.getElementById("welcomeName").textContent = (profile.data().displayName || user.displayName || "bạn").trim().split(/\s+/)[0];
    await loadLibrary();
  } catch (error) { console.error("Could not verify student account", error); state.textContent = "Không thể xác minh hồ sơ. Hãy thử đăng nhập lại."; }
});
search.addEventListener("input", renderLibrary);
document.querySelectorAll("[data-library]").forEach((button) => button.addEventListener("click", () => {
  activeLibrary = button.dataset.library;
  document.querySelectorAll("[data-library]").forEach((tab) => tab.classList.toggle("active", tab === button));
  renderLibrary();
}));
grid.addEventListener("click", async (event) => {
  const fav = event.target.closest("[data-favorite]");
  if (fav && student) {
    const id = fav.dataset.favorite;
    try {
      if (favorites.has(id)) { await (await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js")).deleteDoc(storeRef("favorites", id)); favorites.delete(id); }
      else { await setDoc(storeRef("favorites", id), { itemId: id, type: activeLibrary, createdAt: serverTimestamp() }); favorites.add(id); }
      renderLibrary();
    } catch (error) { console.error(error); state.textContent = "Không thể lưu yêu thích. Kiểm tra Firestore Rules."; }
  }
  const done = event.target.closest("[data-complete]");
  if (done && student) {
    const id = done.dataset.complete;
    try { if (completed.has(id)) completed.delete(id); else completed.add(id); if (completed.has(id)) await setDoc(storeRef("user_progress", id), { itemId: id, type: "lesson", completed: true, updatedAt: serverTimestamp() }, { merge: true }); else { const { deleteDoc } = await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js"); await deleteDoc(storeRef("user_progress", id)); } renderLibrary(); }
    catch (error) { console.error(error); state.textContent = "Không thể lưu tiến độ. Kiểm tra Firestore Rules."; }
  }
  const open = event.target.closest("[data-open-content]");
  if (open) { const item = libraries[activeLibrary].find((entry) => entry.id === open.dataset.openContent); if (item) showContent(item); }
});
document.getElementById("signOutButton").addEventListener("click", async () => { await signOut(auth); location.replace("/login.html"); });
document.getElementById("detailClose").addEventListener("click", closeLesson);
document.getElementById("modalScrim").addEventListener("click", closeLesson);
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeLesson(); });
