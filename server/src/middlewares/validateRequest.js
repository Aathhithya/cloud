function formatIssues(issues, fallbackTarget) {
  return issues.map((issue) => ({
    path: issue.path && issue.path.length > 0 ? issue.path.join('.') : fallbackTarget,
    message: issue.message,
    code: issue.code,
  }));
}

function validateRequest(schemas) {
  const targetSchemas =
    schemas && typeof schemas.safeParse === 'function' ? { body: schemas } : schemas || {};

  return (req, res, next) => {
    const targets = ['params', 'query', 'body'];

    for (const target of targets) {
      const schema = targetSchemas[target];
      if (!schema) continue;

      const rawValue = target === 'body' ? req.body ?? {} : req[target] ?? {};
      const result = schema.safeParse(rawValue);

      if (!result.success) {
        const issues = result.error.issues || [];
        const details = formatIssues(issues, target);

        const unsafeIssue = issues.find(
          (issue) => issue.params && issue.params.errorCode === 'UNSAFE_URL'
        );
        const isOnlyUnsafeUrl =
          Boolean(unsafeIssue) &&
          issues.every((issue) => issue.params && issue.params.errorCode === 'UNSAFE_URL');

        if (isOnlyUnsafeUrl) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'UNSAFE_URL',
              message: unsafeIssue.message,
              details,
            },
          });
        }

        return res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: details[0]?.message || 'Validation failed',
            details,
          },
        });
      }

      if (target === 'query') {
        Object.keys(req.query).forEach((key) => delete req.query[key]);
        Object.assign(req.query, result.data);
      } else {
        req[target] = result.data;
      }
    }

    return next();
  };
}

module.exports = validateRequest;
