import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const ASSETS_DIR = path.join(__dirname, 'seed-assets');

const BUCKET_MAPPINGS = [
  {
    localDir: path.join(ASSETS_DIR, 'book-covers'),
    bucket: 'book-covers',
    prefix: 'seed',
    allowedExtensions: new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']),
  },
  {
    localDir: path.join(ASSETS_DIR, 'author-portraits'),
    bucket: 'author-images',
    prefix: 'seed',
    allowedExtensions: new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']),
  },
  {
    localDir: path.join(ASSETS_DIR, 'publisher-logos'),
    bucket: 'publisher-logos',
    prefix: 'seed',
    allowedExtensions: new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg']),
  },
];

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
};

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function collectFiles() {
  const uploads = [];
  for (const mapping of BUCKET_MAPPINGS) {
    if (!fs.existsSync(mapping.localDir)) {
      throw new Error(`Missing local asset directory: ${mapping.localDir}`);
    }
    const entries = fs.readdirSync(mapping.localDir, { withFileTypes: true });
    const files = entries
      .filter((entry) => entry.isFile())
      .map((entry) => entry.name)
      .sort();

    for (const fileName of files) {
      const ext = path.extname(fileName).toLowerCase();
      if (!mapping.allowedExtensions.has(ext)) continue;
      uploads.push({
        bucket: mapping.bucket,
        localPath: path.join(mapping.localDir, fileName),
        storagePath: `${mapping.prefix}/${fileName}`,
        contentType: MIME_TYPES[ext] || 'application/octet-stream',
      });
    }
  }
  return uploads;
}

async function createAuthenticatedClient() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey =
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl) {
    throw new Error(
      'Missing VITE_SUPABASE_URL (or SUPABASE_URL) in environment or .env.'
    );
  }

  if (serviceRoleKey) {
    console.log('Authenticating with SUPABASE_SERVICE_ROLE_KEY...');
    return createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!anonKey || !adminEmail || !adminPassword) {
    throw new Error(
      [
        'Storage upload requires either:',
        '  1) SUPABASE_SERVICE_ROLE_KEY in your environment, OR',
        '  2) VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) plus ADMIN_EMAIL and ADMIN_PASSWORD environment variables.',
      ].join('\n')
    );
  }

  console.log(`Signing in as admin (${adminEmail}) using project anon/publishable key...`);
  const client = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await client.auth.signInWithPassword({
    email: adminEmail,
    password: adminPassword,
  });

  if (error) {
    throw new Error(`Admin sign-in failed: ${error.message}`);
  }

  return client;
}

async function main() {
  loadEnvFile(path.join(PROJECT_ROOT, '.env'));
  loadEnvFile(path.join(PROJECT_ROOT, '.env.local'));

  const dryRun = process.argv.includes('--dry-run');
  const uploads = collectFiles();

  console.log(`Found ${uploads.length} asset files to upload across ${BUCKET_MAPPINGS.length} buckets.`);

  if (dryRun) {
    for (const item of uploads) {
      console.log(`[DRY RUN] ${item.localPath} -> ${item.bucket}/${item.storagePath} (${item.contentType})`);
    }
    return;
  }

  const supabase = await createAuthenticatedClient();

  let uploadedCount = 0;
  let failedCount = 0;
  const sampleUrls = [];

  for (const item of uploads) {
    const fileBuffer = fs.readFileSync(item.localPath);
    const { error } = await supabase.storage
      .from(item.bucket)
      .upload(item.storagePath, fileBuffer, {
        contentType: item.contentType,
        cacheControl: '3600',
        upsert: true,
      });

    if (error) {
      failedCount += 1;
      console.error(`[FAIL] ${item.bucket}/${item.storagePath}: ${error.message}`);
      continue;
    }

    uploadedCount += 1;
    const { data: publicData } = supabase.storage
      .from(item.bucket)
      .getPublicUrl(item.storagePath);

    if (sampleUrls.length < 3 && publicData?.publicUrl) {
      sampleUrls.push(publicData.publicUrl);
    }
    console.log(`[OK]   ${item.bucket}/${item.storagePath}`);
  }

  console.log('');
  console.log(`Upload complete: ${uploadedCount} succeeded, ${failedCount} failed.`);

  if (sampleUrls.length > 0) {
    console.log('Sample public URLs:');
    for (const url of sampleUrls) {
      console.log(`  - ${url}`);
    }
  }

  if (failedCount > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
