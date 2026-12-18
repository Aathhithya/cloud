const AppError = require('./AppError');

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

// CIDR blocks: [baseIpString, prefixLength, label]
const BLOCKED_IPV4_CIDRS = [
  ['0.0.0.0', 8, 'unspecified/this-network'],
  ['10.0.0.0', 8, 'RFC1918 private (10.0.0.0/8)'],
  ['127.0.0.0', 8, 'loopback (127.0.0.0/8)'],
  ['169.254.0.0', 16, 'link-local / cloud metadata (169.254.0.0/16)'],
  ['172.16.0.0', 12, 'RFC1918 private (172.16.0.0/12)'],
  ['192.168.0.0', 16, 'RFC1918 private (192.168.0.0/16)'],
  ['224.0.0.0', 4, 'multicast (224.0.0.0/4)'],
  ['240.0.0.0', 4, 'reserved/broadcast (240.0.0.0/4)'],
];

function parseIpv4(ipStr) {
  if (typeof ipStr !== 'string') return null;
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ipStr);
  if (!match) return null;

  const octets = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
  for (let i = 0; i < 4; i += 1) {
    if (!Number.isInteger(octets[i]) || octets[i] < 0 || octets[i] > 255) {
      return null;
    }
  }

  return ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
}

function isIpv4InCidr(ipInt, baseIpStr, prefixLength) {
  const baseInt = parseIpv4(baseIpStr);
  if (baseInt === null) return false;
  const mask = prefixLength === 0 ? 0 : (~0 << (32 - prefixLength)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

function isBlockedIpv4Int(ipInt) {
  return BLOCKED_IPV4_CIDRS.some(([base, prefix]) => isIpv4InCidr(ipInt, base, prefix));
}

function expandIpv6Side(segmentStr) {
  if (!segmentStr) return [];
  const parts = segmentStr.split(':');
  const hextets = [];

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (i === parts.length - 1 && part.includes('.')) {
      const ipv4Int = parseIpv4(part);
      if (ipv4Int === null) return null;
      hextets.push((ipv4Int >>> 16) & 0xffff, ipv4Int & 0xffff);
    } else {
      if (!/^[0-9a-fA-F]{1,4}$/.test(part)) return null;
      hextets.push(parseInt(part, 16));
    }
  }

  return hextets;
}

function parseIpv6(rawIp) {
  if (typeof rawIp !== 'string') return null;
  let ip = rawIp.trim();
  if (ip.startsWith('[') && ip.endsWith(']')) {
    ip = ip.slice(1, -1);
  }
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx);
  }
  if (!ip) return null;

  const doubleColonParts = ip.split('::');
  if (doubleColonParts.length > 2) return null;

  const left = expandIpv6Side(doubleColonParts[0]);
  if (!left) return null;

  if (doubleColonParts.length === 1) {
    return left.length === 8 ? left : null;
  }

  const right = expandIpv6Side(doubleColonParts[1]);
  if (!right) return null;

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;

  return [...left, ...new Array(missing).fill(0), ...right];
}

function isBlockedIpv6Hextets(h) {
  // ::/128 (unspecified)
  if (h.every((val) => val === 0)) return true;

  // ::1/128 (loopback)
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0 && h[6] === 0 && h[7] === 1) {
    return true;
  }

  // fc00::/7 (Unique Local Addresses)
  if ((h[0] & 0xfe00) === 0xfc00) return true;

  // fe80::/10 (Link-Local)
  if ((h[0] & 0xffc0) === 0xfe80) return true;

  // fec0::/10 (Deprecated Site-Local)
  if ((h[0] & 0xffc0) === 0xfec0) return true;

  // ff00::/8 (Multicast)
  if ((h[0] & 0xff00) === 0xff00) return true;

  // ::ffff:0:0/96 (IPv4-mapped IPv6 — handles both ::ffff:127.0.0.1 and ::ffff:7f00:1)
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0xffff) {
    const embeddedV4 = ((h[6] << 16) | h[7]) >>> 0;
    return isBlockedIpv4Int(embeddedV4);
  }

  // ::/96 (IPv4-compatible IPv6, e.g., ::127.0.0.1)
  if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0) {
    const embeddedV4 = ((h[6] << 16) | h[7]) >>> 0;
    return isBlockedIpv4Int(embeddedV4);
  }

  // 64:ff9b::/96 (NAT64 well-known prefix)
  if (h[0] === 0x0064 && h[1] === 0xff9b && h[2] === 0 && h[3] === 0 && h[4] === 0 && h[5] === 0) {
    const embeddedV4 = ((h[6] << 16) | h[7]) >>> 0;
    return isBlockedIpv4Int(embeddedV4);
  }

  // 2002::/16 (6to4)
  if (h[0] === 0x2002) {
    const embeddedV4 = ((h[1] << 16) | h[2]) >>> 0;
    return isBlockedIpv4Int(embeddedV4);
  }

  return false;
}

function isBlockedIp(ipStr) {
  const v4 = parseIpv4(ipStr);
  if (v4 !== null) {
    return isBlockedIpv4Int(v4);
  }
  const v6 = parseIpv6(ipStr);
  if (v6 !== null) {
    return isBlockedIpv6Hextets(v6);
  }
  return false;
}

function isBlockedHostname(hostname) {
  const normalized = hostname.toLowerCase().replace(/\.+$/, '');
  if (!normalized) return true;

  if (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized === 'localhost.localdomain' ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal')
  ) {
    return true;
  }

  const bare =
    normalized.startsWith('[') && normalized.endsWith(']')
      ? normalized.slice(1, -1)
      : normalized;

  return isBlockedIp(bare);
}

/**
 * Validates URL syntax, scheme (http/https only), and SSRF safety.
 * Reads process.env.ALLOW_LOCAL_TARGETS dynamically at call time.
 */
function validateUrlSafety(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return {
      safe: false,
      code: 'UNSAFE_URL',
      reason: 'Target URL must be a non-empty string',
    };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return {
      safe: false,
      code: 'UNSAFE_URL',
      reason: 'Target URL is malformed',
    };
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return {
      safe: false,
      code: 'UNSAFE_URL',
      reason: `Protocol "${parsed.protocol}" is not allowed; only http: and https: are permitted`,
    };
  }

  if (!parsed.hostname) {
    return {
      safe: false,
      code: 'UNSAFE_URL',
      reason: 'Target URL must include a valid hostname',
    };
  }

  const allowLocal = process.env.ALLOW_LOCAL_TARGETS === 'true';
  if (!allowLocal && isBlockedHostname(parsed.hostname)) {
    return {
      safe: false,
      code: 'UNSAFE_URL',
      reason: `Target host "${parsed.hostname}" is blocked by SSRF safety policy`,
    };
  }

  return {
    safe: true,
    url: parsed,
    normalizedUrl: parsed.toString(),
  };
}

function assertSafeUrl(rawUrl) {
  const result = validateUrlSafety(rawUrl);
  if (!result.safe) {
    throw new AppError(result.reason, 400, 'UNSAFE_URL', { url: rawUrl });
  }
  return result.url;
}

module.exports = {
  validateUrlSafety,
  assertSafeUrl,
  checkUrlSafety: validateUrlSafety,
  isBlockedIp,
  isBlockedHostname,
  parseIpv4,
  parseIpv6,
};
