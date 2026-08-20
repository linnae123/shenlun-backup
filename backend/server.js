// backend/server.js
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DB_PATH = path.join(__dirname, 'db.json');

app.use(cors());
app.use(express.json());

// 读取数据库
const readDB = () => {
    if (!fs.existsSync(DB_PATH)) {
        fs.writeFileSync(DB_PATH, JSON.stringify({ cards: [] }));
    }
    return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
};

// 写入数据库
const writeDB = (data) => fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));

// 初始化数据（第一次运行自动注入你图片里的题库）
app.get('/api/init', (req, res) => {
    let db = readDB();
    if (db.cards.length === 0) {
        const baseDB = [
            { id: 1, category: "社会管理", keyword: "提升数字素养", expression: "领导既要培养互联网思维，提升信息化应用能力" },
            { id: 2, category: "社会管理", keyword: "基层下沉", expression: "将基层党员引入居民小组，落实党支部下沉小组" },
            { id: 3, category: "社会管理", keyword: "精细化管理", expression: "将管理内容进一步具体化、细化，并落实到部门严格履行" },
            { id: 4, category: "社会管理", keyword: "信息互通共享", expression: "坚决反对垄断企业发展的行政垄断，赋予平等发展的权利" },
            // ... 你可以在此数组继续添加你自己的词条
        ];
        db.cards = baseDB.map(item => ({
            ...item,
            repetitions: 0,
            ease: 2.5,
            interval: 0,
            dueDate: new Date().toDateString()
        }));
        writeDB(db);
    }
    res.json(db);
});

// 获取今日需复习的卡片
app.get('/api/cards/today', (req, res) => {
    const db = readDB();
    const today = new Date().toDateString();
    const todayCards = db.cards.filter(c => c.dueDate === today);
    // 如果今天没卡片，顺手补3个最近未学的
    if (todayCards.length === 0) {
        const sorted = [...db.cards].sort((a, b) => a.ease - b.ease);
        return res.json(sorted.slice(0, 3));
    }
    res.json(todayCards);
});

// 更新复习状态 (SM-2 算法)
app.post('/api/cards/review', (req, res) => {
    const { id, quality } = req.body; // quality: 1(模糊), 2(需复习), 3(轻松)
    const db = readDB();
    const index = db.cards.findIndex(c => c.id === id);
    if (index === -1) return res.status(404).json({ error: "卡片不存在" });

    let card = db.cards[index];
    let interval = 0;
    let ease = card.ease;

    if (quality === 1) {
        card.repetitions = 0;
        interval = 0;
    } else {
        card.repetitions += 1;
        if (card.repetitions === 1) interval = 1;
        else if (card.repetitions === 2) interval = 6;
        else interval = Math.round(card.interval * ease);
        ease = ease + (0.1 - (3 - quality) * (0.08 + (3 - quality) * 0.02));
        if (ease < 1.3) ease = 1.3;
    }

    card.ease = ease;
    card.interval = interval;
    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + interval);
    card.dueDate = nextDate.toDateString();

    db.cards[index] = card;
    writeDB(db);
    res.json({ success: true, card });
});

app.listen(PORT, () => console.log(`✅ 后端服务已启动: http://localhost:${PORT}`));