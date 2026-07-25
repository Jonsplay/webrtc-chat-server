const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

// CORS Allow for all origins (Netlify etc.)
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

let users = {};

io.on("connection", (socket) => {
  console.log("⚡ User Connected:", socket.id);

  socket.on("register_user", (userId) => {
    users[userId] = socket.id;
    console.log(`👤 Registered User: ${userId} -> ${socket.id}`);
  });

  socket.on("call_user", (data) => {
    const targetSocketId = users[data.receiverId];
    if (targetSocketId) {
      io.to(targetSocketId).emit("incoming_call", {
        callerId: data.callerId,
        offer: data.offer
      });
    }
  });

  socket.on("webrtc_signal", (data) => {
    const targetSocketId = users[data.targetId];
    if (targetSocketId) {
      io.to(targetSocketId).emit("webrtc_signal", data);
    }
  });

  socket.on("send_message", (data) => {
    const targetSocketId = users[data.receiverId];
    if (targetSocketId) {
      io.to(targetSocketId).emit("receive_message", {
        senderId: data.senderId,
        message: data.message
      });
    }
  });

  socket.on("disconnect", () => {
    for (let userId in users) {
      if (users[userId] === socket.id) {
        delete users[userId];
        break;
      }
    }
  });
});

app.get("/", (req, res) => {
  res.send("SkyLine Server Running!");
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server on port ${PORT}`);
});
