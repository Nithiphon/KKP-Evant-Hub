// login.js

// ตั้งค่าชื่อผู้ใช้และรหัสผ่าน (กรุณาเปลี่ยนเป็นของคุณเอง!)
const VALID_USERNAME = "admin";
const VALID_PASSWORD = "kkp12345";

document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const errorDiv = document.getElementById('errorMessage');

    // ล้างข้อความผิดพลาดเก่า
    errorDiv.textContent = '';

    if (username === VALID_USERNAME && password === VALID_PASSWORD) {
        // บันทึกสถานะการล็อกอิน (เพื่อป้องกันเข้า activity.html โดยตรง)
        sessionStorage.setItem('isTeacherAuthenticated', 'true');
        // เด้งไปหน้า activity
        window.location.href = 'activity.html';
    } else {
        errorDiv.textContent = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
    }
});