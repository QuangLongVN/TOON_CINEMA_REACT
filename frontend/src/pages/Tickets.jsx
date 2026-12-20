import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Ticket, Search } from "lucide-react";
import { ticketAPI } from "../services/api";

const money = (value) => Number(value || 0).toLocaleString("vi-VN") + " đ";

function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("vi-VN");
}

function paymentMethod(value) {
    if (value === "bank_qr") return "Chuyển khoản QR";
    if (value === "cash") return "Tiền mặt tại quầy";
    return value || "—";
}

function paymentStatus(value) {
    const map = {
        pending: "Chờ thanh toán",
        paid: "Đã thanh toán",
        rejected: "Bị từ chối"
    };
    return map[value] || value || "—";
}

function ticketStatus(value) {
    const map = {
        pending_payment: "Chờ thanh toán",
        valid: "Hợp lệ",
        payment_failed: "Thanh toán thất bại",
        cancelled: "Đã hủy"
    };
    return map[value] || value || "—";
}

export default function Tickets() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [keyword, setKeyword] = useState("");
    const [filter, setFilter] = useState("all");

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const response = await ticketAPI.getAllAdmin();
            setItems(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải danh sách vé.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    const filteredItems = useMemo(() => {
        const q = keyword.trim().toLowerCase();
        return items.filter((item) => {
            const matchesKeyword = !q || [
                item.ticket_code, item.full_name, item.email, item.movie_title
            ].some((value) => String(value || "").toLowerCase().includes(q));
            const matchesFilter =
                filter === "all" ||
                (filter === "pending" && item.payment_status === "pending") ||
                (filter === "paid" && item.payment_status === "paid") ||
                (filter === "rejected" && item.payment_status === "rejected");
            return matchesKeyword && matchesFilter;
        });
    }, [items, keyword, filter]);

    return (
        <section style={{ background: "#fff", borderRadius: 16, padding: 22, boxShadow: "0 8px 24px rgba(80,50,120,.06)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
                <div>
                    <h2 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}><Ticket size={22}/> Danh sách vé đã đặt</h2>
                    <p style={{ margin: "6px 0 0", color: "#716782", fontSize: 13 }}>Admin có thể tra cứu vé, thông tin khách hàng và trạng thái thanh toán.</p>
                </div>
                <button type="button" onClick={load} disabled={loading} style={{ border: 0, borderRadius: 9, padding: "10px 14px", background: "#f3e8ff", color: "#6d28d9", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 7 }}><RefreshCw size={16}/> Làm mới</button>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, border: "1px solid #e8e1f1", borderRadius: 9, padding: "0 11px", flex: "1 1 230px", minWidth: 180 }}>
                    <Search size={16} color="#8b7da3"/>
                    <input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm mã vé, khách hàng, email, phim..." style={{ border: 0, outline: 0, padding: "11px 0", width: "100%" }}/>
                </div>
                <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ border: "1px solid #e8e1f1", borderRadius: 9, padding: "10px 12px", background: "#fff" }}>
                    <option value="all">Tất cả trạng thái</option>
                    <option value="pending">Chờ thanh toán</option>
                    <option value="paid">Đã thanh toán</option>
                    <option value="rejected">Bị từ chối</option>
                </select>
            </div>

            {error && <div style={{ padding: 12, borderRadius: 9, background: "#fef2f2", color: "#b91c1c", marginBottom: 12 }}>{error}</div>}
            {loading ? <p>Đang tải danh sách vé...</p> : filteredItems.length === 0 ? (
                <div style={{ textAlign: "center", padding: 38, color: "#716782" }}>Không tìm thấy vé phù hợp.</div>
            ) : (
                <div style={{ display: "grid", gap: 13 }}>
                    {filteredItems.map((item) => (
                        <article key={item.id} style={{ border: "1px solid #eee5fa", borderRadius: 13, padding: 16, display: "grid", gap: 10 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                                <div>
                                    <strong style={{ color: "#6d28d9", fontSize: 16 }}>{item.ticket_code}</strong>
                                    <div style={{ fontSize: 13, color: "#716782", marginTop: 4 }}>{item.full_name || "Khách hàng"} · {item.email || "Không có email"}</div>
                                </div>
                                <strong style={{ fontSize: 19 }}>{money(item.total)}</strong>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 9, fontSize: 13, color: "#433b52" }}>
                                <div><b>Phim:</b> {item.movie_title}</div>
                                <div><b>Phòng:</b> {item.room_name}</div>
                                <div><b>Suất chiếu:</b> {formatDate(item.start_time)}</div>
                                <div><b>Ghế:</b> {(item.seats || []).join(", ") || "—"}</div>
                                <div><b>Thanh toán:</b> {paymentMethod(item.payment_method)}</div>
                                <div><b>Trạng thái thanh toán:</b> {paymentStatus(item.payment_status)}</div>
                                <div><b>Trạng thái vé:</b> {ticketStatus(item.status)}</div>
                                <div><b>Đặt lúc:</b> {formatDate(item.created_at)}</div>
                            </div>

                            {(item.combos || []).length > 0 && (
                                <div style={{ fontSize: 13, color: "#716782" }}>
                                    <b>Sản phẩm:</b> {item.combos.map((x) => `${x.name || "Sản phẩm"} × ${x.quantity}`).join(", ")}
                                </div>
                            )}
                            {item.payment_order_id && <div style={{ fontSize: 12, color: "#716782" }}><b>Nội dung chuyển khoản:</b> {item.payment_order_id}</div>}
                        </article>
                    ))}
                </div>
            )}
            <div style={{ marginTop: 15, color: "#81778e", fontSize: 12 }}>
                Hiển thị {filteredItems.length} / {items.length} vé.
            </div>
        </section>
    );
}
