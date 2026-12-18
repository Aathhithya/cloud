const { z } = require('zod');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;
const INCIDENT_STATUSES = ['OPEN', 'INVESTIGATING', 'RESOLVED'];
const INCIDENT_SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

const updateIncidentSchema = z
  .object({
    status: z.enum(INCIDENT_STATUSES).optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    runbookNotes: z
      .string({ invalid_type_error: 'runbookNotes must be a string' })
      .max(5000, 'runbookNotes must be at most 5000 characters')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field (status, severity, or runbookNotes) must be provided',
  });

const incidentIdParamSchema = z.object({
  id: z.string().regex(OBJECT_ID_REGEX, 'Invalid incident ID format'),
});

const listIncidentsQuerySchema = z.object({
  status: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.enum(INCIDENT_STATUSES).optional()
  ),
  monitorId: z.preprocess(
    (val) => (val === '' ? undefined : val),
    z.string().regex(OBJECT_ID_REGEX, 'Invalid monitorId format').optional()
  ),
});

module.exports = {
  updateIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
};
