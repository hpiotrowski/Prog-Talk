const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const passport = require('passport');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const http = require("http");
const https = require("https");
const fs = require("fs");
const app = express();
const port = process.env.PORT || 3000;
const mongoURI = process.env.MONGODB_URI;
const sessionSecret = process.env.SESSION_SECRET;
const topics = require('./controllers/topicController');
const auth = require('./controllers/authController');
const users = require('./controllers/userController');
const posts = require('./controllers/postController');
const admin = require('./controllers/adminController');
const tags = require('./controllers/tagController');
const notifications = require('./controllers/notificationController');
const { Server } = require("socket.io");

let server;
const sslKeyPath = path.join(__dirname, 'ssl', 'key.pem');
const sslCertPath = path.join(__dirname, 'ssl', 'cert.pem');

if (fs.existsSync(sslKeyPath) && fs.existsSync(sslCertPath)) {
  const sslOptions = {
    key: fs.readFileSync(sslKeyPath),
    cert: fs.readFileSync(sslCertPath)
  };
  server = https.createServer(sslOptions, app);
  console.log('SSL certificate');
} else {
  server = http.createServer(app);
  console.log('No SSL certificates ');
}


const io = new Server(server, {
  cors: { origin: true, credentials: true },
});
app.set('io', io)//wstrzykniecei obiektu do aplikacji


const sessionMiddleware = session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
  },
  store: MongoStore.create({
    mongoUrl: mongoURI,
  }),
});

io.engine.use(sessionMiddleware); //sesja dodana do socket

io.on("connection", (socket) => {
  const sess = socket.request.session;
  if (!sess?.passport?.user) {
    console.log('Socket rejected :', socket.id);
    socket.disconnect(true);
    return;
  }
  console.log('Socket connected:', socket.id, 'user:', sess.passport.user);
  socket.on('join-admin', () => {
    socket.join('admins');
    console.log('Socket joined admins:', socket.id);
  });
  socket.on('join', (topicId) => {
    socket.join(topicId);
    console.log('Socket joined topic:', topicId, socket.id);
  });
  socket.on('disconnect', () => {
    console.log('Socket disconnected:', socket.id);
  });
})

if (!mongoURI) {
  console.error('Missing MONGODB_URI in environment');
  process.exit(1);
}

if (!sessionSecret) {
  console.error('Missing SESSION_SECRET in environment');
  process.exit(1);
}

mongoose.connect(mongoURI)
  .then(() => {
    console.log('Connected to MongoDB');
  })
  .catch((error) => {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  });

app.use(cors({
  origin: true,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


app.use(sessionMiddleware); //czyta sesje

app.use(passport.initialize());
app.use(passport.session()); //bez tego req.session.passport.user 

app.use('/api/users', users)
app.use('/api/topics', topics);
app.use('/api/auth', auth);
app.use('/api/posts', posts);
app.use('/api/admin', admin);
app.use('/api/tags', tags);
app.use('/api/notifications', notifications);

app.use(express.static(path.join(__dirname, '../frontend/dist'))); //gdzie szukac plikow static


app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/dist/index.html')); //co nie zostalo obsluzone
});

server.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
