const { z } = require('zod');

const registerSchema = z.object({
  name: z
    .string({ invalid_type_error: 'Name must be a string' })
    .trim()
    .max(100, 'Name must be at most 100 characters')
    .optional()
    .default(''),
  email: z
    .string({ required_error: 'Email is required', invalid_type_error: 'Email must be a string' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address')
    .max(254, 'Email must be at most 254 characters'),
  password: z
    .string({ required_error: 'Password is required', invalid_type_error: 'Password must be a string' })
    .min(6, 'Password must be at least 6 characters')
    .max(128, 'Password must be at most 128 characters'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required', invalid_type_error: 'Email must be a string' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z
    .string({ required_error: 'Password is required', invalid_type_error: 'Password must be a string' })
    .min(1, 'Password is required')
    .max(128, 'Password must be at most 128 characters'),
});

module.exports = {
  registerSchema,
  loginSchema,
};
