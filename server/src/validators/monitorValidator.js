const { z } = require('zod');
const urlSafety = require('../utils/urlSafety');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const ALLOWED_INTERVALS = [30, 60, 300];
const MONITOR_STATUSES = ['PENDING', 'UP', 'DEGRADED', 'DOWN', 'PAUSED'];

function runUrlSafetyCheck(urlString) {
  const fn =
    typeof urlSafety === 'function'
      ? urlSafety
      : urlSafety.validateUrlSafety || urlSafety.assertSafeUrl || urlSafety.checkUrlSafety;

  if (typeof fn !== 'function') {
    throw new Error('urlSafety utility must export validateUrlSafety or assertSafeUrl');
  }

  try {
    const result = fn(urlString);
    if (result && typeof result === 'object' && result.safe === false) {
      return {
        safe: false,
        message: result.reason || result.message || 'URL is blocked by SSRF safety policy',
      };
    }
    return { safe: true };
  } catch (err) {
    return {
      safe: false,
      message: err.message || 'URL is blocked by SSRF safety policy',
    };
  }
}

const safeUrlSchema = z
  .string({ required_error: 'URL is required', invalid_type_error: 'URL must be a string' })
  .trim()
  .min(1, 'URL is required')
  .max(2048, 'URL must be at most 2048 characters')
  .url('Invalid URL format')
  .superRefine((val, ctx) => {
    const check = runUrlSafetyCheck(val);
    if (!check.safe) {
      ctx.addIssue({
        code: 'custom',
        message: check.message,
        params: { errorCode: 'UNSAFE_URL' },
      });
    }
  });

const baseMonitorShape = {
  name: z
    .string({ required_error: 'Monitor name is required', invalid_type_error: 'Monitor name must be a string' })
    .trim()
    .min(1, 'Monitor name is required')
    .max(100, 'Monitor name must be at most 100 characters'),
  url: safeUrlSchema,
  method: z.enum(['GET', 'HEAD'], {
    errorMap: () => ({ message: 'Method must be GET or HEAD' }),
  }),
  intervalSeconds: z
    .number({ invalid_type_error: 'intervalSeconds must be a number' })
    .int('intervalSeconds must be an integer')
    .refine((val) => ALLOWED_INTERVALS.includes(val), {
      message: 'intervalSeconds must be 30, 60, or 300',
    }),
  timeoutMs: z
    .number({ invalid_type_error: 'timeoutMs must be a number' })
    .int('timeoutMs must be an integer')
    .min(1000, 'timeoutMs must be at least 1000')
    .max(15000, 'timeoutMs must be at most 15000'),
  expectedStatus: z
    .number({ invalid_type_error: 'expectedStatus must be a number' })
    .int('expectedStatus must be an integer')
    .min(100, 'expectedStatus must be between 100 and 599')
    .max(599, 'expectedStatus must be between 100 and 599'),
  degradedThresholdMs: z
    .number({ invalid_type_error: 'degradedThresholdMs must be a number' })
    .int('degradedThresholdMs must be an integer')
    .min(50, 'degradedThresholdMs must be at least 50'),
  isActive: z.boolean({ invalid_type_error: 'isActive must be a boolean' }),
};

const createMonitorSchema = z.object({
  name: baseMonitorShape.name,
  url: baseMonitorShape.url,
  method: baseMonitorShape.method.default('GET'),
  intervalSeconds: baseMonitorShape.intervalSeconds.default(60),
  timeoutMs: baseMonitorShape.timeoutMs.default(5000),
  expectedStatus: baseMonitorShape.expectedStatus.default(200),
  degradedThresholdMs: baseMonitorShape.degradedThresholdMs.default(1500),
  isActive: baseMonitorShape.isActive.default(true),
});

const updateMonitorSchema = z
  .object(baseMonitorShape)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

const monitorIdParamSchema = z.object({
  id: z.string().regex(OBJECT_ID_REGEX, 'Invalid monitor ID format'),
});

const listMonitorsQuerySchema = z.object({
  search: z.string().trim().max(100, 'Search query is too long').optional(),
  status: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.enum(MONITOR_STATUSES).optional()
  ),
});

module.exports = {
  createMonitorSchema,
  updateMonitorSchema,
  monitorIdParamSchema,
  listMonitorsQuerySchema,
};
