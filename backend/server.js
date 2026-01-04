const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const passport = require('passport');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const http=require("http")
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
const { Server } = require("socket.io");

const server = http.createServer(app);


const io = new Server(server, {
  cors: { origin: true, credentials: true },
});
app.set('io',io)

io.on("connection",(socket)=>{
  socket.on('join-admin',()=>socket.join('admins'))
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


app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false, 
    sameSite: 'lax',
  },
  store: MongoStore.create({
    mongoUrl: mongoURI,
  }),
}));

app.use(passport.initialize());
app.use(passport.session());

app.use('/users',users)
app.use('/topics', topics);
app.use('/auth', auth);
app.use('/posts', posts);
app.use('/admin', admin);
app.use('/tags', tags);
server.listen(port, () => {
  console.log(`Server is running on port ${port}`);
});
