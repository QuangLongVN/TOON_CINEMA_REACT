import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Link, Navigate } from "react-router-dom";
import api from "./services/api";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import Dashboard from "./components/Dashboard";

import Movies from "./pages/Movies";
import Rooms from "./pages/Rooms";
import Showtimes from "./pages/Showtimes";
import Seats from "./pages/Seats";
import Products from "./pages/Products";
import UserHome from "./pages/UserHome";
import Payments from "./pages/Payments";
import Tickets from "./pages/Tickets";
import NotificationHost from "./components/NotificationHost";

function AdminRoute({ children }) {
    const [checking, setChecking] = useState(true);
    const [allowed, setAllowed] = useState(false);

    useEffect(() => {
        let active = true;

        async function verifyAdmin() {
            const token = localStorage.getItem("toon_token");

            if (!token) {
                if (active) setChecking(false);
                return;
            }

            try {
                // Xác minh tài khoản và quyền admin trực tiếp với backend.
                const response = await api.get("/api/auth/me");
                const user = response.data?.user;

                if (active && String(user?.role || "").toLowerCase() === "admin") {
                    localStorage.setItem("toon_user", JSON.stringify(user));
                    setAllowed(true);
                }
            } catch (error) {
                console.error("Không thể xác minh quyền quản trị:", error);
                localStorage.removeItem("toon_token");
                localStorage.removeItem("toon_user");
            } finally {
                if (active) setChecking(false);
            }
        }

        verifyAdmin();
        return () => {
            active = false;
        };
    }, []);

    if (checking) {
        return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>Đang xác minh quyền quản trị...</div>;
    }

    if (!allowed) return <Navigate to="/" replace />;
    return children;
}

function AdminLayout() {
    const [active, setActive] = useState("dashboard");

    function renderPage() {
        switch (active) {
            case "movies":
                return <Movies />;
            case "rooms":
                return <Rooms />;
            case "showtimes":
                return <Showtimes />;
            case "seats":
                return <Seats />;
            case "products":
                return <Products />;
            case "payments":
                return <Payments />;
            case "tickets":
                return <Tickets />;
            default:
                return <Dashboard />;
        }
    }

    return (
        <div className="app-layout">
            <Sidebar active={active} setActive={setActive} />

            <main className="main-content">
                <Header active={active} />

                <div style={{ padding: "12px 35px 0", display: "flex", justifyContent: "flex-end" }}>
                    <Link
                        to="/"
                        style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "#7c3aed",
                            textDecoration: "none",
                            background: "#f3e8ff",
                            padding: "6px 14px",
                            borderRadius: "8px"
                        }}
                    >
                        ← Xem trang khách hàng (User)
                    </Link>
                </div>

                <div className="page-content">{renderPage()}</div>
            </main>
        </div>
    );
}

export default function App() {
    return (
        <BrowserRouter>
            <NotificationHost />
            <Routes>
                <Route path="/" element={<UserHome />} />
                <Route path="/admin/*" element={<AdminRoute><AdminLayout /></AdminRoute>} />
            </Routes>
        </BrowserRouter>
    );
}