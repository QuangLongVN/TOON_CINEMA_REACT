-- Chay mot lan tren database toon_cinema hien tai
USE toon_cinema;

ALTER TABLE users
    MODIFY COLUMN password VARCHAR(255) NULL,
    ADD COLUMN google_id VARCHAR(100) NULL UNIQUE;
