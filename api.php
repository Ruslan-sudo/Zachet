<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Подключение к БД
function getDBConnection() {
    $configs = [
        ['host' => 'localhost', 'user' => 'root', 'pass' => '', 'db' => 'food_delivery'],
        ['host' => '127.0.0.1', 'user' => 'root', 'pass' => '', 'db' => 'food_delivery'],
        ['host' => 'localhost', 'user' => 'root', 'pass' => 'root', 'db' => 'food_delivery'],
    ];
    
    foreach ($configs as $config) {
        try {
            $pdo = new PDO(
                "mysql:host={$config['host']};dbname={$config['db']};charset=utf8",
                $config['user'],
                $config['pass'],
                [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
            );
            return $pdo;
        } catch(PDOException $e) {
            continue;
        }
    }
    throw new Exception("Не удалось подключиться к БД");
}

try {
    $pdo = getDBConnection();
} catch(Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Ошибка подключения к БД']);
    exit;
}

$action = $_GET['action'] ?? '';

// ПОЛУЧЕНИЕ МЕНЮ (с остатками)
if ($action === 'getMenu') {
    try {
        $stmt = $pdo->query("SELECT id, name, description, price, category, stock FROM menu_items ORDER BY category, id");
        $items = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        echo json_encode(['success' => true, 'data' => $items]);
    } catch(Exception $e) {
        echo json_encode(['success' => false, 'message' => 'Ошибка загрузки меню']);
    }
    exit;
}

// ПРОВЕРКА ОСТАТКОВ
if ($action === 'checkStock') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['items'])) {
        echo json_encode(['success' => false, 'message' => 'Нет данных для проверки']);
        exit;
    }
    
    try {
        $outOfStock = [];
        foreach ($input['items'] as $item) {
            $stmt = $pdo->prepare("SELECT name, stock FROM menu_items WHERE id = ?");
            $stmt->execute([$item['id']]);
            $product = $stmt->fetch();
            
            if ($product && $product['stock'] < $item['quantity']) {
                $outOfStock[] = [
                    'id' => $item['id'],
                    'name' => $product['name'],
                    'available' => $product['stock'],
                    'requested' => $item['quantity']
                ];
            }
        }
        
        if (empty($outOfStock)) {
            echo json_encode(['success' => true, 'message' => 'Все товары в наличии']);
        } else {
            echo json_encode(['success' => false, 'outOfStock' => $outOfStock]);
        }
    } catch(Exception $e) {
        echo json_encode(['success' => false, 'message' => 'Ошибка проверки остатков']);
    }
    exit;
}

// СОЗДАНИЕ ЗАКАЗА (с проверкой и списанием остатков)
if ($action === 'createOrder') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['customer_name']) || empty($input['customer_phone']) || empty($input['delivery_address'])) {
        echo json_encode(['success' => false, 'message' => 'Заполните все поля']);
        exit;
    }
    
    if (empty($input['items'])) {
        echo json_encode(['success' => false, 'message' => 'Корзина пуста']);
        exit;
    }
    
    try {
        $pdo->beginTransaction();
        
        // Сначала проверяем остатки
        foreach ($input['items'] as $item) {
            $stmt = $pdo->prepare("SELECT stock FROM menu_items WHERE id = ? FOR UPDATE");
            $stmt->execute([$item['id']]);
            $currentStock = $stmt->fetchColumn();
            
            if ($currentStock < $item['quantity']) {
                $stmt = $pdo->prepare("SELECT name FROM menu_items WHERE id = ?");
                $stmt->execute([$item['id']]);
                $productName = $stmt->fetchColumn();
                
                throw new Exception("Товар '{$productName}' доступен в количестве {$currentStock} шт");
            }
        }
        
        // Списываем остатки
        foreach ($input['items'] as $item) {
            $stmt = $pdo->prepare("UPDATE menu_items SET stock = stock - ? WHERE id = ?");
            $stmt->execute([$item['quantity'], $item['id']]);
            
            // Логируем списание
            $stmt = $pdo->prepare("INSERT INTO stock_movements (menu_item_id, quantity_change, reason) VALUES (?, ?, ?)");
            $stmt->execute([$item['id'], -$item['quantity'], "Заказ #{$input['customer_name']}"]);
        }
        
        // Считаем общую сумму
        $total = 0;
        foreach ($input['items'] as $item) {
            $total += $item['price'] * $item['quantity'];
        }
        
        // Сохраняем заказ
        $stmt = $pdo->prepare("INSERT INTO orders (customer_name, customer_phone, delivery_address, total_amount, status, created_at) 
                               VALUES (?, ?, ?, ?, 'new', NOW())");
        $stmt->execute([$input['customer_name'], $input['customer_phone'], $input['delivery_address'], $total]);
        $orderId = $pdo->lastInsertId();
        
        // Сохраняем позиции заказа
        $stmtItem = $pdo->prepare("INSERT INTO order_items (order_id, menu_item_id, quantity, price) VALUES (?, ?, ?, ?)");
        foreach ($input['items'] as $item) {
            $stmtItem->execute([$orderId, $item['id'], $item['quantity'], $item['price']]);
        }
        
        $pdo->commit();
        
        echo json_encode(['success' => true, 'message' => 'Заказ успешно оформлен! Номер заказа: #' . $orderId]);
    } catch(Exception $e) {
        $pdo->rollBack();
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
    }
    exit;
}

// ПОПОЛНЕНИЕ ОСТАТКОВ (для админа)
if ($action === 'updateStock') {
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['item_id']) || !isset($input['quantity'])) {
        echo json_encode(['success' => false, 'message' => 'Неверные данные']);
        exit;
    }
    
    try {
        $stmt = $pdo->prepare("UPDATE menu_items SET stock = stock + ? WHERE id = ?");
        $stmt->execute([$input['quantity'], $input['item_id']]);
        
        // Логируем пополнение
        $stmt = $pdo->prepare("INSERT INTO stock_movements (menu_item_id, quantity_change, reason) VALUES (?, ?, ?)");
        $stmt->execute([$input['item_id'], $input['quantity'], "Пополнение склада"]);
        
        echo json_encode(['success' => true, 'message' => 'Остатки обновлены']);
    } catch(Exception $e) {
        echo json_encode(['success' => false, 'message' => 'Ошибка обновления остатков']);
    }
    exit;
}

echo json_encode(['success' => false, 'message' => 'Неизвестное действие']);
?>