-- Chay tren database toon_cinema hien tai de bo sung thanh toan.
-- Kiem tra truoc khi chay: cac cot nay chua ton tai.
USE toon_cinema;

ALTER TABLE tickets
    ADD COLUMN payment_method VARCHAR(20) NOT NULL DEFAULT 'cash',
    ADD COLUMN payment_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    ADD COLUMN payment_order_id VARCHAR(64) NULL,
    ADD COLUMN payment_trans_id VARCHAR(64) NULL;

CREATE UNIQUE INDEX uq_tickets_payment_order ON tickets(payment_order_id);

-- Ve cu duoc coi la da thanh toan de khong doi trang thai cac ve da phat hanh.
UPDATE tickets
SET payment_status = 'paid', status = 'valid'
WHERE payment_status = 'pending' AND status = 'valid';

-- Tao bang trung gian de products co quan he voi tickets.
CREATE TABLE IF NOT EXISTS ticket_products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ticket_products_ticket (ticket_id),
    INDEX idx_ticket_products_product (product_id),
    CONSTRAINT fk_ticket_products_ticket FOREIGN KEY (ticket_id)
        REFERENCES tickets(id) ON DELETE CASCADE,
    CONSTRAINT fk_ticket_products_product FOREIGN KEY (product_id)
        REFERENCES products(id) ON DELETE RESTRICT
);

-- Neu tickets chua co hai khoa ngoai, them bang lenh rieng:
-- ALTER TABLE tickets ADD CONSTRAINT fk_tickets_user
--     FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT;
-- ALTER TABLE tickets ADD CONSTRAINT fk_tickets_showtime
--     FOREIGN KEY (showtime_id) REFERENCES showtimes(id) ON DELETE RESTRICT;
