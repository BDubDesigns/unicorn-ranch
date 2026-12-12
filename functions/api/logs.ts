// POST /api/logs: the grown-ups' menu's Send logs (and the ?perf card's Send). Kept in the LOGS KV
// namespace (bound on the Pages project, preview and production) for logs.upload.keepDays; there's
// no way to read a log back through the site (qc-kit README: logs, "Reading a log back").
import { logsEndpoint } from '@qcfailed/kit/logs/endpoint';
import { logs, logsSchema } from '../../src/data/logs';

export const onRequest = logsEndpoint(logsSchema.parse(logs).upload);
