process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://lokacia:lokacia@localhost:5432/lokacia_test';
process.env.QUEUE_DRIVER = 'inline';
process.env.JOBS_ENABLED = 'false';
process.env.LEGACY_PORTAL = 'true';
process.env.DODO_API_KEY = 'test_key';
process.env.DODO_MODE = 'test';
process.env.DODO_WEBHOOK_SECRET = 'whsec_bG9rYWNpYS10ZXN0LXNlY3JldA==';
process.env.DODO_PRODUCT_STANDARD = 'pdt_standard';
process.env.DODO_PRODUCT_BUSINESS = 'pdt_business';
process.env.SMS_PROVIDER = 'mock'; // tests never reach a real SMS gateway
process.env.ANTHROPIC_API_KEY = '';
process.env.STORAGE_DIR = require('node:path').resolve(__dirname, '../../../storage-test');
