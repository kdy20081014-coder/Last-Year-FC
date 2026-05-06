const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const app = express();

// --- [수정 1] 포트 설정 ---
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// --- [수정 2] 정적 파일 설정 ---
// public 폴더 안의 index.html, style.css 등을 자동으로 읽어옵니다.
app.use(express.static(path.join(__dirname, "public")));

// 1. DB 연결 (나중에 MongoDB Atlas 주소로 교체하세요)
const mongoURI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/football";

mongoose.connect(mongoURI)
    .then(() => console.log("🍃 MongoDB 연결 성공!"))
    .catch(err => console.error("❌ DB 연결 실패:", err));

// 2. 데이터 모델
const Player = mongoose.model("Player", { name: String, position: String });
const Match = mongoose.model("Match", { date: String, players: Array });

// 3. 평점 계산 공식
function calculateRating(p) {
    let rating = 0;
    if (p.position === "GK") {
        rating = 4 + 1.8 * Math.sqrt(p.saves || 0);
    } else {
        rating = 3 + 1.7 * Math.sqrt(p.goals || 0) + 1.3 * Math.sqrt(p.assists || 0);
    }
    return Number(Math.min(10, Math.max(3, rating)).toFixed(2));
}

// --- API 리스트 ---

app.get("/api/players", async (req, res) => {
    const players = await Player.find();
    res.send(players);
});

app.post("/api/players", async (req, res) => {
    const newPlayer = new Player(req.body);
    await newPlayer.save();
    res.send({ success: true });
});

app.delete("/api/players/:id", async (req, res) => {
    await Player.findByIdAndDelete(req.params.id);
    res.send({ success: true });
});

app.post("/api/match", async (req, res) => {
    const { players } = req.body;
    const updatedPlayers = players.map(p => ({ ...p, rating: calculateRating(p) }));
    const newMatch = new Match({ date: new Date().toLocaleDateString(), players: updatedPlayers });
    await newMatch.save();
    res.send({ success: true });
});

app.get("/api/matches", async (req, res) => {
    const matches = await Match.find().sort({ _id: -1 });
    res.send(matches);
});

app.delete("/api/match/:id", async (req, res) => {
    await Match.findByIdAndDelete(req.params.id);
    res.send({ success: true });
});

app.get("/api/stats", async (req, res) => {
    const matches = await Match.find();
    const stats = {};
    matches.forEach(m => {
        m.players.forEach(p => {
            if (!stats[p.name]) stats[p.name] = { name: p.name, pos: p.position, total: 0, count: 0, goals: 0, assists: 0 };
            stats[p.name].total += p.rating;
            stats[p.name].count += 1;
            stats[p.name].goals += (p.goals || 0);
            stats[p.name].assists += (p.assists || 0);
        });
    });
    const result = Object.values(stats).map(p => ({ ...p, avg: (p.total / p.count).toFixed(2) })).sort((a, b) => b.avg - a.avg);
    res.send(result);
});

app.post("/api/login", (req, res) => {
    if (req.body.id === "kdy081014" && req.body.pw === "rlaehddus1!") res.send({ success: true });
    else res.send({ success: false });
});

// --- [수정 3] 가장 안전한 메인 페이지 호출 방식 ---
// 특정 주소가 없을 때 기본적으로 index.html을 보여줍니다.
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// --- [수정 4] 서버 실행 ---
app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 서버 오픈! 포트: ${PORT}`);
});