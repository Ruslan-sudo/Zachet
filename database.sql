-- Удаляем старую базу если нужно (осторожно!)
-- DROP DATABASE IF EXISTS food_delivery;

-- Создаем базу данных
CREATE DATABASE IF NOT EXISTS food_delivery;
USE food_delivery;

-- Таблица товаров (меню)
CREATE TABLE IF NOT EXISTS menu_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL,
    category VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица заказов
CREATE TABLE IF NOT EXISTS orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    customer_name VARCHAR(100) NOT NULL,
    customer_phone VARCHAR(20) NOT NULL,
    delivery_address TEXT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    status ENUM('new', 'cooking', 'delivering', 'completed', 'cancelled') DEFAULT 'new',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Таблица состав заказа
CREATE TABLE IF NOT EXISTS order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    menu_item_id INT NOT NULL,
    quantity INT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
);

-- Очищаем таблицу от старых данных (опционально)
TRUNCATE TABLE menu_items;

-- Вставка тестовых блюд
INSERT INTO menu_items (name, description, price, category) VALUES
('Маргарита', 'Томатный соус, моцарелла, базилик', 450, 'Пицца'),
('Пепперони', 'Пикантная пепперони, моцарелла, томаты', 520, 'Пицца'),
('Четыре сыра', 'Дорблю, пармезан, моцарелла, горгонзола', 590, 'Пицца'),
('Гавайская', 'Курица, ананас, моцарелла', 490, 'Пицца'),
('Диабло', 'Острая пепперони, халапеньо, томатный соус', 580, 'Пицца'),
('Чизбургер', 'Говяжья котлета, сыр чеддер, салат, соус', 380, 'Бургеры'),
('Бургер BBQ', 'Двойная котлета, бекон, соус барбекю', 470, 'Бургеры'),
('Острый бургер', 'Котлета, халапеньо, сыр, салат', 420, 'Бургеры'),
('Вегетарианский бургер', 'Котлета из нута, авокадо, свежие овощи', 450, 'Бургеры'),
('Филадельфия', 'Лосось, сливочный сыр, огурец', 650, 'Роллы'),
('Калифорния', 'Краб, авокадо, огурец, икра тобико', 590, 'Роллы'),
('Унаги маки', 'Угорь, соус унаги, огурец', 550, 'Роллы'),
('Спайси туна', 'Туна, острый соус, огурец, кунжут', 620, 'Роллы'),
('Кола 0.5л', 'Газированный напиток', 120, 'Напитки'),
('Морс клюквенный', 'Домашний морс', 150, 'Напитки'),
('Лимонад', 'Свежий лимонад с мятой', 180, 'Напитки'),
('Сок апельсиновый', 'Натуральный сок', 130, 'Напитки');

-- Проверяем, что данные добавились
SELECT COUNT(*) as total_dishes FROM menu_items;