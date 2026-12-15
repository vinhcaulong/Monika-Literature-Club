"use strict";

import { auth as sharedAuth, db as sharedDb, isTeacher } from "../Y/firebase.js";

let firebaseApi = null;
let firebaseAuth = null;
let firestore = null;
let signedInUser = null;
let language = localStorage.getItem("monika-language") || localStorage.getItem("monika-studio-language") || "vi";
try {
  const [authSdk, firestoreSdk] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js")
  ]);
  firebaseAuth = sharedAuth;
  firestore = sharedDb;
  firebaseApi = { ...authSdk, ...firestoreSdk };
} catch (error) {
  console.error("Firebase SDK could not be loaded.", error);
}

const STORAGE_KEY = "monika-studio-admin-v2";
const pageInfo = {
  dashboard: { title: "Tổng quan", description: "Chào mừng bạn trở lại. Đây là góc nhìn tổng quan về thư viện học tập của Monika.", icon: "⌂" },
  lessons: { title: "Bài học", description: "Quản lý bài học theo học kỳ, sắp xếp thứ tự và kiểm soát trạng thái xuất bản.", icon: "▤", singular: "bài học", plural: "bài học", fields: true },
  essays: { title: "Văn mẫu", description: "Tạo bài văn theo thể loại, liên kết bài học và biên tập từng phần rõ ràng.", icon: "✎", singular: "bài văn", plural: "bài văn", fields: true },
  exercises: { title: "Bài tập", description: "Tạo bộ câu hỏi trắc nghiệm hoặc tự luận, kèm đáp án, lời giải và mức độ.", icon: "▦", singular: "bộ bài tập", plural: "bộ bài tập", fields: true },
  knowledge: { title: "Kiến thức Monika AI", description: "Chỉ nội dung đã xuất bản mới được đánh dấu sẵn sàng làm nguồn kiến thức cho Monika AI.", icon: "✧", singular: "mục kiến thức", plural: "mục kiến thức", fields: true },
  messages: { title: "Tin nhắn học sinh", description: "Trao đổi riêng với học sinh trong tài khoản Monika.", icon: "✉" }
};

const defaults = {
  items: { lessons: [], essays: [], exercises: [], knowledge: [] },
  users: [],
  settings: { adminName: "Monika Admin", clubName: "Monika's Literature Club", tagline: "Cùng học, cùng đọc, cùng viết nên những điều thật đẹp.", avatarImage: "", teacherId: "", semesters: ["Học kỳ 1", "Học kỳ 2"] }
};
const translations = {
  en: {
    "Không gian quản trị": "Admin workspace", "KHÔNG GIAN LÀM VIỆC": "WORKSPACE", "THƯ VIỆN NỘI DUNG": "CONTENT LIBRARY", "HỆ THỐNG": "SYSTEM", "Ngôn ngữ": "Language", "Tin nhắn học sinh": "Student messages", "Trao đổi riêng với học sinh trong tài khoản Monika.": "Private conversations with students in Monika.", "Chưa có tin nhắn nào.": "No messages yet.", "Tin nhắn riêng từ học sinh sẽ xuất hiện tại đây.": "Private messages from students will appear here.", "Trao đổi bài học": "Lesson question", "Không tải được tin nhắn.": "Could not load messages.", "Hãy triển khai Firestore Rules mới và kiểm tra quyền Admin.": "Deploy the updated Firestore Rules and check Admin access.", "Học sinh": "Student", "Cô giáo": "Teacher", "Trả lời học sinh…": "Reply to this student…", "Gửi trả lời": "Send reply", "Đang tải tin nhắn…": "Loading messages…", "Đã gửi trả lời.": "Reply sent.", "Không gửi được trả lời. Hãy kiểm tra Firestore Rules.": "Could not send the reply. Check Firestore Rules.", "Chưa có email hồ sơ": "No profile email",
    "Tổng quan": "Dashboard", "Bài học": "Lessons", "Văn mẫu": "Essays", "Bài tập": "Exercises", "Kiến thức Monika AI": "Monika AI Knowledge", "Người dùng": "Users", "Cài đặt": "Settings",
    "Quản trị viên": "Administrator", "Chỉ lưu trên thiết bị": "Saved on this device", "Đã kết nối Firebase": "Firebase connected", "Đã đồng bộ Firebase": "Synced to Firebase", "Đang tải dữ liệu từ Firebase...": "Loading data from Firebase...", "Đăng nhập Google": "Sign in with Google", "Đăng xuất": "Sign out", "Kết nối Firebase": "Connect Firebase", "Firebase chưa tải được": "Firebase unavailable", "Teacher ID không trùng tài khoản Google": "Teacher ID does not match Google account", "Lỗi đồng bộ Firebase": "Firebase sync error", "Không tải được dữ liệu Firebase": "Could not load Firebase data",
    "Tìm nội dung...": "Search content...", "Thông báo": "Notifications", "MONIKA LITERATURE CLUB · ADMIN STUDIO": "MONIKA LITERATURE CLUB · ADMIN STUDIO", "Xin chào, ": "Welcome, ", "Không gian sáng tạo của bạn": "Your creative space", "Không gian của bạn": "Your workspace", "Một cái nhìn nhanh về thư viện nội dung hiện tại.": "A quick look at your content library.", "Tùy chỉnh không gian ↗": "Customize workspace ↗", "Tổng bài học": "Total lessons", "Tổng văn mẫu": "Total essays", "Tổng bài tập": "Total exercises", "Kho kiến thức AI": "AI knowledge base", "đang xuất bản": "published", "Hoạt động gần đây": "Recent activity", "nội dung trong thư viện": "items in your library", "Quản lý nội dung": "Manage content", "Chưa có hoạt động nào.": "No recent activity yet.", "Hãy tạo nội dung đầu tiên của bạn nhé!": "Create your first item to get started!", "Góc hình ảnh": "Image gallery", "Thêm ảnh bìa cho không gian": "Add a cover image", "Thêm ảnh +": "Add image +", "Ảnh chào mừng": "Welcome artwork", "Tùy chỉnh trong Cài đặt": "Customize in Settings", "Ảnh đại diện": "Profile picture", "Hồ sơ quản trị": "Admin profile", "Ảnh của bạn": "Your image", "Nhấn để tải ảnh lên": "Click to upload",
    "Tạo bài học": "Create lessons", "Quản lý bài học theo học kỳ, sắp xếp thứ tự và kiểm soát trạng thái xuất bản.": "Organize lessons by semester, set their order, and manage publishing status.", "Quản lý bài học": "Manage lessons", "Quản lý văn mẫu": "Manage essays", "Quản lý bài tập": "Manage exercises", "Quản lý người dùng": "Manage users", "Thêm bài học": "Add lesson", "Thêm bài văn": "Add essay", "Thêm bộ bài tập": "Add exercise set", "Thêm mục kiến thức": "Add knowledge item", "Tìm bài học...": "Search lessons...", "Tìm bài văn...": "Search essays...", "Tìm bộ bài tập...": "Search exercise sets...", "Tìm mục kiến thức...": "Search knowledge...", "Tìm tên hoặc email...": "Search name or email...", "Tất cả trạng thái": "All statuses", "Đang xuất bản": "Published", "Bản nháp": "Draft", "Đã lưu trữ": "Archived", "bài học": "lessons", "bài văn": "essays", "bộ bài tập": "exercise sets", "mục kiến thức": "knowledge items", "Hiển thị ": "Showing ", " trên ": " of ", "Không tìm thấy nội dung": "No content found", "Thư viện còn trống": "Your library is empty", "Thử từ khóa khác hoặc đổi bộ lọc để tìm nội dung.": "Try another search or change the filters.", "Tạo mục đầu tiên, điền thông tin chi tiết và thêm ảnh minh họa nếu muốn.": "Create your first item, add details, and optionally upload an image.", "Chưa có mô tả": "No description", "Chưa phân loại": "Uncategorized", "Chưa chọn": "Not selected", "Chưa liên kết": "Not linked", "Chưa thêm nguồn": "No source added", "Học kỳ": "Semester", "Thứ tự": "Order", "Thể loại · độ khó": "Genre · difficulty", "Loại câu hỏi · số câu": "Question type · count", "Chủ đề": "Topic", "Nội dung": "Content", "Trạng thái": "Status", "Cập nhật": "Updated", "Trạng thái duyệt": "Review status", "Bài học liên kết": "Linked lesson", "Nguồn tài liệu": "Source", "Thứ tự bài học": "Lesson order", "Số nhỏ hơn sẽ hiển thị trước.": "Lower numbers appear first.", "Nhận biết": "Remember", "Thông hiểu": "Understand", "Vận dụng": "Apply", "Vận dụng cao": "Advanced application", "Cơ bản": "Basic", "Trung bình": "Intermediate", "Nâng cao": "Advanced",
    "Phân tích thơ": "Poetry analysis", "Phân tích tác phẩm văn học": "Literary work analysis", "Nghị luận xã hội": "Social argument", "Kể lại trải nghiệm": "Personal narrative", "Phân tích nhân vật": "Character analysis", "Cảm nhận văn học": "Literary response", "Kiến thức Ngữ văn 8": "Grade 8 literature", "Phương pháp phân tích thơ": "Poetry analysis methods", "Phương pháp viết nghị luận": "Argument writing methods", "Kiến thức tiếng Việt": "Vietnamese language", "Hướng dẫn đọc hiểu": "Reading comprehension guide", "Khác": "Other", "Trắc nghiệm": "Multiple choice", "Tự luận": "Written response", "Kết hợp": "Mixed",
    "Thêm người dùng": "Add user", "tài khoản": "accounts", "đang hoạt động": "active", "đã khóa": "locked", "Thành viên": "Member", "Vai trò": "Role", "Hoạt động học tập": "Learning activity", "Ngày thêm": "Date added", "Chưa có dữ liệu tiến độ": "No learning activity data", "Admin": "Admin", "Student": "Student", "Đang hoạt động": "Active", "Đã khóa": "Locked", "Xem hoạt động": "View activity", "Chưa có thành viên": "No members yet", "Thêm thành viên vào danh sách. Vai trò và quyền truy cập có thể được quản lý tại đây.": "Add members here to manage their roles and access.", "Không tìm thấy người dùng": "No users found", "Thử tìm bằng tên hoặc email khác.": "Try another name or email.",
    "Cài đặt website": "Website settings", "Quản lý hồ sơ quản trị, ID giáo viên và các học kỳ.": "Manage the admin profile, teacher ID, and semesters.", "Lưu thay đổi": "Save changes", "Thông tin website": "Website details", "Tùy chỉnh tên câu lạc bộ và lời chào hiển thị trên Dashboard.": "Customize the club name and Dashboard greeting.", "Tên website": "Website name", "Tên quản trị viên": "Administrator name", "Lời chào của Monika": "Monika's greeting", "ID giáo viên": "Teacher ID", "Nhập Firebase Auth UID của cô giáo. ID này dùng làm không gian lưu nội dung và phải trùng với tài khoản Google đã kết nối.": "Enter the teacher's Firebase Auth UID. It identifies the content space and must match the connected Google account.", "Teacher ID / Firebase Auth UID": "Teacher ID / Firebase Auth UID", "ID không tự xác thực tài khoản. Firestore chỉ cho phép đồng bộ khi UID đã đăng nhập trùng ID này.": "The ID alone does not authenticate anyone. Firestore sync requires it to match the signed-in UID.", "Nhập các học kỳ, ngăn cách bằng dấu phẩy. Danh sách được dùng trong bài học và bài tập.": "Enter semesters separated by commas. They will appear in lessons and exercises.", "Danh sách học kỳ": "Semester list", "Ảnh đại diện Admin": "Admin profile picture", "Đây là hình ảnh duy nhất có thể thay đổi trong giao diện quản trị.": "This is the only image you can change in the admin panel.", "Thay đổi ảnh đại diện": "Change profile picture", "Sao lưu dữ liệu": "Back up data", "Tải bản sao lưu JSON về máy trước khi chuyển thiết bị.": "Download a JSON backup before changing devices.", "Xuất bản sao lưu JSON": "Export JSON backup", "Xóa dữ liệu cục bộ": "Clear local data", "Đồng bộ Firebase": "Firebase sync", "Đăng nhập bằng Google, rồi nhập UID tương ứng để đồng bộ an toàn lên Firestore.": "Sign in with Google and use its UID to securely sync with Firestore.", "Học kỳ 1": "Semester 1", "Học kỳ 2": "Semester 2",
    "Thêm bài học mới": "Add a lesson", "Tên bài học": "Lesson title", "Mô tả bài học": "Lesson description", "Mô tả ngắn": "Short description", "Nội dung chi tiết": "Full content", "Trạng thái xuất bản": "Publishing status", "Bản nháp": "Draft", "Xuất bản": "Publish", "Lưu trữ": "Archive", "Ảnh bìa / ảnh minh họa": "Cover / illustration", "Thêm ảnh cho nội dung": "Add an image", "Chọn hoặc kéo ảnh vào đây · tối đa 1 MB": "Choose or drop an image · max 1 MB", "Ô ảnh của bạn": "Your image slot", "Ảnh minh họa giúp nội dung dễ nhận biết và sinh động hơn.": "An illustration makes content easier to recognize and more engaging.", "Học kỳ · thứ tự": "Semester · order", "ID giáo viên không trùng tài khoản Google": "Teacher ID does not match Google account", "Không kết nối được Firestore. Dữ liệu vẫn được giữ trên thiết bị.": "Could not connect to Firestore. Your data remains on this device.", "Firestore từ chối quyền. Hãy kiểm tra Rules và Teacher ID.": "Firestore denied access. Check the security rules and Teacher ID.", "Firebase SDK could not be loaded.": "Firebase SDK could not be loaded.",
    "Thể loại bài văn": "Essay genre", "Độ khó": "Difficulty", "Liên kết bài học": "Linked lesson", "Mở bài": "Introduction", "Thân bài": "Body", "Kết bài": "Conclusion", "Dàn ý chi tiết": "Detailed outline", "Phân tích từng đoạn": "Paragraph analysis", "Dạng câu hỏi": "Question format", "Câu hỏi": "Questions", "Câu hỏi 1": "Question 1", "Nội dung câu hỏi *": "Question prompt *", "Đáp án A": "Answer A", "Đáp án B": "Answer B", "Đáp án C": "Answer C", "Đáp án D": "Answer D", "Đáp án đúng": "Correct answer", "Lời giải thích / gợi ý chấm": "Explanation / grading notes", "Thêm câu": "Add question", "Xóa câu hỏi": "Remove question", "Mô tả bộ bài tập": "Exercise set description", "Chủ đề kiến thức": "Knowledge topic", "Nguồn tài liệu": "Source material", "Tóm tắt kiến thức": "Knowledge summary", "Nội dung kiến thức": "Knowledge content", "Kiểm duyệt trước khi dùng với AI": "Review before using with AI", "Monika AI chỉ nên sử dụng mục kiến thức đã được Admin xuất bản.": "Monika AI should only use knowledge published by an Admin.", "Tên bộ bài tập *": "Exercise set name *", "Tên mục kiến thức *": "Knowledge item name *", "Tên bài văn *": "Essay title *", "Tên bài học *": "Lesson title *", "Dùng UID đang đăng nhập": "Use signed-in UID", "Đã điền UID của tài khoản Google hiện tại.": "Filled in the current Google account UID.", "Hãy đăng nhập Google trước để lấy Teacher ID chính xác.": "Sign in with Google first to get the correct Teacher ID.", "Đã khóa": "Locked", "Đang hoạt động": "Active", "Đã mở khóa tài khoản.": "Account unlocked.", "Đã khóa tài khoản.": "Account locked.", "Chưa có dữ liệu tiến độ học tập cho tài khoản này.": "No learning activity data is available for this account.", "Đã thêm người dùng.": "User added.", "Đã cập nhật người dùng.": "User updated.", "Đã xóa người dùng.": "User deleted.", "Không đủ bộ nhớ để lưu. Hãy thử ảnh có dung lượng nhỏ hơn.": "Not enough browser storage. Try a smaller image.", "Ảnh vượt quá 1 MB. Hãy chọn ảnh nhẹ hơn.": "Image exceeds 1 MB. Choose a smaller image.", "Không tải được ảnh lên Firebase Storage. Ảnh vẫn được lưu trên thiết bị này.": "Could not upload the image to Firebase Storage. It remains on this device.", "Lỗi đồng bộ Firebase": "Firebase sync error", "Đã lưu cài đặt không gian.": "Workspace settings saved.", "Đã cập nhật nội dung.": "Content updated.", "Đã xóa nội dung.": "Content deleted.", "Đã tải xuống bản sao lưu.": "Backup downloaded.", "Không thể đọc ảnh này.": "Could not read this image.", "Vui lòng chọn tệp hình ảnh.": "Please choose an image file."
  },
  ja: {
    "Không gian quản trị": "管理ワークスペース", "KHÔNG GIAN LÀM VIỆC": "ワークスペース", "THƯ VIỆN NỘI DUNG": "コンテンツライブラリ", "HỆ THỐNG": "システム",
    "Tổng quan": "ダッシュボード", "Bài học": "レッスン", "Văn mẫu": "作文サンプル", "Bài tập": "練習問題", "Kiến thức Monika AI": "Monika AI ナレッジ", "Người dùng": "ユーザー", "Cài đặt": "設定",
    "Quản trị viên": "管理者", "Chỉ lưu trên thiết bị": "この端末に保存", "Đã kết nối Firebase": "Firebase に接続済み", "Đã đồng bộ Firebase": "Firebase と同期済み", "Đang tải dữ liệu từ Firebase...": "Firebase からデータを読み込み中...", "Đăng nhập Google": "Google でログイン", "Đăng xuất": "ログアウト", "Kết nối Firebase": "Firebase に接続", "Firebase chưa tải được": "Firebase を読み込めません", "Teacher ID không trùng tài khoản Google": "教師 ID と Google アカウントが一致しません", "Lỗi đồng bộ Firebase": "Firebase 同期エラー", "Không tải được dữ liệu Firebase": "Firebase データを読み込めません",
    "Tìm nội dung...": "コンテンツを検索...", "Thông báo": "通知", "Không gian sáng tạo của bạn": "あなたのクリエイティブスペース", "Không gian của bạn": "あなたのワークスペース", "Một cái nhìn nhanh về thư viện nội dung hiện tại.": "コンテンツライブラリの概要です。", "Tùy chỉnh không gian ↗": "ワークスペースを設定 ↗", "Tổng bài học": "レッスン数", "Tổng văn mẫu": "作文サンプル数", "Tổng bài tập": "練習問題数", "Kho kiến thức AI": "AI ナレッジ", "đang xuất bản": "公開中", "Hoạt động gần đây": "最近のアクティビティ", "nội dung trong thư viện": "件のコンテンツ", "Quản lý nội dung": "コンテンツ管理", "Chưa có hoạt động nào.": "まだアクティビティはありません。", "Hãy tạo nội dung đầu tiên của bạn nhé!": "最初のコンテンツを作成しましょう。", "Góc hình ảnh": "画像ギャラリー", "Thêm ảnh bìa cho không gian": "カバー画像を追加", "Thêm ảnh +": "画像を追加 +", "Ảnh chào mừng": "ウェルカム画像", "Tùy chỉnh trong Cài đặt": "設定で変更", "Ảnh đại diện": "プロフィール画像", "Hồ sơ quản trị": "管理者プロフィール", "Ảnh của bạn": "あなたの画像", "Nhấn để tải ảnh lên": "クリックしてアップロード",
    "Quản lý bài học theo học kỳ, sắp xếp thứ tự và kiểm soát trạng thái xuất bản.": "学期ごとにレッスンを整理し、順序と公開状態を管理します。", "Quản lý bài học": "レッスン管理", "Quản lý văn mẫu": "作文サンプル管理", "Quản lý bài tập": "練習問題管理", "Quản lý người dùng": "ユーザー管理", "Thêm bài học": "レッスンを追加", "Thêm bài văn": "作文を追加", "Thêm bộ bài tập": "練習問題セットを追加", "Thêm mục kiến thức": "ナレッジを追加", "Tìm bài học...": "レッスンを検索...", "Tìm bài văn...": "作文を検索...", "Tìm bộ bài tập...": "練習問題を検索...", "Tìm mục kiến thức...": "ナレッジを検索...", "Tìm tên hoặc email...": "名前またはメールを検索...", "Tất cả trạng thái": "すべての状態", "Đang xuất bản": "公開中", "Bản nháp": "下書き", "Đã lưu trữ": "アーカイブ", "bài học": "レッスン", "bài văn": "作文", "bộ bài tập": "練習問題セット", "mục kiến thức": "ナレッジ項目", "Không tìm thấy nội dung": "コンテンツが見つかりません", "Thư viện còn trống": "ライブラリは空です", "Thử từ khóa khác hoặc đổi bộ lọc để tìm nội dung.": "別のキーワードまたはフィルターをお試しください。", "Chưa có mô tả": "説明なし", "Chưa phân loại": "未分類", "Chưa chọn": "未選択", "Chưa liên kết": "未リンク", "Chưa thêm nguồn": "出典なし", "Học kỳ": "学期", "Thứ tự": "順序", "Thể loại · độ khó": "ジャンル・難易度", "Loại câu hỏi · số câu": "問題形式・問題数", "Chủ đề": "トピック", "Nội dung": "コンテンツ", "Trạng thái": "状態", "Cập nhật": "更新日", "Trạng thái duyệt": "審査状態", "Bài học liên kết": "関連レッスン", "Nguồn tài liệu": "資料の出典", "Thứ tự bài học": "レッスン順", "Số nhỏ hơn sẽ hiển thị trước.": "小さい番号が先に表示されます。", "Nhận biết": "知識・理解", "Thông hiểu": "理解", "Vận dụng": "応用", "Vận dụng cao": "発展応用", "Cơ bản": "初級", "Trung bình": "中級", "Nâng cao": "上級",
    "Phân tích thơ": "詩の分析", "Phân tích tác phẩm văn học": "文学作品の分析", "Nghị luận xã hội": "社会論説", "Kể lại trải nghiệm": "体験談", "Phân tích nhân vật": "人物分析", "Cảm nhận văn học": "文学の感想", "Kiến thức Ngữ văn 8": "中学2年の国語", "Phương pháp phân tích thơ": "詩の分析方法", "Phương pháp viết nghị luận": "論説文の書き方", "Kiến thức tiếng Việt": "ベトナム語", "Hướng dẫn đọc hiểu": "読解ガイド", "Khác": "その他", "Trắc nghiệm": "選択問題", "Tự luận": "記述問題", "Kết hợp": "混合",
    "Thêm người dùng": "ユーザーを追加", "Thành viên": "メンバー", "Vai trò": "役割", "Hoạt động học tập": "学習アクティビティ", "Ngày thêm": "追加日", "Chưa có dữ liệu tiến độ": "学習データはありません", "Đang hoạt động": "有効", "Đã khóa": "ロック中", "Xem hoạt động": "アクティビティを見る", "Chưa có thành viên": "メンバーはいません", "Không tìm thấy người dùng": "ユーザーが見つかりません", "Thử tìm bằng tên hoặc email khác.": "別の名前またはメールで検索してください。",
    "Cài đặt website": "ウェブサイト設定", "Quản lý hồ sơ quản trị, ID giáo viên và các học kỳ.": "管理者プロフィール、教師 ID、学期を管理します。", "Lưu thay đổi": "変更を保存", "Thông tin website": "ウェブサイト情報", "Tùy chỉnh tên câu lạc bộ và lời chào hiển thị trên Dashboard.": "クラブ名とダッシュボードの挨拶を設定します。", "Tên website": "ウェブサイト名", "Tên quản trị viên": "管理者名", "Lời chào của Monika": "Monika の挨拶", "ID giáo viên": "教師 ID", "Nhập Firebase Auth UID của cô giáo. ID này dùng làm không gian lưu nội dung và phải trùng với tài khoản Google đã kết nối.": "教師の Firebase Auth UID を入力してください。接続した Google アカウントと一致する必要があります。", "Teacher ID / Firebase Auth UID": "教師 ID / Firebase Auth UID", "ID không tự xác thực tài khoản. Firestore chỉ cho phép đồng bộ khi UID đã đăng nhập trùng ID này.": "ID だけでは認証されません。ログイン UID と一致した場合のみ Firestore と同期します。", "Nhập các học kỳ, ngăn cách bằng dấu phẩy. Danh sách được dùng trong bài học và bài tập.": "学期名をカンマ区切りで入力します。レッスンと練習問題で使用します。", "Danh sách học kỳ": "学期リスト", "Ảnh đại diện Admin": "管理者プロフィール画像", "Đây là hình ảnh duy nhất có thể thay đổi trong giao diện quản trị.": "管理画面で変更できる画像はプロフィール画像のみです。", "Thay đổi ảnh đại diện": "プロフィール画像を変更", "Sao lưu dữ liệu": "データのバックアップ", "Tải bản sao lưu JSON về máy trước khi chuyển thiết bị.": "端末を変更する前に JSON バックアップをダウンロードしてください。", "Xuất bản sao lưu JSON": "JSON バックアップをエクスポート", "Xóa dữ liệu cục bộ": "この端末のデータを削除", "Đồng bộ Firebase": "Firebase 同期", "Đăng nhập bằng Google, rồi nhập UID tương ứng để đồng bộ an toàn lên Firestore.": "Google でログインし、対応する UID を使って Firestore と同期します。", "Học kỳ 1": "第1学期", "Học kỳ 2": "第2学期",
    "Tên bài học": "レッスン名", "Mô tả bài học": "レッスンの説明", "Mô tả ngắn": "短い説明", "Nội dung chi tiết": "詳細", "Trạng thái xuất bản": "公開状態", "Xuất bản": "公開", "Lưu trữ": "アーカイブ", "Ảnh bìa / ảnh minh họa": "カバー / イラスト", "Thêm ảnh cho nội dung": "画像を追加", "Ô ảnh của bạn": "画像エリア", "Ảnh minh họa giúp nội dung dễ nhận biết và sinh động hơn.": "イラストを追加すると内容がより分かりやすくなります。", "ID giáo viên không trùng tài khoản Google": "教師 ID が Google アカウントと一致しません", "Không kết nối được Firestore. Dữ liệu vẫn được giữ trên thiết bị.": "Firestore に接続できません。データは端末に保存されています。", "Firestore từ chối quyền. Hãy kiểm tra Rules và Teacher ID.": "Firestore が拒否しました。Rules と教師 ID を確認してください。",
    "Thể loại bài văn": "作文のジャンル", "Độ khó": "難易度", "Liên kết bài học": "関連レッスン", "Mở bài": "導入", "Thân bài": "本文", "Kết bài": "結論", "Dàn ý chi tiết": "詳細なアウトライン", "Phân tích từng đoạn": "段落ごとの分析", "Dạng câu hỏi": "問題形式", "Câu hỏi": "問題", "Câu hỏi 1": "問題 1", "Nội dung câu hỏi *": "問題文 *", "Đáp án A": "選択肢 A", "Đáp án B": "選択肢 B", "Đáp án C": "選択肢 C", "Đáp án D": "選択肢 D", "Đáp án đúng": "正解", "Lời giải thích / gợi ý chấm": "解説 / 採点メモ", "Thêm câu": "問題を追加", "Xóa câu hỏi": "問題を削除", "Mô tả bộ bài tập": "練習問題の説明", "Chủ đề kiến thức": "ナレッジのトピック", "Nguồn tài liệu": "資料の出典", "Tóm tắt kiến thức": "ナレッジの要約", "Nội dung kiến thức": "ナレッジの内容", "Kiểm duyệt trước khi dùng với AI": "AI 利用前に確認", "Monika AI chỉ nên sử dụng mục kiến thức đã được Admin xuất bản.": "Monika AI は管理者が公開したナレッジのみを使用してください。", "Dùng UID đang đăng nhập": "ログイン中の UID を使用", "Đã điền UID của tài khoản Google hiện tại.": "現在の Google アカウントの UID を入力しました。", "Hãy đăng nhập Google trước để lấy Teacher ID chính xác.": "正しい教師 ID を取得するには、先に Google でログインしてください。", "Đã mở khóa tài khoản.": "アカウントのロックを解除しました。", "Đã khóa tài khoản.": "アカウントをロックしました。", "Chưa có dữ liệu tiến độ học tập cho tài khoản này.": "このアカウントの学習データはありません。", "Đã thêm người dùng.": "ユーザーを追加しました。", "Đã cập nhật người dùng.": "ユーザーを更新しました。", "Đã xóa người dùng.": "ユーザーを削除しました。", "Ảnh vượt quá 1 MB. Hãy chọn ảnh nhẹ hơn.": "画像が 1 MB を超えています。小さい画像を選んでください。", "Không tải được ảnh lên Firebase Storage. Ảnh vẫn được lưu trên thiết bị này.": "Firebase Storage に画像をアップロードできません。この端末には保存されています。", "Đã lưu cài đặt không gian.": "ワークスペース設定を保存しました。", "Đã cập nhật nội dung.": "コンテンツを更新しました。", "Đã xóa nội dung.": "コンテンツを削除しました。", "Đã tải xuống bản sao lưu.": "バックアップをダウンロードしました。", "Không thể đọc ảnh này.": "この画像を読み込めません。", "Vui lòng chọn tệp hình ảnh.": "画像ファイルを選択してください。"
  }
};
Object.assign(translations.en, {
  "Tạo bài văn theo thể loại, liên kết bài học và biên tập từng phần rõ ràng.": "Create essays by genre, link them to lessons, and edit each section separately.",
  "Tạo bộ câu hỏi trắc nghiệm hoặc tự luận, kèm đáp án, lời giải và mức độ.": "Build multiple-choice or written question sets with answers, explanations, and difficulty levels.",
  "Chỉ nội dung đã xuất bản mới được đánh dấu sẵn sàng làm nguồn kiến thức cho Monika AI.": "Only published items are marked as ready for Monika AI's knowledge base.",
  "Quản lý tài khoản, vai trò Admin hoặc Student và trạng thái truy cập.": "Manage accounts, Admin or Student roles, and access status.",
  "Tạo mục đầu tiên và thêm ảnh minh họa riêng để thư viện của bạn thật nổi bật.": "Create your first item and add an illustration to make your library stand out.",
  "Nội dung đã xuất bản": "Published content", "Đã đăng": "Published", "Vừa tạo": "Just created", "Thao tác": "Actions",
  "Tên bài văn": "Essay title", "Tên bài tập": "Exercise title", "Tên mục kiến thức": "Knowledge item title",
  "Chủ đề / lớp học": "Topic / class", "Ví dụ: Ngữ văn 8": "For example: Grade 8 Literature", "Ví dụ: Truyện Kiều – vẻ đẹp của Thúy Kiều": "For example: The Tale of Kieu — Thuy Kieu's beauty",
  "Mục tiêu và nội dung chính của bài học...": "Lesson goals and key content...", "Soạn nội dung bài học...": "Write the lesson content...",
  "Giới thiệu đề bài và hướng triển khai...": "Introduce the prompt and suggested approach...", "Viết phần mở bài...": "Write the introduction...", "Viết các luận điểm và phân tích chính...": "Write the main points and analysis...", "Viết phần kết bài...": "Write the conclusion...", "Ghi chú phân tích và nghệ thuật...": "Analysis and literary technique notes...",
  "I. Mở bài": "I. Introduction", "II. Thân bài": "II. Body", "III. Kết bài": "III. Conclusion", "Nhập câu hỏi...": "Enter a question...", "Lựa chọn A": "Choice A", "Lựa chọn B": "Choice B", "Lựa chọn C": "Choice C", "Lựa chọn D": "Choice D", "Giải thích đáp án hoặc hướng dẫn chấm...": "Explain the answer or grading guide...", "Mục tiêu hoặc hướng dẫn làm bài...": "Goals or instructions...",
  "Tên website": "Website name", "Tên quản trị viên": "Administrator name", "Lời chào của Monika": "Monika's greeting", "Dùng UID đang đăng nhập": "Use signed-in UID", "Danh sách học kỳ": "Semester list", "Teacher ID / Firebase Auth UID": "Teacher ID / Firebase Auth UID", "Thành viên": "Member", "Vai trò": "Role", "Trạng thái tài khoản": "Account status", "Địa chỉ email *": "Email address *", "Họ và tên *": "Full name *", "Đang hoạt động": "Active", "Đã khóa": "Locked",
  "No content found": "No content found", "Bạn đang xem phiên bản quản trị.": "You are viewing the admin panel.",
  "Hãy thêm ít nhất một câu hỏi cho bộ bài tập.": "Add at least one question to this exercise set.", "Bộ bài tập cần tối thiểu một câu hỏi.": "An exercise set needs at least one question.",
  "Hãy thêm tên và mô tả rõ ràng.": "Add a clear title and description.", "Đã điền UID của tài khoản Google hiện tại.": "Filled in the current Google account UID.", "Hãy đăng nhập Google trước để lấy Teacher ID chính xác.": "Sign in with Google first to get the correct Teacher ID."
});
Object.assign(translations.ja, {
  "Tạo bài văn theo thể loại, liên kết bài học và biên tập từng phần rõ ràng.": "ジャンルごとに作文を作成し、レッスンと連携して各段落を編集します。",
  "Tạo bộ câu hỏi trắc nghiệm hoặc tự luận, kèm đáp án, lời giải và mức độ.": "選択式または記述式の問題セットを作成し、解答・解説・難易度を設定します。",
  "Chỉ nội dung đã xuất bản mới được đánh dấu sẵn sàng làm nguồn kiến thức cho Monika AI.": "公開済みの項目のみ Monika AI のナレッジとして利用できます。",
  "Quản lý tài khoản, vai trò Admin hoặc Student và trạng thái truy cập.": "アカウント、Admin / Student の役割、アクセス状態を管理します。",
  "Tạo mục đầu tiên và thêm ảnh minh họa riêng để thư viện của bạn thật nổi bật.": "最初の項目を作成し、イラストを追加してライブラリを充実させましょう。",
  "Nội dung đã xuất bản": "公開済みコンテンツ", "Đã đăng": "公開済み", "Vừa tạo": "作成したばかり", "Thao tác": "操作",
  "Tên bài văn": "作文タイトル", "Tên bài tập": "練習問題タイトル", "Tên mục kiến thức": "ナレッジ項目名",
  "Chủ đề / lớp học": "トピック / クラス", "Ví dụ: Ngữ văn 8": "例：中学2年の国語", "Ví dụ: Truyện Kiều – vẻ đẹp của Thúy Kiều": "例：キエウ物語 — トゥイ・キエウの美しさ",
  "Mục tiêu và nội dung chính của bài học...": "レッスンの目標と主な内容...", "Soạn nội dung bài học...": "レッスン内容を入力...",
  "Giới thiệu đề bài và hướng triển khai...": "課題と進め方の概要...", "Viết phần mở bài...": "導入を書いてください...", "Viết các luận điểm và phân tích chính...": "主な論点と分析を書いてください...", "Viết phần kết bài...": "結論を書いてください...", "Ghi chú phân tích và nghệ thuật...": "分析と表現技法のメモ...",
  "I. Mở bài": "I. 導入", "II. Thân bài": "II. 本文", "III. Kết bài": "III. 結論", "Nhập câu hỏi...": "問題を入力...", "Lựa chọn A": "選択肢 A", "Lựa chọn B": "選択肢 B", "Lựa chọn C": "選択肢 C", "Lựa chọn D": "選択肢 D", "Giải thích đáp án hoặc hướng dẫn chấm...": "解説または採点ガイド...", "Mục tiêu hoặc hướng dẫn làm bài...": "目標または解答手順...",
  "Tên website": "ウェブサイト名", "Tên quản trị viên": "管理者名", "Lời chào của Monika": "Monika の挨拶", "Dùng UID đang đăng nhập": "ログイン中の UID を使用", "Danh sách học kỳ": "学期リスト", "Thành viên": "メンバー", "Vai trò": "役割", "Trạng thái tài khoản": "アカウント状態", "Địa chỉ email *": "メールアドレス *", "Họ và tên *": "氏名 *", "Đang hoạt động": "有効", "Đã khóa": "ロック中",
  "Bạn đang xem phiên bản quản trị.": "管理画面を表示しています。", "Hãy thêm ít nhất một câu hỏi cho bộ bài tập.": "練習問題セットに問題を1つ以上追加してください。", "Bộ bài tập cần tối thiểu một câu hỏi.": "練習問題セットには問題が1つ以上必要です。"
});
Object.assign(translations.en, {
  "Ảnh gốc vượt quá 10 MB. Hãy chọn ảnh nhỏ hơn.": "The original image exceeds 10 MB. Choose a smaller image.",
  "Nội dung quá lớn để lưu an toàn trong Firestore. Hãy giảm dung lượng ảnh hoặc nội dung.": "This item is too large to save safely in Firestore. Reduce the image or text size.",
  "Trình duyệt không hỗ trợ nén ảnh.": "This browser does not support image compression.",
  "Không thể nén ảnh đủ nhỏ để lưu an toàn trong Firestore.": "The image could not be compressed enough to fit safely in Firestore."
});
Object.assign(translations.ja, {
  "Ảnh gốc vượt quá 10 MB. Hãy chọn ảnh nhỏ hơn.": "元の画像が 10 MB を超えています。小さい画像を選んでください。",
  "Nội dung quá lớn để lưu an toàn trong Firestore. Hãy giảm dung lượng ảnh hoặc nội dung.": "Firestore に安全に保存するには大きすぎます。画像または本文を小さくしてください。",
  "Trình duyệt không hỗ trợ nén ảnh.": "このブラウザーは画像圧縮に対応していません。",
  "Không thể nén ảnh đủ nhỏ để lưu an toàn trong Firestore.": "Firestore に保存できるサイズまで画像を圧縮できませんでした。"
});
const originalTextNodes = new WeakMap();
Object.assign(translations.ja, {
  "Ngôn ngữ": "言語", "“Mỗi trang sách mở ra một thế giới mới.”": "「本を一ページ開けば、新しい世界が広がる。」", "◉ Xem trước": "◉ プレビュー", "XEM TRƯỚC · BẢN XEM CỦA HỌC SINH": "プレビュー · 生徒向け表示",
  "Tin nhắn học sinh": "生徒からのメッセージ", "Trao đổi riêng với học sinh trong tài khoản Monika.": "Monikaの生徒と個別にやり取りします。", "Chưa có tin nhắn nào.": "メッセージはまだありません。", "Tin nhắn riêng từ học sinh sẽ xuất hiện tại đây.": "生徒からの個別メッセージがここに表示されます。", "Trao đổi bài học": "レッスンについての相談", "Học sinh": "生徒", "Cô giáo": "先生", "Trả lời học sinh…": "生徒に返信…", "Gửi trả lời": "返信を送信", "Đang tải tin nhắn…": "メッセージを読み込み中…", "Đã gửi trả lời.": "返信を送信しました。", "Không gửi được trả lời. Hãy kiểm tra Firestore Rules.": "返信できませんでした。Firestore Rulesを確認してください。", "Không tải được tin nhắn.": "メッセージを読み込めません。", "Hãy triển khai Firestore Rules mới và kiểm tra quyền Admin.": "Firestore Rulesを更新し、管理者権限を確認してください。", "Chưa có email hồ sơ": "プロフィールのメールなし"
});
Object.assign(translations.en, {
  "“Mỗi trang sách mở ra một thế giới mới.”": "“Every book opens a new world.”", "◉ Xem trước": "◉ Preview", "XEM TRƯỚC · BẢN XEM CỦA HỌC SINH": "PREVIEW · STUDENT VIEW",
  "Tin nhắn riêng từ học sinh sẽ xuất hiện tại đây.": "Private messages from students will appear here.", "Trao đổi bài học": "Lesson question", "Không tải được tin nhắn.": "Could not load messages.", "Hãy triển khai Firestore Rules mới và kiểm tra quyền Admin.": "Deploy the updated Firestore Rules and check Admin access."
});
const originalAttributes = new WeakMap();

function tr(value) {
  if (translations[language]?.[value]) return translations[language][value];
  const source = Object.keys(translations.en).find(function (key) { return translations.en[key] === value; }) ||
    Object.keys(translations.ja).find(function (key) { return translations.ja[key] === value; });
  return source ? (translations[language]?.[source] || source) : value;
}
function applyLanguage(nextLanguage) {
  language = translations[nextLanguage] ? nextLanguage : "vi";
  localStorage.setItem("monika-studio-language", language);
  localStorage.setItem("monika-language", language);
  document.documentElement.lang = language === "ja" ? "ja" : language;
  if (typeof currentPage !== "undefined") {
    const pageTitle = pageInfo[currentPage]?.title || (currentPage === "users" ? "Người dùng" : "Cài đặt");
    document.title = tr(pageTitle) + " · Monika Studio";
  }
  const selector = document.getElementById("languageSelect");
  if (selector) selector.value = language;
  window.dispatchEvent(new CustomEvent("monika-language-changed", { detail: { language } }));
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (!originalTextNodes.has(node)) originalTextNodes.set(node, node.nodeValue);
    const raw = originalTextNodes.get(node);
    const trimmed = raw.trim();
    if (!trimmed) continue;
    let translated = tr(trimmed);
    if (language !== "vi" && trimmed.startsWith("Xin chào, ")) translated = (language === "en" ? "Welcome, " : "こんにちは、") + trimmed.slice("Xin chào, ".length);
    const nextValue = translated === trimmed ? raw : raw.replace(trimmed, translated);
    if (node.nodeValue !== nextValue) node.nodeValue = nextValue;
  }
  document.querySelectorAll("[placeholder], [aria-label]").forEach(function (element) {
    let original = originalAttributes.get(element);
    if (!original) { original = {}; originalAttributes.set(element, original); }
    ["placeholder", "aria-label"].forEach(function (attr) {
      if (!element.hasAttribute(attr)) return;
      if (!(attr in original)) original[attr] = element.getAttribute(attr);
      element.setAttribute(attr, tr(original[attr]));
    });
  });
}
const state = loadState();
delete state.settings.heroImage;
delete state.settings.logoImage;
const sidebar = document.getElementById("sidebar");
const scrim = document.getElementById("sidebarScrim");
const viewRoot = document.getElementById("viewRoot");
const modalBackdrop = document.getElementById("modalBackdrop");
const editorForm = document.getElementById("editorForm");
let currentPage = "dashboard";
let editing = null;
let toastTimer;

function teacherUid() { return (state.settings.teacherId || "").trim(); }
function canSyncCloud() { return Boolean(firebaseApi && firebaseAuth && isTeacher(signedInUser) && teacherUid() && signedInUser.uid === teacherUid()); }
function setCloudStatus(kind, message) {
  const box = document.getElementById("cloudState");
  box.className = "cloud-state " + kind;
  document.getElementById("cloudStatus").textContent = tr(message);
  const button = document.getElementById("cloudAuthButton");
  button.textContent = signedInUser ? tr("Đăng xuất") : tr(firebaseApi ? "Đăng nhập Google" : "Firebase chưa tải được");
  button.disabled = !firebaseApi;
}

function cloudErrorText(error) {
  if (error?.code === "permission-denied" || error?.code === "firestore/permission-denied") return "Firestore từ chối quyền. Hãy kiểm tra Rules và Teacher ID.";
  if (error?.code === "unavailable") return "Không kết nối được Firestore. Dữ liệu vẫn được giữ trên thiết bị.";
  return "Đồng bộ Firebase thất bại: " + (error?.message || "lỗi không xác định");
}

async function cloudWrite(collectionName, id, data) {
  if (!canSyncCloud()) return;
  const payload = { ...data, teacherId: teacherUid(), syncedAt: firebaseApi.serverTimestamp() };
  try {
    for (const field of ["image", "avatarImage"]) {
      if (typeof payload[field] === "string" && payload[field].startsWith("data:image/") && payload[field].length > 420 * 1024) {
        payload[field] = await compressImageData(payload[field]);
      }
    }
    const estimatedBytes = new Blob([JSON.stringify({ ...payload, syncedAt: null })]).size;
    if (estimatedBytes > 800 * 1024) {
      setCloudStatus("error", "Lá»—i Ä‘á»“ng bá»™ Firebase");
      notify("Nội dung quá lớn để lưu an toàn trong Firestore. Hãy giảm dung lượng ảnh hoặc nội dung.", "error");
      return;
    }
    await firebaseApi.setDoc(firebaseApi.doc(firestore, "teachers", teacherUid(), collectionName, String(id)), payload, { merge: true });
    const publicCollection = { lessons: "publishedLessons", essays: "publishedEssays", exercises: "publishedExercises", knowledge: "publishedKnowledge" }[collectionName];
    if (publicCollection) {
      const publicRef = firebaseApi.doc(firestore, publicCollection, String(id));
      if (data.status === "published") {
        const publicPayload = collectionName === "lessons" ? {
          id: String(id), title: data.title || "", category: data.category || "", summary: data.summary || "",
          body: data.body || "", status: "published",
          image: typeof data.image === "string" && data.image.startsWith("data:image/") ? data.image : "",
          semester: data.semester || "", order: Math.max(1, Math.floor(Number(data.order) || 1)),
          updatedAt: Number(data.updatedAt) || Date.now(), syncedAt: firebaseApi.serverTimestamp()
        } : { ...payload, id: String(id) };
        delete publicPayload.teacherId;
        await firebaseApi.setDoc(publicRef, publicPayload, { merge: true });
      } else await firebaseApi.deleteDoc(publicRef);
    }
    setCloudStatus("connected", "Đã đồng bộ Firebase");
  } catch (error) {
    console.error("Firestore write failed", error);
    setCloudStatus("error", "Lỗi đồng bộ Firebase");
    notify(cloudErrorText(error), "error");
  }
}

async function cloudDelete(collectionName, id) {
  if (!canSyncCloud()) return;
  try {
    await firebaseApi.deleteDoc(firebaseApi.doc(firestore, "teachers", teacherUid(), collectionName, String(id)));
    const publicCollection = { lessons: "publishedLessons", essays: "publishedEssays", exercises: "publishedExercises", knowledge: "publishedKnowledge" }[collectionName];
    if (publicCollection) await firebaseApi.deleteDoc(firebaseApi.doc(firestore, publicCollection, String(id)));
  }
  catch (error) { console.error("Firestore delete failed", error); notify(cloudErrorText(error), "error"); }
}

async function prepareImageForFirestore(dataUrl) {
  if (!dataUrl) return "";
  return dataUrl.startsWith("data:image/") && dataUrl.length > 420 * 1024 ? compressImageData(dataUrl) : dataUrl;
}

async function loadCloudData() {
  if (!canSyncCloud()) {
    setCloudStatus(signedInUser ? "warning" : "local", signedInUser ? "Teacher ID không trùng tài khoản Google" : "Chỉ lưu trên thiết bị");
    return;
  }
  setCloudStatus("loading", "Đang tải dữ liệu từ Firebase...");
  try {
    const keys = Object.keys(pageInfo).filter(function (key) { return pageInfo[key].fields; });
    const snapshots = await Promise.all(keys.map(function (key) { return firebaseApi.getDocs(firebaseApi.collection(firestore, "teachers", teacherUid(), key)); }));
    keys.forEach(function (key, index) {
      const localById = new Map(state.items[key].map(function (item) { return [item.id, item]; }));
      const remoteItems = snapshots[index].docs.map(function (entry) {
        const remote = entry.data();
        const local = localById.get(entry.id);
        const remoteImage = typeof remote.image === "string" && remote.image.startsWith("data:image/") ? remote.image : "";
        return { ...remote, id: entry.id, image: local?.image?.startsWith("data:image/") ? local.image : (remoteImage || "") };
      });
      const remoteIds = new Set(remoteItems.map(function (item) { return item.id; }));
      const localOnly = state.items[key].filter(function (item) { return !remoteIds.has(item.id); });
      state.items[key] = remoteItems.concat(localOnly);
      localOnly.forEach(function (item) { void cloudWrite(key, item.id, item); });
      remoteItems.forEach(function (item) { void cloudWrite(key, item.id, item); });
    });
    const usersSnapshot = await firebaseApi.getDocs(firebaseApi.collection(firestore, "users"));
    state.users = usersSnapshot.docs.map(function (entry) {
      const profile = entry.data();
      const admin = String(profile.email || "").toLowerCase() === "nguyencongvinh123213@gmail.com";
      return { ...profile, id: entry.id, name: profile.displayName || "Học sinh", role: admin ? "Admin" : "Student", active: !profile.locked };
    });
    const settingsRef = firebaseApi.doc(firestore, "teachers", teacherUid(), "metadata", "settings");
    const settingsSnapshot = await firebaseApi.getDoc(settingsRef);
    if (settingsSnapshot.exists()) {
      const remoteSettings = settingsSnapshot.data();
      const localAvatar = state.settings.avatarImage;
      const remoteAvatar = remoteSettings.avatarImage || "";
      const savedAvatar = localAvatar?.startsWith("data:image/") ? localAvatar : (remoteAvatar.startsWith("data:image/") ? remoteAvatar : "");
      state.settings = { ...state.settings, ...remoteSettings, teacherId: teacherUid(), avatarImage: savedAvatar };
    } else await cloudWrite("metadata", "settings", state.settings);
    saveState(); updateChrome();
    if (currentPage === "dashboard") renderDashboard();
    else if (currentPage === "settings") renderSettings();
    else if (currentPage === "users") renderUsers();
    else if (currentPage === "messages") void renderMessages();
    else renderCollection(currentPage);
    setCloudStatus("connected", "Đã kết nối Firebase");
  } catch (error) {
    console.error("Firestore read failed", error);
    setCloudStatus("error", "Không tải được dữ liệu Firebase");
    notify(cloudErrorText(error), "error");
  }
}

function startFirebaseAuth() {
  if (!firebaseApi || !firebaseAuth) { setCloudStatus("error", "Firebase chưa tải được"); return; }
  firebaseApi.onAuthStateChanged(firebaseAuth, function (user) {
    signedInUser = user;
    if (!user) { location.replace("/login.html?next=admin"); return; }
    if (!isTeacher(user)) { location.replace("/student.html"); return; }
    document.body.classList.remove("auth-pending");
    if (user) {
      if (!teacherUid()) {
        state.settings.teacherId = user.uid;
        saveState();
        updateChrome();
        if (currentPage === "settings") renderSettings();
      }
      if (canSyncCloud()) void loadCloudData();
      else setCloudStatus("warning", "Teacher ID không trùng tài khoản Google");
    } else setCloudStatus("local", "Chỉ lưu trên thiết bị");
  });
}

async function toggleGoogleAuth() {
  if (!firebaseApi) { notify("Không tải được Firebase SDK. Hãy kiểm tra kết nối mạng.", "error"); return; }
  try {
    if (signedInUser) await firebaseApi.signOut(firebaseAuth);
    else location.assign("/login.html");
  } catch (error) {
    console.error("Firebase authentication failed", error);
    notify(error.code === "auth/unauthorized-domain" ? "Hãy thêm localhost hoặc domain hiện tại vào Firebase Authorized domains." : error.message, "error");
  }
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved || typeof saved !== "object") return structuredClone(defaults);
    return {
      items: { ...structuredClone(defaults.items), ...(saved.items || {}) },
      users: Array.isArray(saved.users) ? saved.users : [],
      settings: { ...defaults.settings, ...(saved.settings || {}) }
    };
  } catch (error) {
    return JSON.parse(JSON.stringify(defaults));
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    notify("Không đủ bộ nhớ để lưu. Hãy thử ảnh có dung lượng nhỏ hơn.", "error");
    return false;
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, function (char) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
  });
}

function notify(message, type) {
  const toast = document.getElementById("toast");
  toast.textContent = tr(message);
  toast.className = "toast show" + (type ? " " + type : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toast.className = "toast"; }, 2800);
}

function allRecords() {
  return Object.keys(pageInfo).filter(function (key) { return pageInfo[key].fields; })
    .flatMap(function (key) { return state.items[key].map(function (item) { return { ...item, type: key }; }); });
}

function navigate(page) {
  if (!(page === "dashboard" || page === "users" || page === "settings" || pageInfo[page])) return;
  currentPage = page;
  updateChrome();
  if (page === "dashboard") renderDashboard();
  else if (page === "users") renderUsers();
  else if (page === "settings") renderSettings();
  else if (page === "messages") void renderMessages();
  else renderCollection(page);
  closeSidebar();
  viewRoot.focus({ preventScroll: true });
}

function pageHeader(title, subtitle, action) {
  return '<header class="page-header"><div class="page-header-copy"><h1 class="page-title">' + escapeHtml(title) + '</h1><p class="page-subtitle">' + escapeHtml(subtitle) + '</p></div>' + (action || "") + '</header>';
}

function dashboardCard(key, label) {
  const count = state.items[key].length;
  const published = state.items[key].filter(function (item) { return item.status === "published"; }).length;
  return '<button class="stat-card stat-' + key + '" data-go="' + key + '"><span class="stat-icon">' + pageInfo[key].icon + '</span><span class="stat-copy"><small>' + label + '</small><strong>' + count + '</strong><span>' + published + ' đang xuất bản</span></span></button>';
}

function renderDashboard() {
  const name = escapeHtml(state.settings.adminName.split(" ")[0] || "Monika");
  const all = allRecords().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); }).slice(0, 4);
  const countAll = allRecords().length;
  const welcomeImage = "assets/welcomeart.png";
  viewRoot.innerHTML = '<section class="welcome-banner"><div class="welcome-copy"><p class="welcome-kicker">MONIKA LITERATURE CLUB · ADMIN STUDIO</p><h1>Xin chào, ' + name + '<span> ✦</span></h1><p>' + escapeHtml(state.settings.tagline) + '</p><span class="welcome-chip"><i></i> Không gian sáng tạo của bạn</span></div><img class="welcome-art" src="' + escapeHtml(welcomeImage) + '" alt="Minh họa trang quản trị" onerror="this.style.display=\'none\'"></section>' +
    '<section><div class="section-heading"><div><h2>Không gian của bạn</h2><p>Một cái nhìn nhanh về thư viện nội dung hiện tại.</p></div><button class="text-link" data-go="settings">Tùy chỉnh không gian ↗</button></div><div class="stats-grid">' +
    dashboardCard("lessons", "Tổng bài học") + dashboardCard("essays", "Tổng văn mẫu") + dashboardCard("exercises", "Tổng bài tập") + dashboardCard("knowledge", "Kho kiến thức AI") + '</div></section>' +
    '<div class="dashboard-grid"><section class="panel"><div class="panel-heading"><div><h3>Hoạt động gần đây</h3><p>' + countAll + ' nội dung trong thư viện</p></div><button class="text-link" data-go="lessons">Quản lý nội dung</button></div><div class="activity-list">' + (all.length ? all.map(function (item) {
      const meta = pageInfo[item.type];
      return '<div class="activity-row"><span class="activity-icon">' + meta.icon + '</span><span class="activity-copy"><strong>' + escapeHtml(item.title) + '</strong><small>' + escapeHtml(meta.title) + ' · ' + formatDate(item.updatedAt) + '</small></span><span class="activity-status">' + (item.status === "published" ? "Đã đăng" : "Bản nháp") + '</span></div>';
    }).join("") : '<div class="activity-empty">Chưa có hoạt động nào.<br />Hãy tạo nội dung đầu tiên của bạn nhé!</div>') + '</div></section>' +
    '<section class="panel"><div class="panel-heading"><div><h3>Góc hình ảnh</h3><p>Thêm ảnh bìa cho không gian</p></div><button class="text-link" data-go="settings">Thêm ảnh +</button></div><div class="image-showcase">' +
    imageTile("assets/welcomeart.png", "Minh họa Monika", "Hình ảnh cố định") + imageTile(state.settings.avatarImage || "assets/monikaAVT.jpg", "Ảnh đại diện", "Hồ sơ quản trị") + imageTile("", "Ảnh bìa bài học", "Thêm trong mục Bài học", true, "lessons") + '</div></section></div>';
}

function imageTile(src, title, subtitle, empty, target) {
  return '<button class="image-tile" data-go="' + (target || "settings") + '" aria-label="' + escapeHtml(title) + '">' + (src ? '<img src="' + escapeHtml(src) + '" alt="" onerror="this.style.display=\'none\'">' : '') + '<span class="image-tile-copy"><span>' + (empty ? "+" : "✦") + '</span><strong>' + escapeHtml(title) + '</strong><small>' + escapeHtml(subtitle) + '</small></span></button>';
}

function formatDate(time) {
  if (!time) return "Vừa tạo";
  const locale = language === "ja" ? "ja-JP" : language === "en" ? "en-US" : "vi-VN";
  const date = typeof time?.toDate === "function" ? time.toDate() : new Date(time);
  return Number.isNaN(date.getTime()) ? "Vừa tạo" : new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function renderCollection(key, query, statusFilter) {
  const meta = pageInfo[key];
  const items = state.items[key];
  const search = (query || "").trim().toLocaleLowerCase("vi");
  const visible = items.filter(function (item) {
    const matchesSearch = !search || [item.title, item.category, item.summary, item.body, item.genre, item.semester, item.source, item.lessonTitle].join(" ").toLocaleLowerCase("vi").includes(search);
    const matchesStatus = !statusFilter || statusFilter === "all" || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
  if (key === "lessons") visible.sort(function (a, b) {
    const terms = state.settings.semesters || defaults.settings.semesters;
    const termDifference = terms.indexOf(a.semester) - terms.indexOf(b.semester);
    return termDifference || (Number(a.order) || 9999) - (Number(b.order) || 9999);
  });
  const secondHeading = key === "lessons" ? "Học kỳ" : key === "essays" ? "Thể loại · độ khó" : key === "exercises" ? "Loại câu hỏi · số câu" : "Chủ đề";
  viewRoot.innerHTML = pageHeader(meta.title, meta.description, '<button class="button button-primary" data-create="' + key + '"><span>＋</span> Thêm ' + meta.singular + '</button>') +
    '<div class="toolbar"><div class="toolbar-left"><label class="search-field"><span>⌕</span><input id="collectionSearch" type="search" value="' + escapeHtml(query || "") + '" placeholder="Tìm ' + meta.singular + '..." /></label></div><div class="toolbar-right"><select class="select-field" id="statusFilter" aria-label="Lọc theo trạng thái"><option value="all">Tất cả trạng thái</option><option value="published" ' + (statusFilter === "published" ? "selected" : "") + '>Đang xuất bản</option><option value="draft" ' + (statusFilter === "draft" ? "selected" : "") + '>Bản nháp</option><option value="archived" ' + (statusFilter === "archived" ? "selected" : "") + '>Đã lưu trữ</option></select></div></div>' +
    '<div class="collection-summary"><span><b>' + items.length + '</b> ' + meta.plural + '</span><span><b>' + items.filter(function (item) { return item.status === "published"; }).length + '</b> đã xuất bản</span><span><b>' + items.filter(function (item) { return item.status === "draft"; }).length + '</b> bản nháp</span></div>' +
    '<div class="content-table-wrap"><table class="content-table"><thead><tr><th>' + (key === "exercises" ? "Bộ bài tập" : key === "knowledge" ? "Kiến thức" : "Nội dung") + '</th><th>' + secondHeading + '</th><th>' + (key === "knowledge" ? "Nguồn tài liệu" : key === "exercises" || key === "essays" ? "Bài học liên kết" : "Trạng thái") + '</th><th>' + (key === "lessons" ? "Thứ tự" : key === "essays" ? "Trạng thái" : key === "knowledge" ? "Trạng thái duyệt" : "Cập nhật") + '</th><th>Thao tác</th></tr></thead><tbody>' +
    (visible.length ? visible.map(function (item) { return contentRow(key, item); }).join("") : '<tr><td class="table-empty" colspan="5"><div class="empty-state"><span class="empty-state-icon">' + meta.icon + '</span><strong>' + (items.length ? "Không tìm thấy nội dung" : "Thư viện còn trống") + '</strong><p>' + (items.length ? "Thử từ khóa khác hoặc đổi bộ lọc để tìm nội dung." : "Tạo mục đầu tiên, điền thông tin chi tiết và thêm ảnh minh họa nếu muốn.") + '</p>' + (!items.length ? '<button class="button button-primary" data-create="' + key + '">＋ Tạo ' + meta.singular + '</button>' : "") + '</div></td></tr>') +
    '</tbody></table></div><div class="pagination"><span>Hiển thị ' + visible.length + ' trên ' + items.length + ' ' + meta.plural + '</span><span class="pagination-pages"><button class="active" aria-current="page">1</button></span></div>';
}

function contentRow(key, item) {
  const exerciseType = item.questionType === "essay" ? "Tự luận" : item.questionType === "mixed" ? "Kết hợp" : "Trắc nghiệm";
  const second = key === "lessons" ? escapeHtml(item.semester || "—") : key === "essays" ? escapeHtml(item.genre || "Chưa chọn") + '<small class="table-secondary">' + escapeHtml(item.difficulty || "Chưa chọn") + '</small>' : key === "exercises" ? exerciseType + '<small class="table-secondary">' + ((item.questions || []).length || 0) + ' câu hỏi</small>' : escapeHtml(item.category || "Chưa phân loại");
  const third = key === "lessons" ? '<span class="status-pill ' + escapeHtml(item.status) + '">' + statusText(item.status) + '</span>' : key === "essays" ? escapeHtml(item.lessonTitle || "Chưa liên kết") : key === "exercises" ? escapeHtml(item.lessonTitle || "Chưa liên kết") : escapeHtml(item.source || "Chưa thêm nguồn") + (item.lessonTitle ? '<small class="table-secondary">' + escapeHtml(item.lessonTitle) + '</small>' : '');
  const fourth = key === "lessons" ? String(Number(item.order) || "—") : key === "essays" || key === "knowledge" ? '<span class="status-pill ' + escapeHtml(item.status) + '">' + statusText(item.status) + '</span>' : formatDate(item.updatedAt);
  return '<tr><td><div class="table-title-cell"><span class="table-thumb">' + (item.image ? '<img src="' + escapeHtml(item.image) + '" alt="" onerror="this.style.display=\'none\'">' : pageInfo[key].icon) + '</span><span class="table-title-copy"><strong>' + escapeHtml(item.title) + '</strong><small>' + escapeHtml(item.summary || "Chưa có mô tả") + '</small></span></div></td><td>' + second + '</td><td>' + third + '</td><td>' + fourth + '</td><td><div class="row-actions">' + (key === "essays" ? '<button class="row-action" data-preview="' + key + '" data-id="' + item.id + '" aria-label="Xem trước">◉</button>' : "") + '<button class="row-action" data-edit="' + key + '" data-id="' + item.id + '" aria-label="Chỉnh sửa ' + escapeHtml(item.title) + '">✎</button><button class="row-action delete" data-delete="' + key + '" data-id="' + item.id + '" aria-label="Xóa ' + escapeHtml(item.title) + '">⌫</button></div></td></tr>';
}

function statusText(status) { return status === "published" ? "Đang xuất bản" : status === "archived" ? "Đã lưu trữ" : "Bản nháp"; }

function imagePicker(name, value, fallback, label, hint) {
  const src = value || fallback;
  return '<label class="image-upload ' + (value ? "has-image " : "") + 'compact" data-image-picker="' + name + '"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-image-input="' + name + '">' + (src ? '<img src="' + escapeHtml(src) + '" alt="" onerror="this.style.display=\'none\'">' : '') + '<span class="image-upload-copy"><span>＋</span><strong>' + escapeHtml(label) + '</strong><small>' + escapeHtml(hint) + '</small></span></label>';
}

function closeModal() { modalBackdrop.hidden = true; document.body.classList.remove("modal-open"); editing = null; }

function compressImageData(dataUrl) {
  return new Promise(function (resolve, reject) {
    const image = new Image();
    image.onload = function () {
      let width = image.naturalWidth;
      let height = image.naturalHeight;
      const maxSide = 1400;
      if (Math.max(width, height) > maxSide) {
        const scale = maxSide / Math.max(width, height);
        width *= scale; height *= scale;
      }
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) return reject(new Error("Trình duyệt không hỗ trợ nén ảnh."));
      for (let pass = 0; pass < 8; pass++) {
        canvas.width = Math.max(1, Math.round(width));
        canvas.height = Math.max(1, Math.round(height));
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.82, 0.72, 0.62, 0.52, 0.42]) {
          const compressed = canvas.toDataURL("image/webp", quality);
          if (compressed.length <= 420 * 1024) return resolve(compressed);
        }
        width *= 0.75; height *= 0.75;
      }
      reject(new Error("Không thể nén ảnh đủ nhỏ để lưu an toàn trong Firestore."));
    };
    image.onerror = function () { reject(new Error("Tệp ảnh không đọc được.")); };
    image.src = dataUrl;
  });
}

function readImage(file) {
  return new Promise(function (resolve, reject) {
    if (!file) return resolve("");
    if (!file.type.startsWith("image/")) return reject(new Error("Vui lòng chọn tệp hình ảnh."));
    if (file.size > 10 * 1024 * 1024) return reject(new Error("Ảnh gốc vượt quá 10 MB. Hãy chọn ảnh nhỏ hơn."));
    const reader = new FileReader();
    reader.onload = function () { compressImageData(String(reader.result)).then(resolve, reject); };
    reader.onerror = function () { reject(new Error("Không thể đọc ảnh này.")); };
    reader.readAsDataURL(file);
  });
}
function bindImagePickers(root) {
  root.querySelectorAll("[data-image-picker]").forEach(function (picker) {
    const input = picker.querySelector("input[type=file]");
    input.addEventListener("change", async function () {
      if (!input.files?.[0]) return;
      try {
        const data = await readImage(input.files[0]);
        let preview = picker.querySelector("img");
        if (!preview) { preview = document.createElement("img"); preview.alt = "Ảnh xem trước"; picker.prepend(preview); }
        preview.src = data;
        preview.style.display = "";
        picker.classList.add("has-image");
        picker.dataset.imageValue = data;
      } catch (error) { notify(error.message, "error"); input.value = ""; }
    });
    picker.addEventListener("dragover", function (event) { event.preventDefault(); picker.classList.add("dragover"); });
    picker.addEventListener("dragleave", function () { picker.classList.remove("dragover"); });
    picker.addEventListener("drop", async function (event) {
      event.preventDefault(); picker.classList.remove("dragover");
      const file = event.dataTransfer.files[0];
      if (!file) return;
      try {
        const data = await readImage(file);
        let preview = picker.querySelector("img");
        if (!preview) { preview = document.createElement("img"); preview.alt = "Ảnh xem trước"; picker.prepend(preview); }
        preview.src = data; preview.style.display = ""; picker.classList.add("has-image"); picker.dataset.imageValue = data;
      } catch (error) { notify(error.message, "error"); }
    });
  });
}

async function saveEditor(event) {
  event.preventDefault();
  if (!editing) return;
  const values = Object.fromEntries(new FormData(editorForm).entries());
  if (editing.key === "users") {
    const duplicate = state.users.some(function (user) { return user.email.toLowerCase() === values.email.toLowerCase() && user.id !== editing.id; });
    if (duplicate) { notify("Email này đã có trong danh sách.", "error"); return; }
    const previous = state.users.find(function (user) { return user.id === editing.id; });
    const record = { id: editing.id || makeId(), name: values.name.trim(), email: values.email.trim(), role: values.role, active: values.active === "true", updatedAt: Date.now() };
    if (previous) Object.assign(previous, record); else state.users.unshift(record);
    if (!saveState()) return;
    await cloudWrite("users", record.id, record);
    closeModal(); renderUsers(); updateChrome(); notify(previous ? "Đã cập nhật người dùng." : "Đã thêm người dùng.", "success"); return;
  }
  const file = editorForm.querySelector('[data-image-input="image"]')?.files?.[0];
  try {
    const image = file ? await readImage(file) : (editorForm.querySelector('[data-image-picker="image"]')?.dataset.imageValue || findItem(editing.key, editing.id)?.image || "");
    const previous = findItem(editing.key, editing.id);
    const key = editing.key;
    const recordId = editing.id || makeId();
    const storedImage = await prepareImageForFirestore(image);
    const linkedLesson = state.items.lessons.find(function (lesson) { return lesson.id === values.lessonId; });
    const record = { id: recordId, title: values.title.trim(), category: values.category?.trim() || values.genre || "", summary: values.summary?.trim() || "", body: values.body?.trim() || values.mainBody?.trim() || "", status: values.status, image: storedImage, updatedAt: Date.now() };
    if (key === "lessons") {
      record.semester = values.semester;
      record.order = Math.max(1, Number(values.order) || 1);
    }
    if (key === "essays") {
      record.genre = values.genre;
      record.category = values.genre;
      record.lessonId = values.lessonId;
      record.lessonTitle = linkedLesson?.title || "";
      record.difficulty = values.difficulty;
      record.body = values.body.trim();
      record.introduction = "";
      record.mainBody = "";
      record.conclusion = "";
    }
    if (key === "exercises") {
      record.semester = values.semester;
      record.lessonId = values.lessonId;
      record.lessonTitle = linkedLesson?.title || "";
      record.questions = Array.from(editorForm.querySelectorAll("[data-question-card]"), function (card) {
        const get = function (field) { return card.querySelector('[data-q="' + field + '"]')?.value?.trim() || ""; };
        return { prompt: get("prompt"), type: get("type"), difficulty: get("difficulty"), a: get("a"), b: get("b"), c: get("c"), d: get("d"), correct: get("correct"), explanation: get("explanation") };
      }).filter(function (question) { return question.prompt; });
      const types = [...new Set(record.questions.map(function (question) { return question.type; }))];
      record.questionType = types.length > 1 ? "mixed" : (types[0] || "mcq");
      if (!record.questions.length) { notify("Hãy thêm ít nhất một câu hỏi cho bộ bài tập.", "error"); return; }
    }
    if (key === "knowledge") {
      record.source = values.source.trim();
      record.lessonId = values.lessonId;
      record.lessonTitle = linkedLesson?.title || "";
    }
    if (previous) Object.assign(previous, record); else state.items[editing.key].unshift(record);
    if (!saveState()) return;
    await cloudWrite(key, record.id, record);
    closeModal(); renderCollection(key); updateChrome(); notify(previous ? "Đã cập nhật nội dung." : "Đã thêm " + pageInfo[key].singular + ".", "success");
  } catch (error) { notify(error.message, "error"); }
}

function findItem(key, id) { return state.items[key].find(function (item) { return item.id === id; }); }
function makeId() { return window.crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2); }

async function removeRecord(key, id) {
  const item = findItem(key, id);
  if (!item || !window.confirm('Xóa "' + item.title + '" khỏi thư viện?')) return;
  state.items[key] = state.items[key].filter(function (entry) { return entry.id !== id; });
  if (saveState()) { await cloudDelete(key, id); renderCollection(key); updateChrome(); notify("Đã xóa nội dung.", "success"); }
}

async function saveSettings(form) {
  const values = Object.fromEntries(new FormData(form).entries());
  const avatarPicker = form.querySelector('[data-image-picker="avatarImage"]');
  state.settings.adminName = values.adminName.trim();
  state.settings.clubName = values.clubName.trim();
  state.settings.tagline = values.tagline.trim();
  state.settings.teacherId = values.teacherId.trim();
  const selectedAvatar = avatarPicker?.dataset.imageValue;
  state.settings.avatarImage = selectedAvatar ? await prepareImageForFirestore(selectedAvatar) : state.settings.avatarImage;
  state.settings.semesters = values.semesters.split(/[,\n]/).map(function (term) { return term.trim(); }).filter(Boolean);
  if (!state.settings.semesters.length) state.settings.semesters = ["Học kỳ 1", "Học kỳ 2"];
  if (saveState()) {
    await cloudWrite("metadata", "settings", state.settings);
    if (signedInUser && !canSyncCloud()) setCloudStatus("warning", "Teacher ID không trùng tài khoản Google");
    updateChrome(); renderSettings(); notify("Đã lưu cài đặt không gian.", "success");
  }
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = "monika-studio-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click(); URL.revokeObjectURL(url); notify("Đã tải xuống bản sao lưu.", "success");
}

function lessonOptions(selected) {
  const lessons = state.items.lessons;
  return '<option value="">Chưa liên kết bài học</option>' + lessons.map(function (lesson) {
    return '<option value="' + escapeHtml(lesson.id) + '" ' + (lesson.id === selected ? "selected" : "") + '>' + escapeHtml(lesson.title) + '</option>';
  }).join("");
}

function enumOptions(values, selected) {
  return values.map(function (value) { return '<option ' + (value === selected ? "selected" : "") + '>' + escapeHtml(value) + '</option>'; }).join("");
}

function questionMarkup(question, index) {
  const q = question || {};
  const id = "q" + index;
  return '<article class="question-card" data-question-card><div class="question-card-heading"><span class="question-number">Câu hỏi ' + (index + 1) + '</span><button class="row-action delete" type="button" data-remove-question aria-label="Xóa câu hỏi">×</button></div><div class="form-field"><label for="' + id + 'prompt">Nội dung câu hỏi *</label><textarea id="' + id + 'prompt" data-q="prompt" required placeholder="Nhập câu hỏi...">' + escapeHtml(q.prompt || "") + '</textarea></div><div class="field-grid"><div class="form-field"><label>Dạng câu hỏi</label><select data-q="type"><option value="mcq" ' + (!q.type || q.type === "mcq" ? "selected" : "") + '>Trắc nghiệm</option><option value="essay" ' + (q.type === "essay" ? "selected" : "") + '>Tự luận</option></select></div><div class="form-field"><label>Mức độ</label><select data-q="difficulty">' + enumOptions(["Nhận biết", "Thông hiểu", "Vận dụng", "Vận dụng cao"], q.difficulty || "Nhận biết") + '</select></div></div><div class="choice-fields" data-choice-fields ' + (q.type === "essay" ? "hidden" : "") + '><div class="field-grid"><div class="form-field"><label>Đáp án A</label><input data-q="a" value="' + escapeHtml(q.a || "") + '" placeholder="Lựa chọn A"></div><div class="form-field"><label>Đáp án B</label><input data-q="b" value="' + escapeHtml(q.b || "") + '" placeholder="Lựa chọn B"></div><div class="form-field"><label>Đáp án C</label><input data-q="c" value="' + escapeHtml(q.c || "") + '" placeholder="Lựa chọn C"></div><div class="form-field"><label>Đáp án D</label><input data-q="d" value="' + escapeHtml(q.d || "") + '" placeholder="Lựa chọn D"></div></div><div class="form-field"><label>Đáp án đúng</label><select data-q="correct"><option value="a" ' + (!q.correct || q.correct === "a" ? "selected" : "") + '>A</option><option value="b" ' + (q.correct === "b" ? "selected" : "") + '>B</option><option value="c" ' + (q.correct === "c" ? "selected" : "") + '>C</option><option value="d" ' + (q.correct === "d" ? "selected" : "") + '>D</option></select></div></div><div class="form-field"><label>Lời giải thích / gợi ý chấm</label><textarea data-q="explanation" placeholder="Giải thích đáp án hoặc hướng dẫn chấm...">' + escapeHtml(q.explanation || "") + '</textarea></div></article>';
}

function essayTextForEditor(item) {
  const legacyParts = [["MỞ BÀI", item?.introduction], ["THÂN BÀI", item?.mainBody], ["KẾT BÀI", item?.conclusion]]
    .filter(function (part) { return part[1]?.trim(); })
    .map(function (part) { return part[0] + "\n" + part[1].trim(); });
  return legacyParts.length ? legacyParts.join("\n\n") : (item?.body || "");
}

function buildEditorFields(key, item) {
  const commonStart = '<div class="form-field"><label for="itemTitle">Tên ' + pageInfo[key].singular + ' *</label><input id="itemTitle" name="title" required maxlength="140" value="' + escapeHtml(item?.title || "") + '" placeholder="Nhập tiêu đề rõ ràng"></div>';
  const status = '<div class="form-field"><label for="itemStatus">Trạng thái xuất bản</label><select id="itemStatus" name="status"><option value="draft" ' + (!item || item.status === "draft" ? "selected" : "") + '>Bản nháp</option><option value="published" ' + (item?.status === "published" ? "selected" : "") + '>Xuất bản</option><option value="archived" ' + (item?.status === "archived" ? "selected" : "") + '>Lưu trữ</option></select></div>';
  const image = '<div class="image-field"><div class="form-field"><label>Ảnh bìa / ảnh minh họa</label>' + imagePicker("image", item?.image || "", "", "Thêm ảnh cho nội dung", "Ảnh gốc tối đa 10 MB · tự nén khi lưu") + '</div><div class="image-help"><span>✦</span><strong>Ô ảnh của bạn</strong><p>Ảnh được nén trước khi lưu cùng bài học trên Firestore.</p><small>PNG, JPG, WEBP hoặc GIF</small></div></div>';
  let fields = commonStart;
  if (key === "lessons") {
    fields += '<div class="field-grid"><div class="form-field"><label>Học kỳ</label><select name="semester">' + enumOptions(state.settings.semesters || defaults.settings.semesters, item?.semester || (state.settings.semesters || [])[0]) + '</select></div><div class="form-field"><label>Thứ tự bài học</label><input name="order" type="number" min="1" step="1" value="' + escapeHtml(item?.order || (state.items.lessons.length + 1)) + '"><span class="field-hint">Số nhỏ hơn sẽ hiển thị trước.</span></div></div>' + status + '<div class="form-field"><label>Mô tả bài học</label><textarea name="summary" maxlength="240" placeholder="Mục tiêu và nội dung chính của bài học...">' + escapeHtml(item?.summary || "") + '</textarea></div><div class="form-field"><label>Nội dung chi tiết</label><textarea class="body-editor" name="body" maxlength="350000" placeholder="Soạn nội dung bài học...">' + escapeHtml(item?.body || "") + '</textarea><span class="field-hint">Giới hạn 350.000 ký tự để nội dung và ảnh có thể lưu trong Firestore.</span></div>' + image;
  } else if (key === "essays") {
    const genres = ["Phân tích thơ", "Phân tích tác phẩm văn học", "Nghị luận xã hội", "Kể lại trải nghiệm", "Phân tích nhân vật", "Cảm nhận văn học"];
    fields += '<div class="field-grid"><div class="form-field"><label>Thể loại bài văn</label><select name="genre">' + enumOptions(genres, item?.genre || genres[0]) + '</select></div><div class="form-field"><label>Độ khó</label><select name="difficulty">' + enumOptions(["Cơ bản", "Trung bình", "Nâng cao"], item?.difficulty || "Trung bình") + '</select></div></div><div class="field-grid"><div class="form-field"><label>Liên kết bài học</label><select name="lessonId">' + lessonOptions(item?.lessonId) + '</select></div>' + status + '</div><div class="form-field"><label>Mô tả ngắn</label><textarea name="summary" maxlength="240" placeholder="Giới thiệu đề bài và hướng triển khai...">' + escapeHtml(item?.summary || "") + '</textarea></div><div class="form-field essay-writing-field"><label for="essayBody">Nội dung bài văn</label><textarea id="essayBody" class="body-editor essay-body-editor" name="body" maxlength="350000" placeholder="Viết toàn bộ bài văn tại đây. Bạn có thể xuống dòng, trình bày mở bài, thân bài và kết bài theo cách tự nhiên của mình.">' + escapeHtml(essayTextForEditor(item)) + '</textarea><span class="field-hint">Viết liền mạch trong một ô. Xuống dòng để chia đoạn; không cần tách từng phần.</span></div>' + image;
  } else if (key === "exercises") {
    const questions = item?.questions?.length ? item.questions : [{}];
    fields += '<div class="field-grid"><div class="form-field"><label>Học kỳ</label><select name="semester">' + enumOptions(state.settings.semesters || defaults.settings.semesters, item?.semester || (state.settings.semesters || [])[0]) + '</select></div><div class="form-field"><label>Liên kết bài học</label><select name="lessonId">' + lessonOptions(item?.lessonId) + '</select></div></div>' + status + '<div class="form-field"><label>Mô tả bộ bài tập</label><textarea name="summary" maxlength="240" placeholder="Mục tiêu hoặc hướng dẫn làm bài...">' + escapeHtml(item?.summary || "") + '</textarea></div><div class="question-section-heading"><div><strong>Câu hỏi</strong><small>Thêm trắc nghiệm hoặc tự luận, kèm đáp án và giải thích.</small></div><button class="button button-secondary button-small" type="button" data-add-question>＋ Thêm câu</button></div><div class="question-list" id="questionList">' + questions.map(questionMarkup).join("") + '</div>' + image;
  } else {
    const categories = ["Kiến thức Ngữ văn 8", "Phương pháp phân tích thơ", "Phương pháp viết nghị luận", "Kiến thức tiếng Việt", "Hướng dẫn đọc hiểu", "Khác"];
    fields += '<div class="field-grid"><div class="form-field"><label>Chủ đề kiến thức</label><select name="category">' + enumOptions(categories, item?.category || categories[0]) + '</select></div><div class="form-field"><label>Liên kết bài học</label><select name="lessonId">' + lessonOptions(item?.lessonId) + '</select></div></div><div class="field-grid"><div class="form-field"><label>Nguồn tài liệu</label><input name="source" maxlength="180" value="' + escapeHtml(item?.source || "") + '" placeholder="Tên sách, tác giả, đường dẫn..."></div>' + status + '</div><div class="knowledge-approval"><span>✦</span><p><strong>Kiểm duyệt trước khi dùng với AI</strong><br>Monika AI chỉ nên sử dụng mục kiến thức đã được Admin xuất bản.</p></div><div class="form-field"><label>Tóm tắt kiến thức</label><textarea name="summary" maxlength="240" placeholder="Mô tả ngắn nội dung kiến thức...">' + escapeHtml(item?.summary || "") + '</textarea></div><div class="form-field"><label>Nội dung kiến thức</label><textarea class="body-editor" name="body" placeholder="Nhập kiến thức đã kiểm chứng, hướng dẫn hoặc phương pháp...">' + escapeHtml(item?.body || "") + '</textarea></div>' + image;
  }
  return fields;
}

function openEditor(key, item) {
  editing = { key: key, id: item?.id || null };
  document.getElementById("modalEyebrow").textContent = "THƯ VIỆN · " + pageInfo[key].title.toLocaleUpperCase("vi");
  document.getElementById("modalTitle").textContent = item ? "Chỉnh sửa " + pageInfo[key].singular : "Thêm " + pageInfo[key].singular;
  document.getElementById("editorPreview").hidden = key !== "essays";
  document.getElementById("modalBody").innerHTML = buildEditorFields(key, item);
  bindImagePickers(document.getElementById("modalBody"));
  editorForm.reset();
  modalBackdrop.hidden = false;
  document.body.classList.add("modal-open");
  setTimeout(function () { document.getElementById("itemTitle").focus(); }, 20);
}

function openUserEditor(user) {
  editing = { key: "users", id: user?.id || null };
  document.getElementById("modalEyebrow").textContent = "HỆ THỐNG · NGƯỜI DÙNG";
  document.getElementById("modalTitle").textContent = user ? "Chỉnh sửa người dùng" : "Thêm người dùng";
  const roles = ["Admin", "Student"];
  document.getElementById("editorPreview").hidden = true;
  document.getElementById("modalBody").innerHTML = '<div class="form-field"><label for="userName">Họ và tên *</label><input id="userName" name="name" required maxlength="80" value="' + escapeHtml(user?.name || "") + '" placeholder="Nguyễn Văn A"></div><div class="form-field"><label for="userEmail">Địa chỉ email *</label><input id="userEmail" name="email" type="email" required maxlength="120" value="' + escapeHtml(user?.email || "") + '" placeholder="ban@example.com"></div><div class="field-grid"><div class="form-field"><label for="userRole">Vai trò</label><select name="role" id="userRole">' + enumOptions(roles, user?.role || "Student") + '</select></div><div class="form-field"><label for="userActive">Trạng thái tài khoản</label><select name="active" id="userActive"><option value="true" ' + (!user || user.active ? "selected" : "") + '>Đang hoạt động</option><option value="false" ' + (user && !user.active ? "selected" : "") + '>Đã khóa</option></select></div></div>';
  editorForm.reset();
  modalBackdrop.hidden = false;
  document.body.classList.add("modal-open");
  setTimeout(function () { document.getElementById("userName").focus(); }, 20);
}

function showEssayPreview(item) {
  const legacySections = [["Mở bài", item.introduction], ["Thân bài", item.mainBody], ["Kết bài", item.conclusion]].filter(function (section) { return section[1]?.trim(); });
  const sections = legacySections.length ? legacySections : [["Bài văn", item.body]];
  const preview = document.getElementById("previewContent");
  preview.innerHTML = '<div class="preview-cover">' + (item.image ? '<img src="' + escapeHtml(item.image) + '" alt="Ảnh minh họa">' : '<span>✦</span>') + '<span class="preview-cover-label">' + escapeHtml(item.genre || "VĂN MẪU") + '</span></div><div class="preview-article"><span class="preview-category">' + escapeHtml(item.genre || "Văn học") + ' · ' + escapeHtml(item.difficulty || "Trung bình") + '</span><h1>' + escapeHtml(item.title || "Bài văn chưa có tiêu đề") + '</h1><p class="preview-summary">' + escapeHtml(item.summary || "") + '</p>' + sections.filter(function (section) { return section[1]; }).map(function (section) { return '<section><h2>' + section[0] + '</h2><p>' + escapeHtml(section[1]).replace(/\n/g, "<br>") + '</p></section>'; }).join("") + (item.outline ? '<details class="preview-details"><summary>Dàn ý tham khảo</summary><p>' + escapeHtml(item.outline).replace(/\n/g, "<br>") + '</p></details>' : "") + (item.analysis ? '<details class="preview-details"><summary>Ghi chú phân tích</summary><p>' + escapeHtml(item.analysis).replace(/\n/g, "<br>") + '</p></details>' : "") + '</div>';
  document.getElementById("previewBackdrop").hidden = false;
  document.body.classList.add("modal-open");
}

function previewCurrentEssay() {
  const values = Object.fromEntries(new FormData(editorForm).entries());
  const image = editorForm.querySelector('[data-image-picker="image"]')?.dataset.imageValue || findItem(editing.key, editing.id)?.image || "";
  showEssayPreview({ ...values, title: values.title, genre: values.genre, body: values.body, image: image });
}

function renderUsers(query) {
  const search = (query || "").trim().toLocaleLowerCase("vi");
  const users = state.users.filter(function (user) { return !search || (user.name + " " + user.email + " " + user.role).toLocaleLowerCase("vi").includes(search); });
  const activeCount = state.users.filter(function (user) { return user.active; }).length;
  const rows = users.map(function (user) {
    const initial = escapeHtml((user.name || "?").slice(0, 1).toLocaleUpperCase("vi"));
    return '<tr><td><div class="table-title-cell"><span class="user-table-avatar">' + initial + '</span><span class="table-title-copy"><strong>' + escapeHtml(user.name) + '</strong><small>' + escapeHtml(user.email) + '</small></span></div></td><td><span class="role-pill ' + (user.role === "Admin" ? "role-admin" : "role-student") + '">' + escapeHtml(user.role) + '</span></td><td><span class="status-pill ' + (user.active ? "published" : "draft") + '">' + (user.active ? "Đang hoạt động" : "Đã khóa") + '</span></td><td><span class="activity-placeholder">Chưa có dữ liệu tiến độ</span></td><td>' + formatDate(user.createdAt || user.updatedAt) + '</td><td><div class="row-actions">' + (user.role === "Admin" ? '<span class="activity-placeholder">Chủ sở hữu</span>' : '<button class="row-action" data-activity-user="' + user.id + '" aria-label="Xem hoạt động">◷</button><button class="row-action" data-toggle-user="' + user.id + '" aria-label="' + (user.active ? "Khóa" : "Mở khóa") + '">' + (user.active ? "⊘" : "✓") + '</button>') + '</div></td></tr>';
  }).join("");
  viewRoot.innerHTML = pageHeader("Người dùng", "Danh sách hồ sơ học sinh đã đăng ký. Chỉ Admin được thay đổi trạng thái truy cập.") +
    '<div class="collection-summary"><span><b>' + state.users.length + '</b> tài khoản</span><span><b>' + activeCount + '</b> đang hoạt động</span><span><b>' + (state.users.length - activeCount) + '</b> đã khóa</span></div><div class="toolbar"><div class="toolbar-left"><label class="search-field"><span>⌕</span><input id="userSearch" type="search" value="' + escapeHtml(query || "") + '" placeholder="Tìm tên hoặc email..." /></label></div></div><div class="content-table-wrap"><table class="content-table"><thead><tr><th>Thành viên</th><th>Vai trò</th><th>Trạng thái</th><th>Hoạt động học tập</th><th>Ngày thêm</th><th>Thao tác</th></tr></thead><tbody>' + (rows || '<tr><td class="table-empty" colspan="6"><div class="empty-state"><span class="empty-state-icon">♙</span><strong>' + (state.users.length ? "Không tìm thấy người dùng" : "Chưa có hồ sơ học sinh") + '</strong><p>' + (state.users.length ? "Thử tìm bằng tên hoặc email khác." : "Hồ sơ tự xuất hiện khi học sinh đăng ký và xác minh email.") + '</p></div></td></tr>') + '</tbody></table></div>';
}

async function renderMessages() {
  viewRoot.innerHTML = pageHeader("Tin nhắn học sinh", "Trao đổi riêng với học sinh trong tài khoản Monika.") + '<div class="message-inbox"><p class="inbox-loading">Đang tải tin nhắn…</p></div>';
  if (!firebaseApi || !firestore || !signedInUser) return;
  try {
    const snapshot = await firebaseApi.getDocs(firebaseApi.query(firebaseApi.collectionGroup(firestore, "messages"), firebaseApi.limit(350)));
    const groups = new Map();
    snapshot.docs.forEach(function (entry) {
      const uid = entry.ref.parent.parent?.id;
      if (!uid) return;
      if (!groups.has(uid)) groups.set(uid, []);
      groups.get(uid).push({ ...entry.data(), id: entry.id });
    });
    const profileByUid = new Map(state.users.map(function (user) { return [user.id, user]; }));
    const conversations = Array.from(groups.entries()).map(function ([uid, messages]) {
      messages.sort(function (a, b) { return (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0); });
      return { uid: uid, messages: messages, profile: profileByUid.get(uid) || {} };
    }).sort(function (a, b) { return (b.messages.at(-1)?.createdAt?.toMillis?.() || 0) - (a.messages.at(-1)?.createdAt?.toMillis?.() || 0); });
    const container = viewRoot.querySelector(".message-inbox");
    if (!conversations.length) { container.innerHTML = '<div class="inbox-empty"><span>✉</span><strong>Chưa có tin nhắn nào.</strong><p>Tin nhắn riêng từ học sinh sẽ xuất hiện tại đây.</p></div>'; return; }
    container.innerHTML = conversations.map(function (conversation) {
      const last = conversation.messages.at(-1);
      const person = conversation.profile;
      const transcript = conversation.messages.map(function (message) {
        const time = message.createdAt?.toDate ? formatDate(message.createdAt.toDate().getTime()) : "";
        return '<article class="inbox-message ' + (message.authorRole === "teacher" ? "teacher" : "student") + '"><div><strong>' + (message.authorRole === "teacher" ? "Cô giáo" : "Học sinh") + '</strong><time>' + escapeHtml(time) + '</time></div>' + (message.subject ? '<b class="message-subject">' + escapeHtml(message.subject) + '</b>' : "") + '<p>' + escapeHtml(message.text) + '</p></article>';
      }).join("");
      return '<section class="inbox-thread"><header><div class="user-table-avatar">' + escapeHtml((person.name || person.email || "H").slice(0, 1).toUpperCase()) + '</div><div><strong>' + escapeHtml(person.name || "Học sinh") + '</strong><small>' + escapeHtml(person.email || "Chưa có email hồ sơ") + ' · ' + conversation.messages.length + ' tin nhắn</small></div><span class="thread-subject">' + escapeHtml(last?.subject || "Trao đổi bài học") + '</span></header><div class="inbox-transcript">' + transcript + '</div><form class="inbox-reply-form" data-reply-uid="' + escapeHtml(conversation.uid) + '"><textarea name="text" maxlength="2500" rows="2" required placeholder="Trả lời học sinh…"></textarea><button class="button button-primary" type="submit">Gửi trả lời ↗</button></form></section>';
    }).join("");
  } catch (error) {
    console.error("Could not load teacher inbox", error);
    viewRoot.querySelector(".message-inbox").innerHTML = '<div class="inbox-empty"><strong>Không tải được tin nhắn.</strong><p>Hãy triển khai Firestore Rules mới và kiểm tra quyền Admin.</p></div>';
  }
}

function updateChrome() {
  const info = pageInfo[currentPage] || { title: currentPage === "users" ? "Người dùng" : "Cài đặt" };
  document.getElementById("breadcrumbCurrent").textContent = info.title;
  document.title = tr(info.title) + " · Monika Studio";
  document.querySelectorAll(".nav-link").forEach(function (link) {
    const active = link.dataset.page === currentPage;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  });
  document.querySelectorAll("[data-count]").forEach(function (node) { node.textContent = state.items[node.dataset.count]?.length || 0; });
  const avatar = state.settings.avatarImage || "assets/monikaAVT.jpg";
  document.querySelectorAll(".profile-avatar, .topbar-user img").forEach(function (img) { img.src = avatar; });
  document.getElementById("sidebarAdminName").textContent = state.settings.adminName;
  document.getElementById("topAdminName").textContent = state.settings.adminName;
  const club = document.querySelector(".workspace-card strong");
  if (club) club.textContent = state.settings.clubName;
}

function renderSettings() {
  const settings = state.settings;
  const terms = (settings.semesters || defaults.settings.semesters).join(", ");
  viewRoot.innerHTML = pageHeader("Cài đặt website", "Quản lý hồ sơ quản trị, ID giáo viên và các học kỳ.", '<button class="button button-primary" form="settingsForm" type="submit"><span>✓</span> Lưu thay đổi</button>') +
    '<form id="settingsForm" class="settings-layout"><div><section class="settings-card"><h3>Thông tin website</h3><p>Tùy chỉnh tên câu lạc bộ và lời chào hiển thị trên Dashboard.</p><div class="settings-form"><div class="field-grid"><div class="form-field"><label for="clubName">Tên website</label><input id="clubName" name="clubName" required maxlength="70" value="' + escapeHtml(settings.clubName) + '"></div><div class="form-field"><label for="adminName">Tên quản trị viên</label><input id="adminName" name="adminName" required maxlength="60" value="' + escapeHtml(settings.adminName) + '"></div></div><div class="form-field"><label for="tagline">Lời chào của Monika</label><textarea id="tagline" name="tagline" maxlength="220">' + escapeHtml(settings.tagline) + '</textarea></div></div></section>' +
    '<section class="settings-card"><h3>ID giáo viên</h3><p>Nhập Firebase Auth UID của cô giáo. ID này dùng làm không gian lưu nội dung và phải trùng với tài khoản Google đã kết nối.</p><div class="form-field"><label for="teacherId">Teacher ID / Firebase Auth UID</label><div class="teacher-id-row"><input id="teacherId" name="teacherId" required maxlength="128" value="' + escapeHtml(settings.teacherId || "") + '" placeholder="Ví dụ: AbC123..."><button class="button button-secondary" type="button" data-use-auth-uid>Dùng UID đang đăng nhập</button></div><span class="field-hint">ID không tự xác thực tài khoản. Firestore chỉ cho phép đồng bộ khi UID đã đăng nhập trùng ID này.</span></div></section>' +
    '<section class="settings-card"><h3>Học kỳ</h3><p>Nhập các học kỳ, ngăn cách bằng dấu phẩy. Danh sách được dùng trong bài học và bài tập.</p><div class="form-field"><label for="semesters">Danh sách học kỳ</label><input id="semesters" name="semesters" value="' + escapeHtml(terms) + '" placeholder="Học kỳ 1, Học kỳ 2"></div></section>' +
    '<section class="settings-card"><h3>Ảnh đại diện</h3><p>Đây là hình ảnh duy nhất có thể thay đổi trong giao diện quản trị.</p><div class="field-grid"><div class="form-field"><label>Ảnh đại diện Admin</label>' + imagePicker("avatarImage", settings.avatarImage, "assets/monikaAVT.jpg", "Thay đổi ảnh đại diện", "Ảnh được nén và lưu trong Firestore · ảnh gốc tối đa 10 MB") + '</div></div></section>' +
    '<section class="settings-card"><h3>Sao lưu dữ liệu</h3><p>Tải bản sao lưu JSON về máy trước khi chuyển thiết bị.</p><button class="button button-secondary" type="button" data-export>↓ Xuất bản sao lưu JSON</button> <button class="button button-danger" type="button" data-reset>Xóa dữ liệu cục bộ</button></section></div>' +
    '<aside><div class="settings-preview"><img src="assets/welcomeart.png" alt="Ảnh minh họa Monika"><div class="settings-preview-copy"><small>MONIKA LITERATURE CLUB</small><strong>' + escapeHtml(settings.clubName) + '</strong><p>' + escapeHtml(settings.tagline) + '</p></div></div><section class="settings-card"><h3>Đồng bộ Firebase</h3><p id="settingsCloudHint">Đăng nhập Google, dùng đúng Teacher ID là UID của tài khoản. Nội dung và ảnh nén được lưu trực tiếp trên Firestore, không cần Firebase Storage.</p></section></aside></form>';
  bindImagePickers(viewRoot);
}

function closeSidebar() { sidebar.classList.remove("open"); scrim.classList.remove("show"); document.getElementById("menuButton").setAttribute("aria-expanded", "false"); }
function toggleSidebar() {
  const mobile = window.matchMedia("(max-width: 640px)").matches;
  if (mobile) {
    sidebar.classList.remove("closed");
    const open = sidebar.classList.toggle("open");
    scrim.classList.toggle("show", open);
    document.getElementById("menuButton").setAttribute("aria-expanded", String(open));
  } else {
    sidebar.classList.remove("open");
    scrim.classList.remove("show");
    const closed = sidebar.classList.toggle("closed");
    document.getElementById("menuButton").setAttribute("aria-expanded", String(!closed));
  }
}

document.addEventListener("click", async function (event) {
  const target = event.target.closest("button, a");
  if (!target) return;
  if (target.dataset.page) navigate(target.dataset.page);
  if (target.dataset.go) navigate(target.dataset.go);
  if (target.dataset.create) openEditor(target.dataset.create);
  if (target.hasAttribute("data-create-user")) notify("Tài khoản được tạo qua trang Đăng ký; Admin không thể tạo hồ sơ đăng nhập giả.");
  if (target.dataset.edit) openEditor(target.dataset.edit, findItem(target.dataset.edit, target.dataset.id));
  if (target.dataset.delete) removeRecord(target.dataset.delete, target.dataset.id);
  if (target.dataset.preview) showEssayPreview(findItem(target.dataset.preview, target.dataset.id) || {});
  if (target.dataset.editUser || target.dataset.deleteUser) notify("Hồ sơ xác thực được quản lý trong Firebase Authentication.");
  if (target.hasAttribute("data-toggle-user")) {
    const user = state.users.find(function (entry) { return entry.id === target.dataset.toggleUser; });
    if (user && user.role !== "Admin" && canSyncCloud()) {
      const nextLocked = user.active;
      try {
        await firebaseApi.updateDoc(firebaseApi.doc(firestore, "users", user.id), { locked: nextLocked, updatedAt: firebaseApi.serverTimestamp() });
        user.active = !nextLocked;
        renderUsers();
        notify(user.active ? "Đã mở khóa tài khoản." : "Đã khóa tài khoản.", "success");
      } catch (error) { console.error("Could not update account status", error); notify(cloudErrorText(error), "error"); }
    } else if (user?.role === "Admin") notify("Không thể khóa tài khoản Admin.");
    else notify("Kết nối Firebase và dùng đúng Teacher ID để quản lý tài khoản.", "error");
  }
  if (target.hasAttribute("data-activity-user")) notify("Chưa có dữ liệu tiến độ học tập cho tài khoản này.");
  if (target.hasAttribute("data-add-question")) {
    const list = document.getElementById("questionList");
    list.insertAdjacentHTML("beforeend", questionMarkup({}, list.querySelectorAll("[data-question-card]").length));
  }
  if (target.hasAttribute("data-remove-question")) {
    const list = document.getElementById("questionList");
    if (list.querySelectorAll("[data-question-card]").length > 1) target.closest("[data-question-card]").remove();
    else notify("Bộ bài tập cần tối thiểu một câu hỏi.", "error");
  }
  if (target.id === "editorPreview" && editing?.key === "essays") previewCurrentEssay();
  if (target.id === "previewClose" || target.id === "previewDone") {
    document.getElementById("previewBackdrop").hidden = true;
    if (modalBackdrop.hidden) document.body.classList.remove("modal-open");
  }
  if (target.id === "profileButton" || target.id === "topUserButton") navigate("settings");
  if (target.id === "notificationButton") notify("Bạn đang xem phiên bản quản trị.");
  if (target.id === "cloudAuthButton") void toggleGoogleAuth();
  if (target.hasAttribute("data-use-auth-uid")) {
    if (!signedInUser) notify("Hãy đăng nhập Google trước để lấy Teacher ID chính xác.", "error");
    else {
      document.getElementById("teacherId").value = signedInUser.uid;
      notify("Đã điền UID của tài khoản Google hiện tại.", "success");
    }
  }
  if (target.hasAttribute("data-export")) exportBackup();
  if (target.hasAttribute("data-reset")) {
    if (window.confirm("Xóa toàn bộ nội dung và cài đặt đã lưu trên trình duyệt này? Bạn nên xuất bản sao lưu trước.")) {
      localStorage.removeItem(STORAGE_KEY);
      Object.keys(state.items).forEach(function (key) { state.items[key] = []; });
      state.users = []; state.settings = { ...defaults.settings };
      updateChrome(); renderSettings(); notify("Dữ liệu cục bộ đã được làm mới.", "success");
    }
  }
});

document.addEventListener("input", function (event) {
  if (event.target.id === "collectionSearch") {
    const value = event.target.value;
    const start = event.target.selectionStart;
    const end = event.target.selectionEnd;
    renderCollection(currentPage, value, document.getElementById("statusFilter")?.value);
    const input = document.getElementById("collectionSearch");
    input.focus(); input.setSelectionRange(start, end);
  }
  if (event.target.id === "userSearch") {
    const value = event.target.value;
    const start = event.target.selectionStart;
    renderUsers(value);
    const input = document.getElementById("userSearch");
    input.focus(); input.setSelectionRange(start, start);
  }
});

document.addEventListener("change", function (event) {
  if (event.target.id === "statusFilter") renderCollection(currentPage, document.getElementById("collectionSearch")?.value, event.target.value);
  if (event.target.matches('[data-q="type"]')) {
    const choices = event.target.closest("[data-question-card]").querySelector("[data-choice-fields]");
    choices.hidden = event.target.value === "essay";
  }
});

document.addEventListener("submit", function (event) {
  if (event.target === editorForm) saveEditor(event);
  if (event.target.id === "settingsForm") { event.preventDefault(); saveSettings(event.target); }
  if (event.target.matches("[data-reply-uid]")) {
    event.preventDefault();
    const form = event.target;
    const text = form.elements.text.value.trim();
    if (!text || !firebaseApi || !signedInUser) return;
    const button = form.querySelector("button"); button.disabled = true;
    firebaseApi.addDoc(firebaseApi.collection(firestore, "teacherMessages", form.dataset.replyUid, "messages"), {
      authorUid: signedInUser.uid, authorRole: "teacher", text: text, createdAt: firebaseApi.serverTimestamp()
    }).then(function () { notify("Đã gửi trả lời.", "success"); void renderMessages(); })
      .catch(function (error) { console.error("Could not send teacher reply", error); notify("Không gửi được trả lời. Hãy kiểm tra Firestore Rules.", "error"); button.disabled = false; });
  }
});

editorForm.addEventListener("input", function (event) {
  if (event.target.matches('[data-image-input="image"]')) return;
});
document.getElementById("modalClose").addEventListener("click", closeModal);
document.getElementById("modalCancel").addEventListener("click", closeModal);
document.getElementById("modalBackdrop").addEventListener("click", function (event) { if (event.target === modalBackdrop) closeModal(); });
document.getElementById("menuButton").addEventListener("click", toggleSidebar);
scrim.addEventListener("click", closeSidebar);
document.getElementById("currentYear").textContent = new Date().getFullYear();
document.getElementById("languageSelect").addEventListener("change", function (event) { applyLanguage(event.target.value); });
window.addEventListener("storage", function (event) { if (event.key === "monika-language" && translations[event.newValue]) applyLanguage(event.newValue); });
window.addEventListener("monika-language-changed", function (event) { if (event.detail?.language && event.detail.language !== language) applyLanguage(event.detail.language); });
document.getElementById("globalSearch").addEventListener("keydown", function (event) { if (event.key === "Enter") { const query = event.target.value.trim(); const match = allRecords().find(function (item) { return item.title.toLocaleLowerCase("vi").includes(query.toLocaleLowerCase("vi")); }); if (match) { navigate(match.type); document.getElementById("collectionSearch").value = query; renderCollection(match.type, query); } } });
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    const preview = document.getElementById("previewBackdrop");
    if (!preview.hidden) {
      preview.hidden = true;
      if (modalBackdrop.hidden) document.body.classList.remove("modal-open");
    } else closeModal();
    closeSidebar();
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); document.getElementById("globalSearch").focus(); }
});

bindImagePickers(document);
updateChrome();
renderDashboard();
applyLanguage(language);
const translationObserver = new MutationObserver(function () { applyLanguage(language); });
translationObserver.observe(document.body, { childList: true, subtree: true });
startFirebaseAuth();
