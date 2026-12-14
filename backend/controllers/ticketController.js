
const crypto = require("crypto");
const db = require("../config/db");
const axios = require("axios");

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
        const paymentMethod = String(req.body.payment_method || "momo").toLowerCase();

        if (!["momo", "cash"].includes(paymentMethod)) {
            return res.status(400).json({ message: "Phương thức thanh toán không hợp lệ" });
        }
        if (paymentMethod === "momo" && !(process.env.MOMO_PARTNER_CODE && process.env.MOMO_ACCESS_KEY && process.env.MOMO_SECRET_KEY && process.env.MOMO_IPN_URL && process.env.MOMO_REDIRECT_URL)) {
            return res.status(503).json({ message: "Chưa cấu hình thông tin MoMo Sandbox trên máy chủ" });
        }

        // Kiểm tra dữ liệu cơ bản
        if (
            !Number.isInteger(userId) ||
            userId <= 0 ||
            !Number.isInteger(showtimeId) ||
            showtimeId <= 0 ||
            !seats.length ||
            seats.some((seat) => !/^[A-H](10|[1-9])$/.test(seat)) ||
            !Number.isFinite(total) ||
            total < 0
        ) {
            return res.status(400).json({
                message: "Thông tin đặt vé không hợp lệ"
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
        // 7. TAO YEU CAU THANH TOAN
        // ============================================
        let payment = { method: paymentMethod, status: "pending", payUrl: null, qrCodeUrl: null };
        if (paymentMethod === "momo") {
            const partnerCode = process.env.MOMO_PARTNER_CODE;
            const accessKey = process.env.MOMO_ACCESS_KEY;
            const secretKey = process.env.MOMO_SECRET_KEY;
            const requestId = `${Date.now()}${crypto.randomBytes(3).toString("hex")}`;
            const orderId = code;
            const amount = String(Math.round(total));
            const orderInfo = `Thanh toan ve ${code}`;
            const redirectUrl = process.env.MOMO_REDIRECT_URL;
            const ipnUrl = process.env.MOMO_IPN_URL;
            const requestType = "payWithMethod";
            const extraData = "";
            const rawSignature = `accessKey=${accessKey}&amount=${amount}&extraData=${extraData}&ipnUrl=${ipnUrl}&orderId=${orderId}&orderInfo=${orderInfo}&partnerCode=${partnerCode}&redirectUrl=${redirectUrl}&requestId=${requestId}&requestType=${requestType}`;
            const signature = crypto.createHmac("sha256", secretKey).update(rawSignature).digest("hex");
            const momoPayload = {
                partnerCode, requestId, amount, orderId, orderInfo,
                redirectUrl, ipnUrl, requestType, extraData, signature, lang: "vi",
                autoCapture: true
            };
            const momoUrl = process.env.MOMO_API_URL || "https://test-payment.momo.vn/v2/gateway/api/create";
            const momoResponse = await axios.post(momoUrl, momoPayload, { timeout: 30000 });
            const momoData = momoResponse.data || {};
            if (Number(momoData.resultCode) !== 0 || !momoData.payUrl) {
                throw new Error(momoData.message || "MoMo không tạo được yêu cầu thanh toán");
            }
            await connection.query("UPDATE tickets SET payment_order_id = ? WHERE id = ?", [orderId, insertTicket.insertId]);
            payment = { method: "momo", status: "pending", payUrl: momoData.payUrl, qrCodeUrl: momoData.qrCodeUrl || null };
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            message: paymentMethod === "cash" ? "Đã giữ chỗ. Vui lòng thanh toán tại quầy lễ tân." : "Đã tạo yêu cầu thanh toán MoMo.",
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


// MoMo IPN: chi cap nhat trang thai sau khi xac minh chu ky tu MoMo.
exports.momoIpn = async (req, res) => {
    try {
        const body = req.body || {};
        const accessKey = process.env.MOMO_ACCESS_KEY;
        const secretKey = process.env.MOMO_SECRET_KEY;
        if (!accessKey || !secretKey) return res.status(503).json({ message: "MoMo chua duoc cau hinh" });
        const raw = `accessKey=${accessKey}&amount=${body.amount}&extraData=${body.extraData || ""}&message=${body.message || ""}&orderId=${body.orderId}&orderInfo=${body.orderInfo}&orderType=${body.orderType}&partnerCode=${body.partnerCode}&payType=${body.payType}&requestId=${body.requestId}&responseTime=${body.responseTime}&resultCode=${body.resultCode}&transId=${body.transId}`;
        const expected = crypto.createHmac("sha256", secretKey).update(raw).digest("hex");
        const actual = String(body.signature || "");
        if (actual.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) {
            return res.status(400).json({ message: "Chu ky MoMo khong hop le" });
        }
        const paid = Number(body.resultCode) === 0;
        await db.query(
            `UPDATE tickets SET payment_status = ?, status = ?, payment_trans_id = ? WHERE payment_order_id = ? AND payment_method = 'momo'`,
            [paid ? "paid" : "failed", paid ? "valid" : "payment_failed", String(body.transId || ""), String(body.orderId)]
        );
        return res.json({ message: "IPN received" });
    } catch (error) {
        console.error("MoMo IPN:", error);
        return res.status(500).json({ message: "Khong xu ly duoc IPN" });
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
