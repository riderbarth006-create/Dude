const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.get("/host", (_, res) => res.sendFile(path.join(__dirname, "public", "host.html")));
app.get("/play", (_, res) => res.sendFile(path.join(__dirname, "public", "play.html")));
app.get("/", (_, res) => res.redirect("/host"));
app.get("/health", (_, res) => res.status(200).send("ok"));

let room = null;
let nextPlayerId = 1;
const crypto = require("crypto");
const hostToken = () => crypto.randomBytes(24).toString("hex");
const authorized = socket => room && socket.data.hostToken === room.hostToken;

function pin() { return String(Math.floor(100000 + Math.random() * 900000)); }
function publicState() {
  if (!room) return { exists: false };
  return {
    exists: true, pin: room.pin, status: room.status,
    questionIndex: room.questionIndex, total: room.questions.length,
    question: room.status === "question" ? (() => {
      const q = room.questions[room.questionIndex];
      return room.revealed ? q : { text:q.text, answers:q.answers, timeLimit:q.timeLimit };
    })() : null,
    revealed: room.revealed,
    players: room.players.map(p => ({ id:p.id, avatar:p.avatar, custom:p.custom, name:p.name, score:p.score, answered:p.answer !== null, answer:room.revealed ? p.answer : null })),
    scores: room.players.map(p => ({ id:p.id, avatar:p.avatar, custom:p.custom, name:p.name, score:p.score })).sort((a,b)=>b.score-a.score)
  };
}
function broadcast() { io.to("room").emit("state", publicState()); }

io.on("connection", socket => {
  socket.on("host:create", (payload, cb) => {
    const questions = Array.isArray(payload?.questions) ? payload.questions : [];
    if (!questions.length) return cb?.({ ok:false, error:"Add at least one question first." });
    if (room && !authorized(socket)) return cb?.({ok:false,error:"A host already owns this room."});
    if(room) { io.to("room").emit("room:closed"); io.in("room").socketsLeave("room"); }
    room = { hostToken:hostToken(), banned:new Set(), pin:pin(), status:"lobby", questions, questionIndex:-1, players:[], startedAt:null, timer:null, revealed:false };
    socket.join("room");
    socket.data.hostToken = room.hostToken;
    cb?.({ ok:true, pin:room.pin, token:room.hostToken });
    broadcast();
  });

  socket.on("host:resume", (token, cb) => {
    if (!room || token !== room.hostToken) return cb?.({ok:false,error:"No authorized game to resume."});
    socket.join("room"); socket.data.hostToken=token;
    cb?.({ok:true,pin:room.pin}); broadcast();
  });
  socket.on("host:kick", (id, cb) => {
    if(!authorized(socket) || room.status === "finished") return cb?.({ok:false});
    const p=room.players.find(p=>p.id===id); if(!p) return cb?.({ok:false});
    room.banned.add(p.clientKey); room.players=room.players.filter(x=>x!==p);
    const target=io.sockets.sockets.get(p.socketId);
    if(target){target.emit("player:kicked");target.leave("room");target.data.playerId=null;}
    broadcast(); cb?.({ok:true});
  });

  socket.on("player:join", ({pin:enteredPin, name, avatar, custom, clientKey}, cb) => {
    if (!room || String(enteredPin) !== room.pin) return cb?.({ok:false,error:"That game PIN isn't active. Check it and try again."});
    if(room.status!=="lobby") return cb?.({ok:false,error:"This game has already started."});
    if(typeof clientKey!=="string" || !clientKey || room.banned.has(clientKey)) return cb?.({ok:false,error:"You cannot join this room."});
    if(room.players.some(p=>p.socketId===socket.id)) return cb?.({ok:false,error:"Already joined."});
    const cleanName = String(name || "").trim().slice(0,18);
    if (!cleanName) return cb?.({ok:false,error:"Enter a nickname."});
    const player = { id:String(nextPlayerId++), socketId:socket.id, name:cleanName, clientKey, avatar:Number.isInteger(avatar)&&avatar>=0&&avatar<15?avatar:0, custom:Object.fromEntries(Object.entries({hat:5,glasses:3,mustache:3}).map(([k,max])=>[k,Number.isInteger(custom?.[k])&&custom[k]>=0&&custom[k]<=max?custom[k]:0])), score:0, answer:null };
    room.players.push(player);
    socket.join("room"); socket.data.playerId = player.id;
    cb?.({ok:true, playerId:player.id});
    socket.emit("state", publicState());
    broadcast();
  });

  socket.on("player:answer", ({choice}, cb) => {
    if (!room || room.status !== "question") return cb?.({ok:false,error:"The question isn't open."});
    const activeQuestion = room.questions[room.questionIndex];
    if (room.revealed || Date.now() - room.startedAt > activeQuestion.timeLimit * 1000) return cb?.({ok:false,error:"Time is up. Wait for the next question."});
    const p = room.players.find(x => x.socketId === socket.id);
    if (!p || p.answer !== null || !Number.isInteger(choice)) return cb?.({ok:false,error:"Your answer was already submitted."});
    const q = room.questions[room.questionIndex];
    if (choice < 0 || choice >= q.answers.length) return cb?.({ok:false,error:"Invalid answer."});
    p.answer = choice;
    if (choice === q.correct) {
      const elapsed = Date.now() - room.startedAt;
      const remaining = Math.max(0, q.timeLimit * 1000 - elapsed);
      p.score += 500 + Math.round(500 * remaining / (q.timeLimit * 1000));
    }
    cb?.({ok:true});
    broadcast();
  });

  socket.on("host:next", () => {
    if (!authorized(socket) || room.status === "finished") return;
    if (room.status === "question" && room.questionIndex >= room.questions.length - 1) {
      room.status = "finished"; room.revealed = true;
    } else {
      room.questionIndex++;
      room.status = "question"; room.startedAt = Date.now(); room.revealed = false;
      room.players.forEach(p => p.answer = null);
    }
    broadcast();
  });

  socket.on("host:reveal", () => {
    if (!authorized(socket) || room.status !== "question") return;
    room.revealed = true;
    io.to("room").emit("reveal", { correct: room.questions[room.questionIndex].correct });
    broadcast();
  });

  socket.on("host:reset", () => {
    if (!authorized(socket)) return;
    room.status = "lobby"; room.questionIndex = -1; room.players.forEach(p => {p.score=0;p.answer=null;});
    broadcast();
  });

  socket.on("disconnect", () => {
    if (room && room.status !== "finished") {
      room.players = room.players.filter(p => p.socketId !== socket.id);
      broadcast();
    }
  });
});

server.listen(PORT, () => console.log(`Broddster Trivia running on ${PORT}`));