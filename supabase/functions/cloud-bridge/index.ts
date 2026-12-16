// Supabase Edge Function: cloud-bridge
// Bridges Supabase Auth -> Firebase Custom Auth Token + AWS S3 Presigned URLs
// Deploy: supabase functions deploy cloud-bridge
// Required Secrets:
//   FIREBASE_SERVICE_ACCOUNT_JSON (raw JSON of Firebase service account)
//   AWS_ACCESS_KEY_ID
//   AWS_SECRET_ACCESS_KEY
//   AWS_REGION (e.g. ap-south-1)
//   AWS_S3_BUCKET (e.g. parag-enterprises-media)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function base64UrlEncode(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function importPkcs8PrivateKey(pem: string): Promise<CryptoKey> {
  const clean = pem
    .replace('-----BEGIN PRIVATE KEY-----', '')
    .replace('-----END PRIVATE KEY-----', '')
    .replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return crypto.subtle.importKey(
    'pkcs8',
    bytes.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

async function mintFirebaseCustomToken(
  serviceAccount: { client_email: string; private_key: string },
  uid: string,
  claims: Record<string, unknown>
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      sub: serviceAccount.client_email,
      aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
      iat: now,
      exp: now + 3600,
      uid,
      claims,
    })
  );
  const signingInput = `${header}.${payload}`;
  const key = await importPkcs8PrivateKey(serviceAccount.private_key);
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );
  return `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;
}

async function hmacSha256(key: Uint8Array | string, data: string): Promise<Uint8Array> {
  const rawKey = typeof key === 'string' ? new TextEncoder().encode(key) : key;
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(data));
  return new Uint8Array(sig);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function createS3PresignedUrl(params: {
  method: 'PUT' | 'GET';
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  objectKey: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const {
    method,
    bucket,
    region,
    accessKeyId,
    secretAccessKey,
    objectKey,
    expiresInSeconds = 120,
  } = params;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const host = `${bucket}.s3.${region}.amazonaws.com`;
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const encodedKey = objectKey.split('/').map(encodeURIComponent).join('/');

  const queryParams = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expiresInSeconds),
    'X-Amz-SignedHeaders': 'host',
  });
  queryParams.sort();

  const canonicalRequest = [
    method,
    `/${encodedKey}`,
    queryParams.toString(),
    `host:${host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const hashBuf = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonicalRequest)
  );
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    toHex(new Uint8Array(hashBuf)),
  ].join('\n');

  const kDate = await hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, 's3');
  const kSigning = await hmacSha256(kService, 'aws4_request');
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  return `https://${host}/${encodedKey}?${queryParams.toString()}&X-Amz-Signature=${signature}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: userErr,
    } = await supabaseClient.auth.getUser();

    if (userErr || !user) {
      return new Response(JSON.stringify({ error: 'Invalid Supabase session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: profile } = await supabaseClient
      .from('staff_profiles')
      .select('role, status, name')
      .eq('user_id', user.id)
      .maybeSingle();

    if (profile && profile.status !== 'Active') {
      return new Response(JSON.stringify({ error: 'Staff account is inactive' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const role = profile?.role || 'Billing Staff';

    if (body.action === 'firebase-token') {
      const saRaw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT_JSON');
      if (!saRaw) {
        return new Response(
          JSON.stringify({ error: 'FIREBASE_SERVICE_ACCOUNT_JSON secret not configured' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const serviceAccount = JSON.parse(saRaw);
      const token = await mintFirebaseCustomToken(serviceAccount, user.id, {
        role,
        email: user.email,
      });
      return new Response(JSON.stringify({ token, role }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (body.action === 's3-presign') {
      const accessKeyId = Deno.env.get('AWS_ACCESS_KEY_ID') ?? '';
      const secretAccessKey = Deno.env.get('AWS_SECRET_ACCESS_KEY') ?? '';
      const region = Deno.env.get('AWS_REGION') ?? 'ap-south-1';
      const bucket = Deno.env.get('AWS_S3_BUCKET') ?? '';

      if (!accessKeyId || !secretAccessKey || !bucket) {
        return new Response(JSON.stringify({ error: 'AWS S3 secrets not configured' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const folder = ['products', 'bills', 'documents'].includes(body.folder)
        ? body.folder
        : 'documents';
      const safeName = String(body.filename || 'file.bin').replace(/[^a-zA-Z0-9._-]/g, '_');
      const objectKey =
        body.method === 'GET' && body.objectKey
          ? String(body.objectKey)
          : `${folder}/${Date.now()}-${safeName}`;

      const presignedUrl = await createS3PresignedUrl({
        method: body.method === 'GET' ? 'GET' : 'PUT',
        bucket,
        region,
        accessKeyId,
        secretAccessKey,
        objectKey,
      });

      return new Response(JSON.stringify({ presignedUrl, objectKey, bucket, region }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Unknown action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
