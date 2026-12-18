const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');

const register = asyncHandler(async (req, res) => {
  const data = await authService.register(req.body);
  return res.status(201).json({
    success: true,
    data,
    message: 'Account registered successfully',
  });
});

const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.body);
  return res.status(200).json({
    success: true,
    data,
    message: 'Logged in successfully',
  });
});

const me = asyncHandler(async (req, res) => {
  const user = typeof req.user.toJSON === 'function' ? req.user.toJSON() : req.user;
  return res.status(200).json({
    success: true,
    data: { user },
    message: 'Authenticated user retrieved',
  });
});

module.exports = {
  register,
  login,
  me,
};
