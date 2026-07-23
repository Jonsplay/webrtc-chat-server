const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

// Health check endpoint (Server को 24x7 एक्टिव रखने के लिए)
app.get('/', (req, res) => {
  res.send('Node.js WebRTC & Chat Server is Running!');
});

// 10 यूज़र्स का फ़िक्स डेटाबेस (1001 से 1010)
const registeredUsers = {
  "1001": { pass: "1234", name: "User 1" },
  "1002": { pass: "1234", name: "User 2" },
  "1003": { pass: "1234", name: "User 3" },
  "1004": { pass: "1234", name: "User 4" },
  "1005": { pass: "1234", name: "User 5" },
  "1006": { pass: "1234", name: "User 6" },
  "1007": { pass: "1234", name: "User 7" },
  "1008": { pass: "1234", name: "User 8" },
  "1009": { pass: "1234", name: "User 9" },
  "1010": { pass: "1234", name: "User 10" }
};

let activeSockets = {}; // extension -> socketId

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // 1. लॉगिन
  socket.on('login', (data, callback) => {
    const { ext, pass } = data;
    if (registeredUsers[ext] && registeredUsers[ext].pass === pass) {
      activeSockets[ext] = socket.id;
      socket.extension = ext;
      console.log(`Extension ${ext} logged in`);
      callback({ success: true, name: registeredUsers[ext].name });
      
      // सभी को ऑनलाइन लिस्ट अपडेट भेजें
      io.emit('online-users', Object.keys(activeSockets));
    } else {
      callback({ success: false, message: "Invalid Extension or Password" });
    }
  });

  // 2. 💬 Text Chat Message भेजना
  socket.on('send-message', (data) => {
    const targetSocket = activeSockets[data.targetExt];
    const messageData = {
      fromExt: socket.extension,
      message: data.message,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // प्राप्त करने वाले को मैसेज भेजें
    if (targetSocket) {
      io.to(targetSocket).emit('receive-message', messageData);
    }
  });

  // 3. 📞 WebRTC Signaling (Calls)
  socket.on('make-call', (data) => {
    const calleeSocket = activeSockets[data.targetExt];
    if (calleeSocket) {
      io.to(calleeSocket).emit('incoming-call', {
        fromExt: data.fromExt,
        offer: data.offer
      });
    } else {
      socket.emit('call-failed', { message: "User Offline / Invalid Extension" });
    }
  });

  socket.on('answer-call', (data) => {
    const callerSocket = activeSockets[data.targetExt];
    if (callerSocket) {
      io.to(callerSocket).emit('call-answered', { answer: data.answer });
    }
  });

  socket.on('reject-call', (data) => {
    const callerSocket = activeSockets[data.targetExt];
    if (callerSocket) {
      io.to(callerSocket).emit('call-rejected');
    }
  });

  socket.on('ice-candidate', (data) => {
    const targetSocket = activeSockets[data.targetExt];
    if (targetSocket) {
      io.to(targetSocket).emit('ice-candidate', { candidate: data.candidate });
    }
  });

  socket.on('end-call', (data) => {
    const targetSocket = activeSockets[data.targetExt];
    if (targetSocket) {
      io.to(targetSocket).emit('call-ended');
    }
  });

  socket.on('disconnect', () => {
    if (socket.extension) {
      delete activeSockets[socket.extension];
      console.log(`Extension ${socket.extension} disconnected`);
      io.emit('online-users', Object.keys(activeSockets));
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
