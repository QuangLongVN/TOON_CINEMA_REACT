
const crypto = require("crypto");
const db = require("../config/db");

const MAX_SEATS_PER_BOOKING = 3;

function makeTicketCode() {
    return `TC-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

// ============================================
// TẠO VÉ + TRỪ SỐ LƯỢNG SẢN PHẨM
// ============================================
exports.createTicket = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();

        const userId = Number(req.user.id);
        const showtimeId = Number(req.body.showtime_id);

        const seats = Array.isArray(req.body.seats)
            ? [
                  ...new Set(
                      req.body.seats.map((seat) =>
                          String(seat).trim().toUpperCase()
                      )
                  )
              ]
            : [];

        const combos = Array.isArray(req.body.combos)
            ? req.body.combos
            : [];

        const total = Number(req.body.total);
        const paymentMethod = String(req.body.payment_method || "bank_qr").toLowerCase();

        if (!["bank_qr", "cash"].includes(paymentMethod)) {
            return res.status(400).json({ message: "Phương thức thanh toán không hợp lệ" });
        }

        // Kiểm tra dữ liệu cơ bản

        if (
            !Number.isInteger(userId) ||
            userId <= 0 ||
            !Number.isInteger(showtimeId) ||
            showtimeId <= 0 ||
            !seats.length ||
            seats.length > 2 ||
            seats.some((seat) => !/^[A-H](10|[1-9])$/.test(seat)) ||
            !Number.isFinite(total) ||
            total < 0
        ) {
            return res.status(400).json({
                message: seats.length > 2
                    ? "Mỗi lần chỉ được đặt tối đa 2 vé!" : "Thông tin đặt vé không hợp lệ"
            });
        }

        // Chuẩn hóa danh sách sản phẩm
        const productMap = new Map();

        for (const item of combos) {
            if (!item || typeof item !== "object") {
                return res.status(400).json({
                    message: "Thông tin sản phẩm không hợp lệ"
                });
            }

            const productId = Number(
                item.product_id ??
                item.productId ??
                item.product?.id ??
                item.id
            );

            const quantity = Number(
                item.quantity ??
                item.qty ??
                item.count ??
                item.amount ??
                0
            );

            if (
                !Number.isInteger(productId) ||
                productId <= 0 ||
                !Number.isInteger(quantity) ||
                quantity <= 0
            ) {
                return res.status(400).json({
                    message: "Thông tin sản phẩm không hợp lệ"
                });
            }

            productMap.set(
                productId,
                (productMap.get(productId) || 0) + quantity
            );
        }

        // Bắt đầu transaction
        await connection.beginTransaction();
        transactionStarted = true;

        // ============================================
        // 1. KIỂM TRA SUẤT CHIẾU
        // ============================================
        const [showtimes] = await connection.query(
            `SELECT
                s.id,
                s.price,
                s.start_time,
                m.title AS movie_title,
                r.name AS room_name,
                r.total_seats
             FROM showtimes s
             JOIN movies m ON m.id = s.movie_id
             JOIN rooms r ON r.id = s.room_id
             WHERE s.id = ?
             FOR UPDATE`,
            [showtimeId]
        );

        if (!showtimes.length) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Không tìm thấy suất chiếu"
            });
        }

        const showtime = showtimes[0];

        // ============================================
        // 2. KIỂM TRA GHẾ
        // ============================================
        const seatIndexes = seats.map((seat) => {
            const row = seat.charCodeAt(0) - 65;
            return row * 10 + Number(seat.slice(1));
        });

        if (
            seatIndexes.some(
                (index) =>
                    index < 1 ||
                    index > Number(showtime.total_seats)
            )
        ) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                message: "Có ghế không tồn tại trong phòng"
            });
        }

        // ============================================
        // 3. KIỂM TRA VÀ TRỪ KHO SẢN PHẨM
        // ============================================
        const savedCombos = [];

        for (const [productId, quantity] of productMap) {
            const [products] = await connection.query(
                `SELECT id, name, price, quantity
                 FROM products
                 WHERE id = ?
                 FOR UPDATE`,
                [productId]
            );

            if (!products.length) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(404).json({
                    message: `Không tìm thấy sản phẩm ID ${productId}`
                });
            }

            const product = products[0];
            const stock = Number(product.quantity);

            if (stock < quantity) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(400).json({
                    message: `Sản phẩm "${product.name}" chỉ còn ${stock} sản phẩm`
                });
            }

            const [updateResult] = await connection.query(
                `UPDATE products
                 SET quantity = quantity - ?
                 WHERE id = ? AND quantity >= ?`,
                [quantity, productId, quantity]
            );

            if (updateResult.affectedRows !== 1) {
                throw new Error(
                    `Không thể cập nhật số lượng sản phẩm ${product.name}`
                );
            }

            savedCombos.push({
                product_id: product.id,
                name: product.name,
                quantity,
                unit_price: Number(product.price)
            });
        }

        // ============================================
        // 4. KIỂM TRA GHẾ ĐÃ ĐƯỢC ĐẶT CHƯA
        // ============================================
        for (const seat of seats) {
            const [existingSeats] = await connection.query(
                `SELECT id
                 FROM booked_seats
                 WHERE showtime_id = ?
                   AND seat_number = ?
                 FOR UPDATE`,
                [showtimeId, seat]
            );

            if (existingSeats.length) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(409).json({
                    message: `Ghế ${seat} vừa được người khác đặt. Vui lòng chọn lại.`
                });
            }
        }

        // ============================================
        // 5. TẠO MÃ VÉ VÀ LƯU VÉ
        // ============================================
        const code = makeTicketCode();

        const [insertTicket] = await connection.query(
            `INSERT INTO tickets
                (
                    ticket_code,
                    user_id,
                    showtime_id,
                    seats,
                    combos,
                    total,
                    status,
                    payment_method,
                    payment_status
                )
             VALUES (?, ?, ?, ?, ?, ?, 'pending_payment', ?, 'pending')`,
            [
                code,
                userId,
                showtimeId,
                JSON.stringify(seats),
                JSON.stringify(savedCombos),
                total,
                paymentMethod
            ]
        );

        // ============================================
        // 6. LUU CHI TIET SAN PHAM DA MUA (KHOA NGOAI)
        // ============================================
        for (const combo of savedCombos) {
            await connection.query(
                `INSERT INTO ticket_products (ticket_id, product_id, quantity, unit_price)
                 VALUES (?, ?, ?, ?)`,
                [insertTicket.insertId, combo.product_id, combo.quantity, combo.unit_price]
            );
        }

        // ============================================
        // 7. LƯU GHẾ ĐÃ ĐẶT
        // ============================================
        for (const seat of seats) {
            await connection.query(
                `INSERT INTO booked_seats
                    (showtime_id, ticket_id, seat_number)
                VALUES (?, ?, ?)`,
                [showtimeId, insertTicket.insertId, seat]
    );
}

        // ============================================
        // 8. TAO QR CHUYEN KHOAN NGAN HANG
        // ============================================
        let payment = {
            method: paymentMethod,
            status: "pending",
            qrCodeUrl: null,
            transferContent: null
        };

        if (paymentMethod === "bank_qr") {
            const transferContent = `TOON ${code}`;
            const amount = Math.round(total);
            const qrParams = new URLSearchParams({
                amount: String(amount),
                addInfo: transferContent,
                accountName: "NGO QUANG LONG"
            });
            const qrCodeUrl = `https://img.vietqr.io/image/TCB-50512792005-compact2.png?${qrParams.toString()}`;

            // Luu noi dung chuyen khoan de admin doi chieu voi giao dich thuc te.
            await connection.query(
                "UPDATE tickets SET payment_order_id = ? WHERE id = ?",
                [transferContent, insertTicket.insertId]
            );

            payment = {
                method: "bank_qr",
                status: "pending",
                qrCodeUrl,
                transferContent,
                bankName: "Techcombank",
                accountNumber: "50512792005",
                accountName: "NGÔ QUANG LONG",
                amount
            };
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            message: paymentMethod === "cash" ? "Đã giữ chỗ. Vui lòng thanh toán tại quầy lễ tân." : "Đã tạo mã QR. Vui lòng chuyển khoản và chờ quản trị viên xác nhận.",
            payment,
            ticket: {
                id: insertTicket.insertId,
                code,
                ticket_code: code,
                customer: req.user.full_name,
                movieTitle: showtime.movie_title,
                roomName: showtime.room_name,
                startTime: showtime.start_time,
                seats,
                combos: savedCombos,
                total,
                status: "pending_payment",
                payment_method: paymentMethod,
                payment_status: "pending"
            }
        });
    } catch (error) {
        if (connection && transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Lỗi rollback:", rollbackError);
            }
        }

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Có ghế vừa được người khác đặt. Vui lòng chọn lại."
            });
        }

        console.error("Lỗi tạo vé:", error);

        return res.status(500).json({
            message: "Không thể hoàn tất đặt vé"
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
};



// ============================================
// DANH SÁCH TẤT CẢ VÉ ĐÃ ĐẶT DÀNH CHO ADMIN
// ============================================
exports.getAllTicketsAdmin = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT
                t.id,
                t.ticket_code,
                t.seats,
                t.combos,
                t.total,
                t.status,
                t.payment_method,
                t.payment_status,
                t.payment_order_id,
                t.payment_trans_id,
                t.created_at,
                u.full_name,
                u.email,
                s.start_time,
                s.price,
                m.title AS movie_title,
                r.name AS room_name
             FROM tickets t
             JOIN users u ON u.id = t.user_id
             JOIN showtimes s ON s.id = t.showtime_id
             JOIN movies m ON m.id = s.movie_id
             JOIN rooms r ON r.id = s.room_id
             ORDER BY t.created_at DESC`
        );

        return res.json(rows.map((row) => ({
            ...row,
            seats: typeof row.seats === "string" ? JSON.parse(row.seats) : row.seats,
            combos: typeof row.combos === "string" ? JSON.parse(row.combos) : row.combos
        })));
    } catch (error) {
        console.error("Get all tickets for admin:", error);
        return res.status(500).json({
            message: "Không thể tải danh sách vé đã đặt"
        });
    }
};

// ============================================
// LẤY DANH SÁCH VÉ CỦA USER
// ============================================
exports.getMyTickets = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT
                t.id,
                t.ticket_code,
                t.seats,
                t.combos,
                t.total,
                t.status,
                t.payment_method,
                t.payment_status,
                t.created_at,
                s.start_time,
                s.price,
                m.title AS movie_title,
                r.name AS room_name
             FROM tickets t
             JOIN showtimes s ON s.id = t.showtime_id
             JOIN movies m ON m.id = s.movie_id
             JOIN rooms r ON r.id = s.room_id
             WHERE t.user_id = ?
             ORDER BY t.created_at DESC`,
            [req.user.id]
        );

        return res.json(
            rows.map((row) => ({
                ...row,
                seats:
                    typeof row.seats === "string"
                        ? JSON.parse(row.seats)
                        : row.seats,
                combos:
                    typeof row.combos === "string"
                        ? JSON.parse(row.combos)
                        : row.combos
            }))
        );
    } catch (error) {
        console.error("Lỗi lấy vé:", error);

        return res.status(500).json({
            message: "Không thể tải danh sách vé"
        });
    }
};

// ============================================
// KIỂM TRA MÃ VÉ
// ============================================
exports.checkMyTicket = async (req, res) => {
    try {
        const code = String(req.params.code || "")
            .trim()
            .toUpperCase();

        const [rows] = await db.query(
            `SELECT
                t.id,
                t.ticket_code,
                t.seats,
                t.combos,
                t.total,
                t.status,
                t.payment_method,
                t.payment_status,
                t.created_at,
                s.start_time,
                m.title AS movie_title,
                r.name AS room_name
             FROM tickets t
             JOIN showtimes s ON s.id = t.showtime_id
             JOIN movies m ON m.id = s.movie_id
             JOIN rooms r ON r.id = s.room_id
             WHERE t.ticket_code = ?
               AND t.user_id = ?`,
            [code, req.user.id]
        );

        if (!rows.length) {
            return res.status(404).json({
                message: "Không tìm thấy vé thuộc tài khoản của bạn"
            });
        }

        const row = rows[0];

        return res.json({
            ...row,
            seats:
                typeof row.seats === "string"
                    ? JSON.parse(row.seats)
                    : row.seats,
            combos:
                typeof row.combos === "string"
                    ? JSON.parse(row.combos)
                    : row.combos
        });
    } catch (error) {
        console.error("Lỗi kiểm tra vé:", error);

        return res.status(500).json({
            message: "Không thể kiểm tra vé"
        });
    }
};


// Nhan vien/Admin xac nhan khach da thanh toan tien mat tai quay.
exports.confirmCashPayment = async (req, res) => {
    try {
        const ticketId = Number(req.params.id);
        if (!Number.isInteger(ticketId) || ticketId <= 0) return res.status(400).json({ message: "Ma ve khong hop le" });
        const [result] = await db.query(
            `UPDATE tickets SET payment_status = 'paid', status = 'valid'
             WHERE id = ? AND payment_method = 'cash' AND payment_status = 'pending'`,
            [ticketId]
        );
        if (!result.affectedRows) return res.status(404).json({ message: "Khong tim thay ve cho thanh toan tien mat" });
        return res.json({ message: "Da xac nhan thanh toan tai quay" });
    } catch (error) {
        console.error("Confirm cash payment:", error);
        return res.status(500).json({ message: "Khong the xac nhan thanh toan" });
    }
};


// Danh sach don QR dang cho admin doi soat thu cong.
exports.getPendingBankPayments = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT
                t.id, t.ticket_code, t.total, t.seats, t.combos,
                t.payment_order_id, t.created_at,
                u.full_name, u.email,
                s.start_time, m.title AS movie_title, r.name AS room_name
             FROM tickets t
             JOIN users u ON u.id = t.user_id
             JOIN showtimes s ON s.id = t.showtime_id
             JOIN movies m ON m.id = s.movie_id
             JOIN rooms r ON r.id = s.room_id
             WHERE t.payment_method = 'bank_qr'
               AND t.payment_status = 'pending'
             ORDER BY t.created_at ASC`
        );
        return res.json(rows.map((row) => ({
            ...row,
            seats: typeof row.seats === 'string' ? JSON.parse(row.seats) : row.seats,
            combos: typeof row.combos === 'string' ? JSON.parse(row.combos) : row.combos
        })));
    } catch (error) {
        console.error("Get pending bank payments:", error);
        return res.status(500).json({ message: "Khong the tai danh sach thanh toan QR" });
    }
};

// Admin chi xac nhan sau khi tu kiem tra tien da vao tai khoan ngan hang.
exports.confirmBankPayment = async (req, res) => {
    try {
        const ticketId = Number(req.params.id);
        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).json({ message: "Ma ve khong hop le" });
        }
        const [result] = await db.query(
            `UPDATE tickets
             SET payment_status = 'paid', status = 'valid'
             WHERE id = ? AND payment_method = 'bank_qr' AND payment_status = 'pending'`,
            [ticketId]
        );
        if (!result.affectedRows) {
            return res.status(404).json({ message: "Don khong ton tai hoac da duoc xu ly" });
        }
        return res.json({ message: "Da xac nhan chuyen khoan va phat hanh ve" });
    } catch (error) {
        console.error("Confirm bank payment:", error);
        return res.status(500).json({ message: "Khong the xac nhan thanh toan" });
    }
};

// Tu choi giao dich: giai phong ghe va hoan lai so luong san pham da tru.
exports.rejectBankPayment = async (req, res) => {
    let connection;
    let started = false;
    try {
        const ticketId = Number(req.params.id);
        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            return res.status(400).json({ message: "Ma ve khong hop le" });
        }
        connection = await db.getConnection();
        await connection.beginTransaction();
        started = true;

        const [tickets] = await connection.query(
            `SELECT id FROM tickets
             WHERE id = ? AND payment_method = 'bank_qr' AND payment_status = 'pending'
             FOR UPDATE`,
            [ticketId]
        );
        if (!tickets.length) {
            await connection.rollback();
            started = false;
            return res.status(404).json({ message: "Don khong ton tai hoac da duoc xu ly" });
        }

        const [items] = await connection.query(
            "SELECT product_id, quantity FROM ticket_products WHERE ticket_id = ?",
            [ticketId]
        );
        for (const item of items) {
            await connection.query(
                "UPDATE products SET quantity = quantity + ? WHERE id = ?",
                [Number(item.quantity), item.product_id]
            );
        }
        await connection.query("DELETE FROM booked_seats WHERE ticket_id = ?", [ticketId]);
        await connection.query(
            `UPDATE tickets SET payment_status = 'rejected', status = 'payment_failed' WHERE id = ?`,
            [ticketId]
        );

        await connection.commit();
        started = false;
        return res.json({ message: "Da tu choi thanh toan; ghe va ton kho da duoc giai phong" });
    } catch (error) {
        if (connection && started) {
            try { await connection.rollback(); } catch (_) {}
        }
        console.error("Reject bank payment:", error);
        return res.status(500).json({ message: "Khong the tu choi thanh toan" });
    } finally {
        if (connection) connection.release();
    }
};
