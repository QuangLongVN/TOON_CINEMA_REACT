import { useCallback, useEffect, useState } from "react";
import { RefreshCw, CheckCircle2, XCircle, Clock3 } from "lucide-react";
import { ticketAPI } from "../services/api";

const money = (value) => Number(value || 0).toLocaleString("vi-VN") + " đ";

export default function Payments() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const load = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const response = await ticketAPI.getPendingBank();
            setItems(Array.isArray(response.data) ? response.data : []);
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải danh sách thanh toán.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    async function confirm(item) {
        const ok = window.confirm(`Xác nhận đã nhận ${money(item.total)} từ giao dịch ${item.payment_order_id || item.ticket_code}? Chỉ xác nhận nếu bạn đã kiểm tra tiền vào tài khoản.`);
        if (!ok) return;
        try {
            setBusyId(item.id);
            setMessage("");
            await ticketAPI.confirmBank(item.id);
            setMessage(`Đã xác nhận thanh toán cho vé ${item.ticket_code}.`);
            await load();
        } catch (err) {
            setError(err.response?.data?.message || "Không thể xác nhận thanh toán.");
        } finally {
            setBusyId(null);
        }
    }

    async function reject(item) {
        const ok = window.confirm(`Từ chối giao dịch ${item.ticket_code}? Ghế sẽ được giải phóng và sản phẩm được hoàn lại kho.`);
        if (!ok) return;
        try {
            setBusyId(item.id);
            setMessage("");
            await ticketAPI.rejectBank(item.id);
            setMessage(`Đã từ chối thanh toán ${item.ticket_code}.`);
            await load();
        } catch (err) {
            setError(err.response?.data?.message || "Không thể từ chối thanh toán.");
        } finally {
            setBusyId(null);
        }
    }

    return (
        <section style={{ background: "#fff", borderRadius: 16, padding: 22, boxShadow: "0 8px 24px rgba(80,50,120,.06)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
                <div>
                    <h2 style={{ margin: 0 }}>Thanh toán QR đang chờ</h2>
                    <p style={{ margin: "6px 0 0", color: "#716782", fontSize: 13 }}>Đối chiếu giao dịch trong tài khoản Techcombank trước khi xác nhận.</p>
                </div>
                <button type="button" onClick={load} disabled={loading} style={{ border: 0, borderRadius: 9, padding: "10px 14px", background: "#f3e8ff", color: "#6d28d9", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 7 }}><RefreshCw size={16}/> Làm mới</button>
            </div>
            {error && <div style={{ padding: 12, borderRadius: 9, background: "#fef2f2", color: "#b91c1c", marginBottom: 12 }}>{error}</div>}
            {message && <div style={{ padding: 12, borderRadius: 9, background: "#f0fdf4", color: "#15803d", marginBottom: 12 }}>{message}</div>}
            {loading ? <p>Đang tải danh sách...</p> : items.length === 0 ? (
                <div style={{ textAlign: "center", padding: 40, color: "#716782" }}><CheckCircle2 size={34}/><p>Không có giao dịch QR nào đang chờ xác nhận.</p></div>
            ) : (
                <div style={{ display: "grid", gap: 14 }}>
                    {items.map((item) => (
                        <article key={item.id} style={{ border: "1px solid #eee5fa", borderRadius: 13, padding: 16, display: "grid", gap: 10 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                                <div><strong style={{ color: "#6d28d9" }}>{item.ticket_code}</strong><div style={{ fontSize: 13, color: "#716782", marginTop: 4 }}>{item.full_name} · {item.email}</div></div>
                                <strong style={{ fontSize: 19 }}>{money(item.total)}</strong>
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 8, fontSize: 13 }}>
                                <div><b>Phim:</b> {item.movie_title}</div>
                                <div><b>Phòng:</b> {item.room_name}</div>
                                <div><b>Suất:</b> {new Date(item.start_time).toLocaleString("vi-VN")}</div>
                                <div><b>Ghế:</b> {(item.seats || []).join(", ")}</div>
                                <div><b>Nội dung CK:</b> <span style={{ color: "#6d28d9", fontWeight: 700 }}>{item.payment_order_id || "Không có"}</span></div>
                                <div><b>Tạo lúc:</b> {new Date(item.created_at).toLocaleString("vi-VN")}</div>
                            </div>
                            {(item.combos || []).length > 0 && <div style={{ fontSize: 13, color: "#716782" }}>Sản phẩm: {item.combos.map((x) => `${x.name} × ${x.quantity}`).join(", ")}</div>}
                            <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
                                <button type="button" disabled={busyId === item.id} onClick={() => confirm(item)} style={{ border: 0, borderRadius: 9, padding: "10px 14px", background: "#15803d", color: "white", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 7 }}><CheckCircle2 size={16}/> Xác nhận đã nhận tiền</button>
                                <button type="button" disabled={busyId === item.id} onClick={() => reject(item)} style={{ border: 0, borderRadius: 9, padding: "10px 14px", background: "#fee2e2", color: "#b91c1c", fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 7 }}><XCircle size={16}/> Từ chối giao dịch</button>
                            </div>
                            <div style={{ fontSize: 12, color: "#9a6700", display: "flex", alignItems: "center", gap: 6 }}><Clock3 size={14}/> Chỉ xác nhận sau khi đã kiểm tra tiền thực tế vào tài khoản ngân hàng.</div>
                        </article>
                    ))}
                </div>
            )}
        </section>
    );
}
