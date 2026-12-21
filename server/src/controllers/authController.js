const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { httpError, asyncH } = require('../utils/helpers');

const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const out = (u) => ({ token: sign(u), user: { name: u.name, email: u.email } });

exports.signup = asyncH(async (req, res) => {
  const { name, email, password } = req.body;
  if (!name?.trim() || !email?.trim() || !password) throw httpError(400, 'Please fill in all the fields.');
  if (password.length < 6) throw httpError(400, 'Password must be at least 6 characters.');
  const exists = await User.findOne({ email: email.toLowerCase().trim() });
  if (exists) throw httpError(409, 'An account with this email already exists. Please log in.');
  const user = await User.create({ name: name.trim(), email, password: await bcrypt.hash(password, 10) });
  res.status(201).json(out(user));
});

exports.login = asyncH(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw httpError(400, 'Please enter your email and password.');
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(password, user.password))) throw httpError(400, 'Incorrect email or password.');
  res.json(out(user));
});