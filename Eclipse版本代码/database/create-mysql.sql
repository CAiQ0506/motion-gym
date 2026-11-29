-- Run as a MySQL administrator and use a dedicated user for the application.
CREATE DATABASE IF NOT EXISTS motion_gym CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
-- Spring Boot applies src/main/resources/schema.sql on startup.

