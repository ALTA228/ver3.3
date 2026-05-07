const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();

// Налаштування middleware
app.use(cors());
app.use(express.json());

// Підключення до бази VitalSync_Project
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'pohomov38',
    database: 'VitalSync_Project'
});

db.connect(err => {
    if (err) console.error('Помилка підключення до MySQL:', err);
    else console.log('Підключено до бази VitalSync');
});

// --- МАРШРУТ РЕЄСТРАЦІЇ / ВХОДУ ---
app.post('/api/register', (req, res) => {
    const { login, password } = req.body;

    db.query("SELECT * FROM Users WHERE login = ?", [login], (err, results) => {
        if (err) return res.status(500).json({ error: "Помилка бази даних" });

        if (results.length > 0) {
            if (results[0].password === password) {
                return res.json({ success: true, userId: results[0].id });
            } else {
                return res.status(401).json({ error: "Невірний пароль для цього логіна" });
            }
        } else {
            const sqlUser = "INSERT INTO Users (login, password) VALUES (?, ?)";
            db.query(sqlUser, [login, password], (err, result) => {
                if (err) return res.status(500).json({ error: "Не вдалося створити користувача" });

                const newUserId = result.insertId;
                const sqlProfile = "INSERT INTO Profiles (user_id, age, weight, height, water_liters) VALUES (?, 0, 0, 0, 0)";

                db.query(sqlProfile, [newUserId], (err) => {
                    if (err) return res.status(500).json({ error: "Не вдалося створити профіль" });
                    res.json({ success: true, userId: newUserId });
                });
            });
        }
    });
});

// --- МАРШРУТ ДЛЯ ДАШБОРДУ ---
app.get('/api/dashboard/:id', (req, res) => {
    const userId = req.params.id;
    db.query('SELECT * FROM v_user_dashboard WHERE user_id = ?', [userId], (err, results) => {
        if (err) return res.status(500).send(err);
        res.json(results[0]);
    });
});

// --- МАРШРУТ ОНОВЛЕННЯ ДАНИХ (ВИПРАВЛЕНИЙ) ---
app.post('/api/update', (req, res) => {
    const { userId, weight, height, steps, sleep, water, kcal } = req.body;

    // 1. Оновлюємо антропометрію в Profiles
    const sqlProfile = "UPDATE Profiles SET weight = ?, height = ?, water_liters = ? WHERE user_id = ?";
    db.query(sqlProfile, [weight, height, water, userId], (err) => {
        if (err) return res.status(500).send(err);

        // 2. Оновлюємо Активність та Калорії (ВИПРАВЛЕНО: 3 знаки "?" для 3-х змінних)
        const sqlActivity = `
            INSERT INTO Activity_Logs (user_id, date, steps, distance_km, calories_burned) 
            VALUES (?, CURDATE(), 0, ?, ?) 
            ON DUPLICATE KEY UPDATE distance_km = VALUES(distance_km), calories_burned = VALUES(calories_burned)`;

        db.query(sqlActivity, [userId, steps, kcal], (err) => {
            if (err) return res.status(500).send(err);

            // 3. Оновлюємо Сон
            const sqlSleep = `
                INSERT INTO Sleep_Logs (user_id, date, hours) 
                VALUES (?, CURDATE(), ?) 
                ON DUPLICATE KEY UPDATE hours = VALUES(hours)`;

            db.query(sqlSleep, [userId, sleep], (err) => {
                if (err) return res.status(500).send(err);
                res.json({ success: true });
            });
        });
    });
});

app.listen(3000, () => console.log('Сервер VitalSync працює на http://localhost:3000'));