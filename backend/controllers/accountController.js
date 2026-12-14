const bcrypt = require("bcryptjs");
const db = require("../config/db");

exports.updateProfile = async (req, res) => {
    try {
        const fullName = String(req.body?.full_name || "").trim();
        if (!fullName) return res.status(400).json({ message: "Vui lòng nhập họ tên" });
        await db.query("UPDATE users SET full_name = ? WHERE id = ?", [fullName, req.user.id]);
        const [rows] = await db.query("SELECT id, full_name, email, role FROM users WHERE id = ?", [req.user.id]);
        return res.json({ message: "Cập nhật thông tin thành công", user: rows[0] });
    } catch (error) {
        console.error("Update profile:", error);
        return res.status(500).json({ message: "Không thể cập nhật thông tin" });
    }
};

exports.changePassword = async (req, res) => {
    try {
        const currentPassword = String(req.body?.current_password || "");
        const newPassword = String(req.body?.new_password || "");

        if (newPassword.length < 8) {
            return res.status(400).json({ message: "Mật khẩu mới phải có ít nhất 8 ký tự" });
        }

        const [rows] = await db.query("SELECT password FROM users WHERE id = ?", [req.user.id]);
        if (!rows.length) {
            return res.status(404).json({ message: "Không tìm thấy tài khoản" });
        }

        // Tài khoản đăng nhập Google chưa có mật khẩu: cho phép thiết lập lần đầu.
        if (rows[0].password) {
            if (!currentPassword || !(await bcrypt.compare(currentPassword, rows[0].password))) {
                return res.status(400).json({ message: "Mật khẩu hiện tại không chính xác" });
            }
        }

        const hash = await bcrypt.hash(newPassword, 10);
        await db.query("UPDATE users SET password = ? WHERE id = ?", [hash, req.user.id]);
        return res.json({ message: rows[0].password ? "Đổi mật khẩu thành công" : "Đã thiết lập mật khẩu thành công" });
    } catch (error) {
        console.error("Change password:", error);
        return res.status(500).json({ message: "Không thể đổi mật khẩu" });
    }
};
