const express = require('express');
const router = express.Router();
const User = require('../schemas/User');
const Notification = require('../schemas/Notification');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');



// Registration
router.post('/register', async (req, res) => {
    const { username, email, password, confirmPassword } = req.body;
    const normalizedEmail = String(email || '').toLowerCase().trim();

    const emailRegex = /^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/;
    if (!username || !normalizedEmail || !password || !confirmPassword) {
        return res.status(400).json({ message: 'username, email, and password are required' });
    }

    if (!emailRegex.test(normalizedEmail)) { //sprawdzamy regex
        return res.status(400).json({ message: 'Invalid email format' });
    }
    //czy hasal identyczne
    if (password !== confirmPassword) return res.status(400).json({ message: "passwords dont match" })
    try {
        const userCheck = await User.findOne({ email: normalizedEmail });
        //czy jus istnieje
        if (userCheck) return res.status(409).json({ message: "email already registered" })
        //hash
        const hash = await bcrypt.hash(password, 10);
        //utworzenie nowego uzytkownika
        const user = new User({ username, email: normalizedEmail, password: hash });
        await user.save();


        const admins = await User.find({ role: 'admin' });
        //powiadomienia
        if (admins.length > 0) {
            const notifs = admins.map(admin => ({
                userId: admin._id,
                type: 'registration',
                message: `New registration request: ${user.username} (${user.email})`,
            }));
            await Notification.insertMany(notifs);
        }

        const io = req.app.get('io')
        if (io) {
            io.to('admins').emit('admin:registration', { username: user.username, email: user.email })
        }
        res.status(201).json({ id: user.id, username: user.username, email: user.email });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ message: 'Registration error' });
    }
});


passport.use(new LocalStrategy({ usernameField: 'email' }, async (email, password, done) => {
    try {

        const normalizedEmail = String(email || '').toLowerCase().trim()

        const user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            return done(null, false, { message: 'Invalid email or password' });
        }
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return done(null, false, { message: 'Invalid email or password' });
        }
        if (user.isBanned) {
            return done(null, false, { message: 'User is banned' });
        }
        return done(null, user);//serialize user 
    } catch (error) {
        return done(error);
    }
}));

passport.serializeUser((user, cb) => {
    process.nextTick(() => cb(null, { id: user.id, username: user.username }));
});
passport.deserializeUser((user, cb) => {
    process.nextTick(() => cb(null, user));
});


router.post('/login', (req, res, next) => {
    passport.authenticate('local', (err, user, info) => {
        if (err) {
            return next(err);
        }
        if (!user) {
            return res.status(401).json({ message: info?.message || 'Invalid email or password' });
        }
        req.logIn(user, (err) => {
            if (err) {
                return next(err);
            }
            const safeUser = {
                id: req.user.id,
                username: req.user.username,
                email: req.user.email,
                role: req.user.role,
                registrationStatus: req.user.registrationStatus,
                isActive: req.user.isActive,
                isBanned: req.user.isBanned,
            };
            res.json({ message: 'Logged in', user: safeUser });
        });
    })(req, res, next);
});


router.post('/logout', (req, res, next) => {
    req.logout((err) => {
        if (err) return next(err);
        res.json({ message: 'Logged out' });
    });
});


router.get('/me', async (req, res) => {
    if (!req.user) return res.json({ user: null })
    try {
        const user = await User.findById(req.user.id).select(
            'username email role registrationStatus isActive isBanned'
        );
        if (!user) return res.json({ user: null })
        res.json({
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
                registrationStatus: user.registrationStatus,
                isActive: user.isActive,
                isBanned: user.isBanned,
            }
        })
    } catch (error) {
        console.error('Auth me error:', error);
        res.status(500).json({ message: 'Server error' });
    }
})


module.exports = router;
