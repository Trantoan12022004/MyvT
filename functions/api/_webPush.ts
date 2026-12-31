import { Env } from './_types';

export interface PushSubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
  user_name: string;
}

export interface PushMessagePayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

const TEXT_ENCODER = new TextEncoder();

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

// Tạo chữ ký JWT VAPID (ES256 - RFC 8292) bằng Web Crypto API sẵn có trên Cloudflare Workers
async function createVapidJwt(
  audience: string,
  vapidPublicKey: string,
  vapidPrivateKey: string
): Promise<string> {
  const pubBytes = base64UrlToBytes(vapidPublicKey);
  if (pubBytes.length !== 65 || pubBytes[0] !== 4) {
    throw new Error('VAPID public key không đúng định dạng uncompressed P-256');
  }

  const x = bytesToBase64Url(pubBytes.slice(1, 33));
  const y = bytesToBase64Url(pubBytes.slice(33, 65));

  const signingKey = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x,
      y,
      d: vapidPrivateKey,
      ext: true,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const header = bytesToBase64Url(
    TEXT_ENCODER.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
  );
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60;
  const claims = bytesToBase64Url(
    TEXT_ENCODER.encode(
      JSON.stringify({
        aud: audience,
        exp,
        sub: 'mailto:myvt@myvt-anhtonton.pages.dev',
      })
    )
  );

  const signingInput = `${header}.${claims}`;
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    signingKey,
    TEXT_ENCODER.encode(signingInput)
  );

  return `${signingInput}.${bytesToBase64Url(new Uint8Array(sigBuf))}`;
}

// Mã hóa payload Web Push chuẩn RFC 8291 (Content-Encoding: aes128gcm) bằng Web Crypto API
async function encryptWebPushPayload(
  plaintextJson: string,
  clientPublicKeyB64: string,
  clientAuthB64: string
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlToBytes(clientPublicKeyB64);
  const authSecret = base64UrlToBytes(clientAuthB64);

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const asKeyPair = (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  )) as CryptoKeyPair;

  const asPublicBytes = new Uint8Array(
    (await crypto.subtle.exportKey('raw', asKeyPair.publicKey)) as ArrayBuffer
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey } as SubtleCryptoDeriveKeyAlgorithm,
      asKeyPair.privateKey,
      256
    )
  );

  // Bước 1: IKM = HKDF(salt=authSecret, ikm=ecdhSecret, info="WebPush: info\0" || ua_pub || as_pub, 32)
  const keyInfo = concatBytes(
    TEXT_ENCODER.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes
  );
  const ecdhHkdfKey = await crypto.subtle.importKey('raw', ecdhSecret, 'HKDF', false, ['deriveBits']);
  const ikm = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt: authSecret, info: keyInfo },
      ecdhHkdfKey,
      256
    )
  );

  // Bước 2: CEK (16 bytes) & NONCE (12 bytes) từ salt ngẫu nhiên 16 bytes
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prkHkdfKey = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);

  const cekBytes = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt,
        info: TEXT_ENCODER.encode('Content-Encoding: aes128gcm\0'),
      },
      prkHkdfKey,
      128
    )
  );

  const nonceBytes = new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt,
        info: TEXT_ENCODER.encode('Content-Encoding: nonce\0'),
      },
      prkHkdfKey,
      96
    )
  );

  // Bước 3: Mã hóa AES-128-GCM bản rõ kèm byte delimiter 0x02 (bản ghi cuối RFC 8188)
  const aesKey = await crypto.subtle.importKey('raw', cekBytes, 'AES-GCM', false, ['encrypt']);
  const paddedPlaintext = concatBytes(TEXT_ENCODER.encode(plaintextJson), new Uint8Array([0x02]));

  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonceBytes },
      aesKey,
      paddedPlaintext
    )
  );

  // Header RFC 8188: salt(16) || rs(4, 4096) || idlen(1, 65) || as_pub(65) || ciphertext
  const recordSizeHeader = new Uint8Array([0x00, 0x00, 0x10, 0x00, 65]);
  return concatBytes(salt, recordSizeHeader, asPublicBytes, ciphertext);
}

// Gửi thông báo Web Push tới tất cả thiết bị đã đăng ký của 2 người (tự xóa subscription hết hạn)
export async function broadcastWebPush(
  env: Env,
  payload: PushMessagePayload
): Promise<{ sent: number; failed: number }> {
  const pubKey = env.VAPID_PUBLIC_KEY?.trim() ?? '';
  const privKey = env.VAPID_PRIVATE_KEY?.trim() ?? '';
  if (!pubKey || !privKey) {
    return { sent: 0, failed: 0 };
  }

  let rows: PushSubscriptionRow[] = [];
  try {
    const res = await env.DB.prepare(
      'SELECT endpoint, p256dh, auth, user_name FROM push_subscriptions'
    ).all();
    rows = (res.results ?? []) as unknown as PushSubscriptionRow[];
  } catch {
    return { sent: 0, failed: 0 };
  }

  if (rows.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const jsonBody = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
    tag: payload.tag || 'myvt-spot',
  });

  let sent = 0;
  let failed = 0;
  const expiredEndpoints: string[] = [];

  await Promise.all(
    rows.map(async (sub) => {
      try {
        const origin = new URL(sub.endpoint).origin;
        const jwt = await createVapidJwt(origin, pubKey, privKey);
        const encryptedBody = await encryptWebPushPayload(jsonBody, sub.p256dh, sub.auth);

        const pushRes = await fetch(sub.endpoint, {
          method: 'POST',
          headers: {
            TTL: '86400',
            Urgency: 'high',
            'Content-Encoding': 'aes128gcm',
            'Content-Type': 'application/octet-stream',
            Authorization: `vapid t=${jwt}, k=${pubKey}`,
          },
          body: encryptedBody,
        });

        if (pushRes.ok || pushRes.status === 201) {
          sent += 1;
        } else if (pushRes.status === 404 || pushRes.status === 410) {
          expiredEndpoints.push(sub.endpoint);
          failed += 1;
        } else {
          failed += 1;
        }
      } catch {
        failed += 1;
      }
    })
  );

  // Dọn các thiết bị đã hủy quyền thông báo
  if (expiredEndpoints.length > 0) {
    try {
      await env.DB.batch(
        expiredEndpoints.map((ep) =>
          env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(ep)
        )
      );
    } catch {
      // Bỏ qua lỗi dọn dẹp
    }
  }

  return { sent, failed };
}
