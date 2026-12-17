CREATE DATABASE IF NOT EXISTS toon_cinema
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE toon_cinema;

-- Bảng phim
CREATE TABLE IF NOT EXISTS movies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    genre VARCHAR(100),
    duration INT,
    description TEXT,
    poster VARCHAR(500),
    status VARCHAR(50) DEFAULT 'Đang chiếu',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Bảng phòng chiếu
CREATE TABLE IF NOT EXISTS rooms (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    total_seats INT NOT NULL DEFAULT 80,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Bảng suất chiếu
CREATE TABLE IF NOT EXISTS showtimes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    movie_id INT NOT NULL,
    room_id INT NOT NULL,
    start_time DATETIME NOT NULL,
    price DECIMAL(10,2) DEFAULT 0,

    FOREIGN KEY (movie_id) REFERENCES movies(id)
        ON DELETE CASCADE,

    FOREIGN KEY (room_id) REFERENCES rooms(id)
        ON DELETE CASCADE
);

-- Bảng ghế đã đặt
CREATE TABLE IF NOT EXISTS booked_seats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    showtime_id INT NOT NULL,
    ticket_id INT NULL,
    seat_number VARCHAR(10) NOT NULL,
    booked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_booked_seats_ticket (ticket_id),

    FOREIGN KEY (showtime_id) REFERENCES showtimes(id)
        ON DELETE CASCADE,

    UNIQUE (showtime_id, seat_number)
);

-- Bảng sản phẩm
CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(10,2) NOT NULL DEFAULT 0,
    quantity INT DEFAULT 0,
    image VARCHAR(500),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Bảng tài khoản (tạo nếu hệ thống chưa có)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NULL,
    google_id VARCHAR(100) NULL UNIQUE,
    role VARCHAR(20) NOT NULL DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Bảng vé: lưu mã vé thật và gắn với tài khoản đã đặt
CREATE TABLE IF NOT EXISTS tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_code VARCHAR(32) NOT NULL UNIQUE,
    user_id INT NOT NULL,
    showtime_id INT NOT NULL,
    seats JSON NOT NULL,
    combos JSON NULL,
    total DECIMAL(12,2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending_payment',
    payment_method VARCHAR(20) NOT NULL DEFAULT 'cash',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    payment_order_id VARCHAR(64) NULL UNIQUE,
    payment_trans_id VARCHAR(64) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_tickets_user (user_id),
    INDEX idx_tickets_showtime (showtime_id),

    CONSTRAINT fk_tickets_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_tickets_showtime
        FOREIGN KEY (showtime_id) REFERENCES showtimes(id)
        ON DELETE RESTRICT
);

-- Bang trung gian lien ket ve voi san pham/combo
CREATE TABLE IF NOT EXISTS ticket_products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_ticket_products_ticket (ticket_id),
    INDEX idx_ticket_products_product (product_id),

    CONSTRAINT fk_ticket_products_ticket
        FOREIGN KEY (ticket_id) REFERENCES tickets(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_ticket_products_product
        FOREIGN KEY (product_id) REFERENCES products(id)
        ON DELETE RESTRICT
);
