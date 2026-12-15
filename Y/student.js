import { appCheck, auth, db, firebaseApp, isTeacher } from "./firebase.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { addDoc, collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, where } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const grid = document.getElementById("lessonGrid");
const state = document.getElementById("studentState");
const search = document.getElementById("lessonSearch");
const libraries = { lessons: [], essays: [], exercises: [] };
let activeLibrary = "lessons";
let student = null;
let completed = new Set();
let favorites = new Set();
let aiChat = null;
let aiModule = null;
let aiHistory = [];
let stopTeacherMessages = null;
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
    try {
      const knowledge = await getDocs(query(collection(db, "publishedKnowledge"), where("status", "==", "published")));
      libraries.knowledge = knowledge.docs.map((entry) => ({ ...entry.data(), id: entry.id }));
    } catch (knowledgeError) { libraries.knowledge = []; console.warn("Could not load approved Monika AI knowledge; deploy the updated Firestore Rules", knowledgeError); }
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
  const essayBody = [item.introduction && `MỞ BÀI\n${item.introduction}`, item.mainBody && `THÂN BÀI\n${item.mainBody}`, item.conclusion && `KẾT BÀI\n${item.conclusion}`].filter(Boolean).join("\n\n");
  const body = (activeLibrary === "essays" ? (essayBody || item.body) : item.body) || "Giáo viên chưa thêm phần nội dung chi tiết.";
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
    const displayName = profile.data().displayName || user.displayName || user.email;
    document.getElementById("studentName").textContent = displayName;
    document.getElementById("sidebarStudentName").textContent = displayName;
    document.getElementById("studentAvatar").textContent = displayName.trim().slice(0, 1).toLocaleUpperCase("vi");
    document.getElementById("welcomeName").textContent = (profile.data().displayName || user.displayName || "bạn").trim().split(/\s+/)[0];
    await loadLibrary();
    await loadAiHistory();
    void loadTeacherMessages();
    document.getElementById("aiStatus").textContent = appCheck ? "Gemini sẵn sàng khi Admin bật Firebase AI Logic." : "Gemini cần cấu hình Firebase AI Logic và App Check trước khi sử dụng.";
  } catch (error) { console.error("Could not verify student account", error); state.textContent = "Không thể xác minh hồ sơ. Hãy thử đăng nhập lại."; }
});
search.addEventListener("input", renderLibrary);
document.querySelectorAll("[data-library]").forEach((button) => button.addEventListener("click", () => {
  activeLibrary = button.dataset.library;
  document.querySelectorAll("[data-library]").forEach((tab) => tab.classList.toggle("active", tab === button));
  const navKey = { lessons: "lessons", essays: "essays", exercises: "exercises" }[activeLibrary];
  if (navKey) setActiveStudentNav(navKey);
  renderLibrary();
}));
function setActiveStudentNav(key) {
  document.querySelectorAll("[data-student-nav]").forEach((button) => {
    const active = button.dataset.studentNav === key;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
  });
}
let navSyncQueued = false;
window.addEventListener("scroll", () => {
  if (navSyncQueued) return;
  navSyncQueued = true;
  requestAnimationFrame(() => {
    navSyncQueued = false;
    const top = 125;
    const tutor = document.getElementById("studentTutor").getBoundingClientRect();
    const teacher = document.getElementById("studentTeacher").getBoundingClientRect();
    const library = document.getElementById("studentLibrary").getBoundingClientRect();
    if (teacher.top < window.innerHeight * 0.58 && teacher.bottom > top) setActiveStudentNav("teacher");
    else if (tutor.top < window.innerHeight * 0.58 && tutor.bottom > top) setActiveStudentNav("tutor");
    else if (library.top < window.innerHeight * 0.58 && library.bottom > top) setActiveStudentNav(activeLibrary);
    else setActiveStudentNav("overview");
  });
}, { passive: true });
const studentSidebarScrim = document.getElementById("studentSidebarScrim");
const studentMenuButton = document.getElementById("studentMenuButton");
if (window.matchMedia("(max-width: 960px)").matches) studentMenuButton.setAttribute("aria-expanded", "false");
function closeStudentSidebar() {
  if (window.matchMedia("(max-width: 960px)").matches) {
    document.body.classList.remove("student-sidebar-open");
    studentSidebarScrim.classList.remove("visible");
    studentMenuButton.setAttribute("aria-expanded", "false");
  } else studentMenuButton.setAttribute("aria-expanded", String(!document.body.classList.contains("student-sidebar-collapsed")));
}
studentMenuButton.addEventListener("click", () => {
  if (window.matchMedia("(max-width: 960px)").matches) {
    const open = document.body.classList.toggle("student-sidebar-open");
    studentSidebarScrim.classList.toggle("visible", open);
    studentMenuButton.setAttribute("aria-expanded", String(open));
  } else {
    const collapsed = document.body.classList.toggle("student-sidebar-collapsed");
    studentMenuButton.setAttribute("aria-expanded", String(!collapsed));
  }
});
studentSidebarScrim.addEventListener("click", closeStudentSidebar);
document.querySelectorAll("[data-student-nav]").forEach((button) => button.addEventListener("click", () => {
  const key = button.dataset.studentNav;
  if (["lessons", "essays", "exercises"].includes(key)) document.querySelector(`[data-library="${key}"]`)?.click();
  setActiveStudentNav(key);
  const target = {
    overview: "studentOverview", lessons: "studentLibrary", essays: "studentLibrary", exercises: "studentLibrary",
    tutor: "studentTutor", teacher: "studentTeacher"
  }[key];
  document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
  closeStudentSidebar();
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
document.addEventListener("keydown", (event) => { if (event.key === "Escape") { closeLesson(); closeStudentSidebar(); } });

function teacherMessageRef() { return collection(db, "teacherMessages", student.uid, "messages"); }
function renderTeacherMessages(entries) {
  const box = document.getElementById("teacherMessages");
  if (!entries.length) { box.innerHTML = '<p class="teacher-empty">Tin nhắn của bạn và cô giáo sẽ hiển thị tại đây.</p>'; return; }
  box.innerHTML = entries.map((message) => `<article class="chat-message ${message.authorRole === "teacher" ? "from-teacher" : "from-student"}"><small>${message.authorRole === "teacher" ? "Cô giáo" : "Bạn"}</small><p>${escapeHtml(message.text)}</p></article>`).join("");
  box.scrollTop = box.scrollHeight;
}
async function loadTeacherMessages() {
  const box = document.getElementById("teacherMessages");
  box.innerHTML = '<p class="teacher-empty">Đang tải tin nhắn…</p>';
  try {
    if (stopTeacherMessages) stopTeacherMessages();
    stopTeacherMessages = onSnapshot(query(teacherMessageRef(), orderBy("createdAt", "asc"), limit(150)), (snapshot) => {
      renderTeacherMessages(snapshot.docs.map((entry) => entry.data()));
    }, (error) => { console.error("Teacher messages could not load", error); box.innerHTML = '<p class="teacher-empty">Chưa thể tải tin nhắn. Hãy kiểm tra Firestore Rules.</p>'; });
  } catch (error) { console.error(error); }
}
document.getElementById("teacherMessageForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!student) return;
  const form = event.currentTarget;
  const button = document.getElementById("teacherSendButton");
  const status = document.getElementById("teacherMessageStatus");
  const subject = form.elements.subject.value.trim();
  const text = form.elements.text.value.trim();
  if (!text) return;
  button.disabled = true; status.textContent = "Đang gửi…";
  try {
    await addDoc(teacherMessageRef(), { authorUid: student.uid, authorRole: "student", ...(subject ? { subject } : {}), text, createdAt: serverTimestamp() });
    form.elements.text.value = ""; form.elements.subject.value = ""; status.textContent = "Tin nhắn đã được gửi.";
  } catch (error) { console.error("Could not send teacher message", error); status.textContent = "Chưa thể gửi tin nhắn. Hãy thử lại sau."; }
  finally { button.disabled = false; }
});

function renderAiMessage(role, text) {
  const box = document.getElementById("aiMessages");
  const empty = box.querySelector(".ai-greeting"); if (empty) empty.remove();
  const item = document.createElement("article"); item.className = `chat-message ${role === "user" ? "from-student" : "from-ai"}`;
  const label = document.createElement("small"); label.textContent = role === "user" ? "Bạn" : "Monika AI";
  const paragraph = document.createElement("p"); paragraph.textContent = text;
  item.append(label, paragraph); box.append(item); box.scrollTop = box.scrollHeight;
}
async function ensureAiChat() {
  if (aiChat) return aiChat;
  if (!appCheck) throw new Error("App Check chưa được cấu hình. Hãy thêm reCAPTCHA Enterprise site key vào meta firebase-app-check-site-key.");
  aiModule ||= await import("https://www.gstatic.com/firebasejs/13.5.1/firebase-ai.js");
  const ai = aiModule.getAI(firebaseApp, { backend: new aiModule.GoogleAIBackend() });
  const model = aiModule.getGenerativeModel(ai, {
    model: "gemini-3.8-flash",
    systemInstruction: "Bạn là Monika, gia sư Ngữ văn thân thiện cho học sinh lớp 8. Trả lời bằng ngôn ngữ học sinh đang sử dụng. Hướng dẫn từng bước, đặt câu hỏi gợi mở, giúp học sinh tự suy nghĩ và tự viết thay vì làm hộ toàn bộ bài. Chỉ xem phần KIẾN THỨC ĐÃ ĐƯỢC ADMIN DUYỆT dưới đây là nguồn học liệu chính thức; nếu thiếu nguồn thì nói rõ và đưa gợi ý khái quát có giới hạn. Không yêu cầu thông tin cá nhân, mật khẩu hay liên hệ ngoài nền tảng.\n\nKIẾN THỨC ĐÃ ĐƯỢC ADMIN DUYỆT:\n" + libraries.knowledge.map((entry) => `${entry.title || ""}\n${entry.summary || ""}\n${entry.body || entry.content || ""}`).join("\n\n").slice(0, 24000)
  });
  aiChat = model.startChat({ history: aiHistory });
  return aiChat;
}
async function loadAiHistory() {
  try {
    const snapshot = await getDocs(query(collection(db, "ai_chats", student.uid, "items"), orderBy("createdAt", "asc"), limit(40)));
    aiHistory = snapshot.docs.map((entry) => entry.data()).filter((message) => ["user", "model"].includes(message.role) && typeof message.text === "string")
      .map((message) => ({ role: message.role, parts: [{ text: message.text }] }));
    aiHistory.forEach((message) => renderAiMessage(message.role, message.parts[0].text));
  } catch (error) { console.warn("Could not restore AI conversation", error); }
}
document.querySelectorAll("[data-ai-prompt]").forEach((button) => button.addEventListener("click", () => {
  document.getElementById("aiPrompt").value = button.dataset.aiPrompt;
  document.getElementById("aiPrompt").focus();
}));
document.getElementById("aiChatForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = document.getElementById("aiPrompt"), button = document.getElementById("aiSendButton"), status = document.getElementById("aiStatus");
  const prompt = input.value.trim(); if (!prompt || !student) return;
  input.value = ""; button.disabled = true; status.textContent = "Monika đang suy nghĩ…"; renderAiMessage("user", prompt);
  try {
    await addDoc(collection(db, "ai_chats", student.uid, "items"), { role: "user", text: prompt, createdAt: serverTimestamp() });
    const chat = await ensureAiChat();
    const languageHint = { vi: "Trả lời bằng tiếng Việt.", en: "Reply in English.", ja: "日本語で回答してください。" }[localStorage.getItem("monika-language") || "vi"];
    const result = await chat.sendMessage(`${languageHint}\n\nCâu hỏi của học sinh: ${prompt}`);
    const response = result.response.text();
    renderAiMessage("model", response);
    await addDoc(collection(db, "ai_chats", student.uid, "items"), { role: "model", text: response, createdAt: serverTimestamp() });
    aiHistory.push({ role: "user", parts: [{ text: `${languageHint}\n\nCâu hỏi của học sinh: ${prompt}` }] }, { role: "model", parts: [{ text: response }] });
    status.textContent = "Gemini đã sẵn sàng · nội dung được duyệt bởi Admin";
  } catch (error) {
    console.error("Gemini request failed", error);
    const message = error?.code === "permission-denied" || error?.message?.includes("App Check")
      ? "Chưa kết nối Gemini. Admin cần bật Firebase AI Logic và cấu hình App Check."
      : "Monika chưa trả lời được lúc này. Hãy thử lại sau.";
    status.textContent = message;
  } finally { button.disabled = false; }
});
