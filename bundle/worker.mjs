// node_modules/jose/dist/webapi/lib/buffer_utils.js
var encoder = new TextEncoder();
var decoder = new TextDecoder();
var strictDecoder = new TextDecoder("utf-8", { fatal: true });
var UINT32_RANGE = 2 ** 32;
function concat(...buffers) {
  const size = buffers.reduce((acc, { length }) => acc + length, 0), buf = new Uint8Array(size);
  let i = 0;
  for (const buffer of buffers)
    buf.set(buffer, i), i += buffer.length;
  return buf;
}
var NON_ASCII = /[^\x00-\x7f]/;
function encode(string) {
  if (typeof string == "string" && string.length >= 128) {
    if (NON_ASCII.test(string))
      throw new TypeError("non-ASCII string encountered in encode()");
    return encoder.encode(string);
  }
  const bytes = new Uint8Array(string.length);
  for (let i = 0; i < string.length; i++) {
    const code = string.charCodeAt(i);
    if (code > 127)
      throw new TypeError("non-ASCII string encountered in encode()");
    bytes[i] = code;
  }
  return bytes;
}
function decodeBase64(encoded, url = false) {
  if (Uint8Array.fromBase64)
    return Uint8Array.fromBase64(encoded, { alphabet: url ? "base64url" : "base64" });
  if (url) {
    if (encoded.includes("+") || encoded.includes("/"))
      throw new TypeError("Invalid base64url");
    encoded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  }
  const binary = atob(encoded), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++)
    bytes[i] = binary.charCodeAt(i);
  return bytes;
}

// node_modules/jose/dist/webapi/util/errors.js
var JOSEError = class extends Error {
  static code = "ERR_JOSE_GENERIC";
  code = "ERR_JOSE_GENERIC";
  constructor(message2, options) {
    super(message2, options), this.name = this.constructor.name, Error.captureStackTrace?.(this, this.constructor);
  }
};
var JWTClaimValidationFailed = class extends JOSEError {
  static code = "ERR_JWT_CLAIM_VALIDATION_FAILED";
  code = "ERR_JWT_CLAIM_VALIDATION_FAILED";
  claim;
  reason;
  payload;
  constructor(message2, payload, claim = "unspecified", reason = "unspecified") {
    super(message2, { cause: { claim, reason, payload } }), this.claim = claim, this.reason = reason, this.payload = payload;
  }
};
var JWTExpired = class extends JOSEError {
  static code = "ERR_JWT_EXPIRED";
  code = "ERR_JWT_EXPIRED";
  claim;
  reason;
  payload;
  constructor(message2, payload, claim = "unspecified", reason = "unspecified") {
    super(message2, { cause: { claim, reason, payload } }), this.claim = claim, this.reason = reason, this.payload = payload;
  }
};
var JOSEAlgNotAllowed = class extends JOSEError {
  static code = "ERR_JOSE_ALG_NOT_ALLOWED";
  code = "ERR_JOSE_ALG_NOT_ALLOWED";
};
var JOSENotSupported = class extends JOSEError {
  static code = "ERR_JOSE_NOT_SUPPORTED";
  code = "ERR_JOSE_NOT_SUPPORTED";
};
var JWSInvalid = class extends JOSEError {
  static code = "ERR_JWS_INVALID";
  code = "ERR_JWS_INVALID";
};
var JWTInvalid = class extends JOSEError {
  static code = "ERR_JWT_INVALID";
  code = "ERR_JWT_INVALID";
};
var JWKSInvalid = class extends JOSEError {
  static code = "ERR_JWKS_INVALID";
  code = "ERR_JWKS_INVALID";
};
var JWKSNoMatchingKey = class extends JOSEError {
  static code = "ERR_JWKS_NO_MATCHING_KEY";
  code = "ERR_JWKS_NO_MATCHING_KEY";
  constructor(message2 = "no applicable key found in the JSON Web Key Set", options) {
    super(message2, options);
  }
};
var JWKSMultipleMatchingKeys = class extends JOSEError {
  [Symbol.asyncIterator] = async function* () {
  };
  static code = "ERR_JWKS_MULTIPLE_MATCHING_KEYS";
  code = "ERR_JWKS_MULTIPLE_MATCHING_KEYS";
  constructor(message2 = "multiple matching keys found in the JSON Web Key Set", options) {
    super(message2, options);
  }
};
var JWKSTimeout = class extends JOSEError {
  static code = "ERR_JWKS_TIMEOUT";
  code = "ERR_JWKS_TIMEOUT";
  constructor(message2 = "request timed out", options) {
    super(message2, options);
  }
};
var JWSSignatureVerificationFailed = class extends JOSEError {
  static code = "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";
  code = "ERR_JWS_SIGNATURE_VERIFICATION_FAILED";
  constructor(message2 = "signature verification failed", options) {
    super(message2, options);
  }
};

// node_modules/jose/dist/webapi/util/base64url.js
var invalid = "The input to be decoded is not correctly encoded.";
function decode(input) {
  try {
    return decodeBase64(typeof input == "string" ? input : decoder.decode(input), true);
  } catch (cause) {
    throw new TypeError(invalid, { cause });
  }
}

// node_modules/jose/dist/webapi/lib/validate.js
function isObject(input) {
  if (typeof input != "object" || input === null || Object.prototype.toString.call(input) !== "[object Object]")
    return false;
  const prototype = Object.getPrototypeOf(input);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}
function isJwkSet(input) {
  return isObject(input) && Array.isArray(input.keys) && Array.from(input.keys).every(isObject);
}
function isDisjoint(...headers) {
  const parameters = /* @__PURE__ */ new Set();
  for (const header of headers)
    if (header)
      for (const parameter of Object.keys(header)) {
        if (parameters.has(parameter))
          return false;
        parameters.add(parameter);
      }
  return true;
}
function decodeBase64url(value, label, ErrorClass) {
  try {
    return decode(value);
  } catch (cause) {
    throw new ErrorClass(`Failed to base64url decode the ${label}`, { cause });
  }
}
function encodeAsciiMember(value, label, ErrorClass) {
  try {
    return encode(value);
  } catch (cause) {
    throw new ErrorClass(`The ${label} is not a valid base64url string`, { cause });
  }
}
function parseJoseHeader(encodedProtectedHeader, ErrorClass, message2) {
  let parsed;
  try {
    parsed = JSON.parse(strictDecoder.decode(decode(encodedProtectedHeader)));
  } catch (cause) {
    throw new ErrorClass(message2, { cause });
  }
  if (!isObject(parsed))
    throw new ErrorClass(message2);
  return parsed;
}
var JWS_RECOGNIZED = { __proto__: null, b64: true };
function validateAlgorithms(option, algorithms) {
  if (algorithms !== void 0 && (!Array.isArray(algorithms) || algorithms.some((s) => typeof s != "string")))
    throw new TypeError(`"${option}" option must be an array of strings`);
  return algorithms === void 0 ? void 0 : new Set(algorithms);
}
function validateCrit(Err, recognizedDefault, recognizedOption, protectedHeader, joseHeader) {
  if (joseHeader.crit !== void 0 && protectedHeader?.crit === void 0)
    throw new Err('"crit" (Critical) Header Parameter MUST be integrity protected');
  if (!protectedHeader || protectedHeader.crit === void 0)
    return [];
  if (!Array.isArray(protectedHeader.crit) || protectedHeader.crit.length === 0 || protectedHeader.crit.some((input) => typeof input != "string" || input.length === 0))
    throw new Err('"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present');
  const recognized = recognizedOption === void 0 ? recognizedDefault : { __proto__: null, ...recognizedOption, ...recognizedDefault };
  for (const parameter of protectedHeader.crit) {
    if (!(parameter in recognized))
      throw new JOSENotSupported(`Extension Header Parameter "${parameter}" is not recognized`);
    if (!Object.hasOwn(joseHeader, parameter) || joseHeader[parameter] === void 0)
      throw new Err(`Extension Header Parameter "${parameter}" is missing`);
    if (recognized[parameter] && (!Object.hasOwn(protectedHeader, parameter) || protectedHeader[parameter] === void 0))
      throw new Err(`Extension Header Parameter "${parameter}" MUST be integrity protected`);
  }
  return protectedHeader.crit;
}
function validateB64(protectedHeader, extensions) {
  if (extensions.includes("b64")) {
    const b64 = protectedHeader.b64;
    if (typeof b64 != "boolean")
      throw new JWSInvalid('The "b64" (base64url-encode payload) Header Parameter must be a boolean');
    return b64;
  }
  return true;
}

// node_modules/jose/dist/webapi/lib/key.js
var tag = (key) => key[Symbol.toStringTag];
var jwkMatchesOp = (entry, key, usage) => {
  const { alg } = entry;
  if (key.use !== void 0) {
    const expected = usage === "sign" || usage === "verify" ? "sig" : "enc";
    if (key.use !== expected)
      throw new TypeError(`Invalid key for this operation, its "use" must be "${expected}" when present`);
  }
  if (key.kty === "AKP" && key.alg === void 0)
    throw new TypeError('missing "alg" (Algorithm) Parameter value');
  if (key.alg !== void 0 && key.alg !== alg)
    throw new TypeError(`Invalid key for this operation, its "alg" must be "${alg}" when present`);
  if (Array.isArray(key.key_ops)) {
    const expectedKeyOp = usage === "encrypt" || usage === "decrypt" ? entry.ops?.[usage === "encrypt" ? 0 : 1] : usage;
    if (expectedKeyOp && !key.key_ops.includes(expectedKeyOp))
      throw new TypeError(`Invalid key for this operation, its "key_ops" must include "${expectedKeyOp}" when present`);
  }
};
async function prepareKey(entry, key, usage) {
  const { alg, secret } = entry, requiresPrivateKey = usage === "decrypt" || usage === "sign";
  if (secret && key instanceof Uint8Array)
    return key;
  let normalized, keyObject;
  if (isObject(key)) {
    if (normalized = normalizeJwk(key), typeof normalized.kty != "string")
      throw invalidKeyType(alg, key, secret);
    if (!(secret ? normalized.kty === "oct" && typeof normalized.k == "string" : normalized.kty !== "oct" && (requiresPrivateKey ? normalized.kty === "AKP" && typeof normalized.priv == "string" || typeof normalized.d == "string" : normalized.d === void 0 && normalized.priv === void 0)))
      throw new TypeError(secret ? 'JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present' : `JSON Web Key for this operation must be a ${requiresPrivateKey ? "private" : "public"} JWK`);
    if (jwkMatchesOp(entry, normalized, usage), normalized.kty === "oct")
      return decode(normalized.k);
    if (!Object.isFrozen(key)) {
      const { key_ops } = key;
      Array.isArray(key_ops) && Object.freeze(key_ops), Object.freeze(key);
    }
  } else {
    if (!isKeyLike(key))
      throw invalidKeyType(alg, key, secret);
    const expectedType = secret ? "secret" : requiresPrivateKey ? "private" : "public";
    if (key.type !== expectedType && (secret || ["secret", "public", "private"].includes(key.type)))
      throw new TypeError(`${tag(key)} instances must be of type "${expectedType}" for the ${alg} algorithm`);
    if (isCryptoKey(key))
      return key;
    if (keyObject = key, keyObject.type === "secret")
      return keyObject.export();
  }
  cache ||= /* @__PURE__ */ new WeakMap();
  const cacheKey = key;
  let cached = cache.get(cacheKey);
  if (cached?.[alg])
    return cached[alg];
  if (cached || cache.set(cacheKey, cached = {}), keyObject && typeof keyObject.toCryptoKey == "function") {
    const isPublic = keyObject.type === "public", crv = nist[keyObject.asymmetricKeyDetails?.namedCurve], params = entry.resolve?.({ crv, asymmetricKeyType: keyObject.asymmetricKeyType }) ?? entry.subtle;
    return cached[alg] = keyObject.toCryptoKey(params, isPublic, entry.usages[isPublic ? 0 : 1]);
  }
  return normalized ??= keyObject.export({ format: "jwk" }), normalized.alg = alg, cached[alg] = await jwkToKey(entry, normalized);
}
var cache;
var nist = {
  __proto__: null,
  prime256v1: "P-256",
  secp384r1: "P-384",
  secp521r1: "P-521"
};
var isCryptoKey = (key) => {
  if (key?.[Symbol.toStringTag] === "CryptoKey")
    return true;
  try {
    return key instanceof CryptoKey;
  } catch {
    return false;
  }
};
var isKeyObject = (key) => key?.[Symbol.toStringTag] === "KeyObject";
var isKeyLike = (key) => isCryptoKey(key) || isKeyObject(key);
function message(msg, actual, ...types) {
  if (types.length > 2) {
    const last = types.pop();
    msg += `one of type ${types.join(", ")}, or ${last}.`;
  } else types.length === 2 ? msg += `one of type ${types[0]} or ${types[1]}.` : msg += `of type ${types[0]}.`;
  return actual == null ? msg += ` Received ${actual}` : typeof actual == "function" && actual.name ? msg += ` Received function ${actual.name}` : typeof actual == "object" && actual != null && actual.constructor?.name && (msg += ` Received an instance of ${actual.constructor.name}`), msg;
}
function invalidKeyType(alg, actual, secret) {
  const types = ["CryptoKey", "KeyObject", "JSON Web Key"];
  return secret && types.push("Uint8Array"), new TypeError(message(`Key for the ${alg} algorithm must be `, actual, ...types));
}
var unusable = (name, prop = "algorithm.name") => new TypeError(`CryptoKey does not support this operation, its ${prop} must be ${name}`);
function checkUsage(key, usage) {
  if (usage && !key.usages.includes(usage))
    throw new TypeError(`CryptoKey does not support this operation, its usages must include ${usage}.`);
}
function checkModulusLength(alg, key) {
  const { modulusLength } = key.algorithm;
  if (typeof modulusLength != "number" || modulusLength < 2048)
    throw new TypeError(`${alg} requires key modulusLength to be 2048 bits or larger`);
}
function checkCryptoKey(key, expected, usage) {
  const algorithm = key.algorithm;
  if (algorithm.name !== expected.name)
    throw unusable(expected.name);
  if (expected.hash && algorithm.hash?.name !== expected.hash)
    throw unusable(expected.hash, "algorithm.hash");
  if (expected.namedCurve && algorithm.namedCurve !== expected.namedCurve)
    throw unusable(expected.namedCurve, "algorithm.namedCurve");
  if (expected.length !== void 0 && algorithm.length !== expected.length)
    throw unusable(expected.length, "algorithm.length");
  checkUsage(key, usage);
}
function snapshotJwk(jwk) {
  return { __proto__: null, ...jwk };
}
function normalizeJwk(jwk) {
  const normalized = snapshotJwk(jwk);
  if (normalized.ext !== void 0 && typeof normalized.ext != "boolean")
    throw new TypeError('"ext" (Extractable) Parameter must be a boolean');
  if (normalized.key_ops !== void 0) {
    const value = normalized.key_ops, keyOps = Array.isArray(value) ? [...value] : void 0;
    if (!keyOps || keyOps.some((operation) => typeof operation != "string") || new Set(keyOps).size !== keyOps.length)
      throw new TypeError('"key_ops" (Key Operations) Parameter must be an array of unique strings');
    normalized.key_ops = keyOps;
  }
  return normalized;
}
async function jwkToKey(entry, jwk, extractable) {
  if (!entry.kty.includes(jwk.kty))
    throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
  const algorithm = entry.resolve?.({ kty: jwk.kty, crv: jwk.crv }) ?? entry.subtle, isPrivate = !!(jwk.d || jwk.priv), keyData = { ...jwk, ext: extractable ?? jwk.ext };
  return keyData.kty !== "AKP" && delete keyData.alg, delete keyData.use, crypto.subtle.importKey("jwk", keyData, algorithm, keyData.ext ?? !isPrivate, jwk.key_ops ?? entry.usages[isPrivate ? 1 : 0]);
}
async function rawKey(key, expected, usage, extractable = false) {
  return key instanceof Uint8Array && (key = await crypto.subtle.importKey("raw", key, expected, extractable, [usage])), checkCryptoKey(key, expected, usage), key;
}

// node_modules/jose/dist/webapi/lib/key_descriptor.js
function table(entries) {
  const out = { __proto__: null };
  for (const alg in entries)
    out[alg] = { ...entries[alg], alg };
  return out;
}

// node_modules/jose/dist/webapi/lib/jws_algorithms.js
var sig = [["verify"], ["sign"]];
function hmac(bits) {
  const subtle = { name: "HMAC", hash: `SHA-${bits}` };
  return { kty: ["oct"], secret: true, subtle, signing: subtle, usages: sig };
}
function rsa(bits, saltLength) {
  const subtle = { name: saltLength ? "RSA-PSS" : "RSASSA-PKCS1-v1_5", hash: `SHA-${bits}` };
  return {
    kty: ["RSA"],
    subtle,
    signing: saltLength ? { ...subtle, saltLength } : subtle,
    usages: sig,
    minRsaBits: 2048
  };
}
function ecdsa(crv, bits) {
  return {
    kty: ["EC"],
    crv,
    rawKeyFormats: ["raw"],
    subtle: { name: "ECDSA", namedCurve: crv },
    signing: { name: "ECDSA", hash: `SHA-${bits}` },
    usages: sig
  };
}
function eddsa() {
  const subtle = { name: "Ed25519" };
  return {
    kty: ["OKP"],
    crv: "Ed25519",
    rawKeyFormats: ["raw"],
    subtle,
    signing: subtle,
    usages: sig
  };
}
function mldsa(parameterSet) {
  const subtle = { name: `ML-DSA-${parameterSet}` };
  return {
    kty: ["AKP"],
    rawKeyFormats: ["raw-public", "raw-seed"],
    subtle,
    signing: subtle,
    usages: sig
  };
}
var JWS = table({
  HS256: hmac(256),
  HS384: hmac(384),
  HS512: hmac(512),
  RS256: rsa(256),
  RS384: rsa(384),
  RS512: rsa(512),
  PS256: rsa(256, 32),
  PS384: rsa(384, 48),
  PS512: rsa(512, 64),
  ES256: ecdsa("P-256", 256),
  ES384: ecdsa("P-384", 384),
  ES512: ecdsa("P-521", 512),
  EdDSA: eddsa(),
  Ed25519: eddsa(),
  "ML-DSA-44": mldsa(44),
  "ML-DSA-65": mldsa(65),
  "ML-DSA-87": mldsa(87)
});
function jwsAlgorithm(alg) {
  const entry = typeof alg == "string" ? JWS[alg] : void 0;
  if (!entry)
    throw new JOSENotSupported(`alg ${alg} is not supported either by JOSE or your javascript runtime`);
  return entry;
}

// node_modules/jose/dist/webapi/lib/jws_verify.js
function prepareVerify(options) {
  return [options && validateAlgorithms("algorithms", options.algorithms), options?.crit];
}
function parseProtectedHeader(encodedProtectedHeader) {
  return encodedProtectedHeader === void 0 ? {} : parseJoseHeader(encodedProtectedHeader, JWSInvalid, "JWS Protected Header is invalid");
}
function encodeCompactUnencodedPayload(payload) {
  try {
    return encode(payload);
  } catch (cause) {
    throw new JWSInvalid("JWS Compact Serialization payload must use only ASCII characters", {
      cause
    });
  }
}
async function verifySignature(jws, shared, key, encodeUnencodedPayload, parsedProtected) {
  const { protected: encodedProtectedHeader, header, payload: inputPayload } = jws, protectedHeader = parsedProtected ?? parseProtectedHeader(encodedProtectedHeader);
  if (!isDisjoint(protectedHeader, header))
    throw new JWSInvalid("JWS Protected and JWS Unprotected Header Parameter names must be disjoint");
  const joseHeader = { ...protectedHeader, ...header }, b64 = validateB64(protectedHeader, validateCrit(JWSInvalid, JWS_RECOGNIZED, shared[1], protectedHeader, joseHeader)), { alg } = joseHeader;
  if (typeof alg != "string" || !alg)
    throw new JWSInvalid('JWS "alg" (Algorithm) Header Parameter missing or invalid');
  if (shared[0] && !shared[0].has(alg))
    throw new JOSEAlgNotAllowed('"alg" (Algorithm) Header Parameter value not allowed');
  if (b64) {
    if (typeof inputPayload != "string")
      throw new JWSInvalid("JWS Payload must be a string");
  } else if (typeof inputPayload != "string" && !(inputPayload instanceof Uint8Array))
    throw new JWSInvalid("JWS Payload must be a string or an Uint8Array instance");
  const signingPayload = b64 || typeof inputPayload != "string" ? inputPayload : encodeUnencodedPayload(inputPayload);
  let resolvedKey = false;
  typeof key == "function" && (key = await key(structuredClone(protectedHeader), structuredClone(jws)), resolvedKey = true);
  const entry = jwsAlgorithm(alg), signingInput = concat(encodedProtectedHeader !== void 0 ? encode(encodedProtectedHeader) : new Uint8Array(), encode("."), typeof signingPayload == "string" ? shared[2] ??= encodeAsciiMember(signingPayload, "payload", JWSInvalid) : signingPayload), signature = decodeBase64url(jws.signature, "signature", JWSInvalid), verificationKey = await prepareKey(entry, key, "verify"), cryptoKey = await rawKey(verificationKey, entry.subtle, "verify");
  entry.minRsaBits && checkModulusLength(entry.alg, cryptoKey);
  let verified = false;
  try {
    verified = await crypto.subtle.verify(entry.signing, cryptoKey, signature, signingInput);
  } catch (cause) {
    throw new JWSSignatureVerificationFailed(void 0, { cause });
  }
  if (!verified)
    throw new JWSSignatureVerificationFailed();
  const result = { payload: typeof signingPayload == "string" ? decodeBase64url(signingPayload, "payload", JWSInvalid) : signingPayload };
  return encodedProtectedHeader !== void 0 && (result.protectedHeader = protectedHeader), header !== void 0 && (result.unprotectedHeader = header), resolvedKey ? [{ ...result, key: verificationKey }, b64] : [result, b64];
}
async function verifyCompact(jws, shared, key) {
  if (jws instanceof Uint8Array && (jws = decoder.decode(jws)), typeof jws != "string")
    throw new JWSInvalid("Compact JWS must be a string or Uint8Array");
  const { 0: protectedHeader, 1: payload, 2: signature, length } = jws.split(".");
  if (length !== 3)
    throw new JWSInvalid("Invalid Compact JWS");
  return verifySignature({ payload, protected: protectedHeader, signature }, shared, key, encodeCompactUnencodedPayload);
}

// node_modules/jose/dist/webapi/lib/jwt_claims_set.js
var epoch = (date) => Math.floor(date.getTime() / 1e3);
var multipliers = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
  w: 604800,
  y: 31557600
};
var REGEX = /^(\+|\-)? ?(\d+|\d+\.\d+) ?(seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|w|years?|yrs?|y)(?: (ago|from now))?$/i;
var checkFailed = "check_failed";
function invalidDuration() {
  throw new TypeError("Invalid time period format");
}
function secs(str) {
  typeof str != "string" && invalidDuration();
  const matched = REGEX.exec(str);
  (!matched || matched[4] && matched[1]) && invalidDuration();
  const value = parseFloat(matched[2]), durationSeconds = Math.round(value * multipliers[matched[3][0].toLowerCase()]);
  return Number.isFinite(durationSeconds) || invalidDuration(), matched[1] === "-" || matched[4]?.toLowerCase() === "ago" ? -durationSeconds : durationSeconds;
}
function validateInput(label, input) {
  if (!Number.isFinite(input))
    throw new TypeError(`Invalid ${label} input`);
  return input;
}
var normalizeTyp = (value) => {
  const normalized = value.toLowerCase();
  return value.includes("/") ? normalized : `application/${normalized}`;
};
var checkAudiencePresence = (audPayload, audOption) => {
  if (typeof audOption == "string")
    audOption = [audOption];
  else if (!Array.isArray(audOption))
    return false;
  return typeof audPayload == "string" ? audOption.includes(audPayload) : Array.isArray(audPayload) ? audOption.some((aud) => typeof aud == "string" && audPayload.includes(aud)) : false;
};
function validateNumericDate(claimsSet, claim, required = false) {
  const value = claimsSet[claim];
  if (!(value === void 0 && !required)) {
    if (typeof value != "number")
      throw new JWTClaimValidationFailed(`"${claim}" claim must be a number`, claimsSet, claim, "invalid");
    return value;
  }
}
function unexpectedClaim(claimsSet, claim) {
  throw new JWTClaimValidationFailed(`unexpected "${claim}" claim value`, claimsSet, claim, checkFailed);
}
function validateClaimsSet(protectedHeader, claimsSetBytes, options = {}) {
  let claimsSet;
  try {
    claimsSet = JSON.parse(strictDecoder.decode(claimsSetBytes));
  } catch (cause) {
    throw new JWTInvalid("JWT Claims Set must be a top-level JSON object", { cause });
  }
  if (!isObject(claimsSet))
    throw new JWTInvalid("JWT Claims Set must be a top-level JSON object");
  const { typ } = options;
  if (typ !== void 0 && (typeof protectedHeader.typ != "string" || normalizeTyp(protectedHeader.typ) !== normalizeTyp(typ)))
    throw new JWTClaimValidationFailed('unexpected "typ" JWT header value', claimsSet, "typ", checkFailed);
  const { requiredClaims = [], issuer, subject, audience, maxTokenAge } = options, presenceCheck = [...requiredClaims];
  maxTokenAge !== void 0 && presenceCheck.push("iat"), audience !== void 0 && presenceCheck.push("aud"), subject !== void 0 && presenceCheck.push("sub"), issuer !== void 0 && presenceCheck.push("iss");
  for (const claim of new Set(presenceCheck.reverse()))
    if (!Object.hasOwn(claimsSet, claim))
      throw new JWTClaimValidationFailed(`missing required "${claim}" claim`, claimsSet, claim, "missing");
  issuer !== void 0 && !(Array.isArray(issuer) ? issuer : [issuer]).includes(claimsSet.iss) && unexpectedClaim(claimsSet, "iss"), subject !== void 0 && claimsSet.sub !== subject && unexpectedClaim(claimsSet, "sub"), audience !== void 0 && !checkAudiencePresence(claimsSet.aud, audience) && unexpectedClaim(claimsSet, "aud");
  const { clockTolerance } = options;
  let tolerance = 0;
  if (typeof clockTolerance == "string")
    tolerance = secs(clockTolerance);
  else if (clockTolerance !== void 0) {
    if (typeof clockTolerance != "number")
      throw new TypeError("Invalid clockTolerance option type");
    tolerance = clockTolerance;
  }
  if (validateInput("clockTolerance option", tolerance), tolerance < 0)
    throw new TypeError("Invalid clockTolerance option input");
  const { currentDate } = options, now = validateInput("currentDate option", epoch(currentDate === void 0 ? /* @__PURE__ */ new Date() : currentDate)), iat = validateNumericDate(claimsSet, "iat", maxTokenAge !== void 0), nbf = validateNumericDate(claimsSet, "nbf");
  if (nbf !== void 0 && nbf > now + tolerance)
    throw new JWTClaimValidationFailed('"nbf" claim timestamp check failed', claimsSet, "nbf", checkFailed);
  const exp = validateNumericDate(claimsSet, "exp");
  if (exp !== void 0 && exp <= now - tolerance)
    throw new JWTExpired('"exp" claim timestamp check failed', claimsSet, "exp", checkFailed);
  if (maxTokenAge !== void 0) {
    const age = now - iat, max = validateInput("maxTokenAge option", typeof maxTokenAge == "number" ? maxTokenAge : secs(maxTokenAge));
    if (max < 0)
      throw new TypeError("Invalid maxTokenAge option input");
    if (age - tolerance > max)
      throw new JWTExpired('"iat" claim timestamp check failed (too far in the past)', claimsSet, "iat", checkFailed);
    if (age < -tolerance)
      throw new JWTClaimValidationFailed('"iat" claim timestamp check failed (it should be in the past)', claimsSet, "iat", checkFailed);
  }
  return claimsSet;
}

// node_modules/jose/dist/webapi/jwt/verify.js
async function jwtVerify(jwt, key, options) {
  const [verified, b64] = await verifyCompact(jwt, prepareVerify(options), key);
  if (!b64)
    throw new JWTInvalid("JWTs MUST NOT use unencoded payload");
  const payload = validateClaimsSet(verified.protectedHeader, verified.payload, options);
  return { ...verified, payload };
}

// node_modules/jose/dist/webapi/jwks/local.js
function isUsableJWK(jwk, entry, alg, kid) {
  const { kty, key_ops: keyOps, ext, kid: jwkKid, alg: jwkAlg, use, crv } = jwk;
  return (ext === void 0 || typeof ext == "boolean") && (keyOps === void 0 || Array.isArray(keyOps) && keyOps.every((operation, index) => typeof operation == "string" && keyOps.indexOf(operation) === index) && keyOps.includes("verify")) && entry.kty.includes(kty) && (kid === void 0 || typeof kid == "string" && kid === jwkKid) && (jwkAlg === void 0 ? kty !== "AKP" : alg === jwkAlg) && (use === void 0 || use === "sig") && (!entry.crv || crv === entry.crv);
}
async function importWithAlgCache(cache2, jwk, entry) {
  const cached = cache2.get(jwk) || cache2.set(jwk, {}).get(jwk), { alg } = entry;
  if (cached[alg] === void 0) {
    const pending = jwkToKey(entry, jwk, true).then((key) => {
      if (key.type !== "public")
        throw new JWKSInvalid("JSON Web Key Set members must be public keys");
      return cached[alg] = key, key;
    }).catch((error) => {
      throw cached[alg] === pending && delete cached[alg], error;
    });
    cached[alg] = pending;
  }
  return cached[alg];
}
function createLocalJWKSet(jwks) {
  let snapshot;
  try {
    snapshot = structuredClone(jwks);
  } catch (cause) {
    throw new JWKSInvalid("JSON Web Key Set malformed", { cause });
  }
  if (!isJwkSet(snapshot))
    throw new JWKSInvalid("JSON Web Key Set malformed");
  const metadata = snapshot.keys.map((jwk) => {
    const normalized = snapshotJwk(jwk);
    return Array.isArray(normalized.key_ops) && (normalized.key_ops = [...normalized.key_ops]), normalized;
  }), cached = /* @__PURE__ */ new WeakMap();
  return Object.defineProperty(async (protectedHeader, token) => {
    const { alg, kid } = { ...protectedHeader, ...token?.header }, entry = typeof alg == "string" ? JWS[alg] : void 0;
    if (!entry || entry.secret)
      throw new JOSENotSupported('Unsupported "alg" value for a JSON Web Key Set');
    const candidates = snapshot.keys.filter((_, index) => isUsableJWK(metadata[index], entry, alg, kid)), { 0: jwk, length } = candidates;
    if (!length)
      throw new JWKSNoMatchingKey();
    if (length !== 1) {
      const error = new JWKSMultipleMatchingKeys();
      throw error[Symbol.asyncIterator] = async function* () {
        for (const jwk2 of candidates)
          try {
            yield await importWithAlgCache(cached, jwk2, entry);
          } catch {
          }
      }, error;
    }
    return importWithAlgCache(cached, jwk, entry);
  }, "jwks", {
    value: () => structuredClone(snapshot)
  });
}

// node_modules/jose/dist/webapi/jwks/remote.js
function isCloudflareWorkers() {
  return typeof WebSocketPair < "u" || typeof navigator < "u" && navigator.userAgent === "Cloudflare-Workers" || typeof EdgeRuntime < "u" && EdgeRuntime === "vercel";
}
var USER_AGENT;
(typeof navigator > "u" || !navigator.userAgent?.startsWith?.("Mozilla/5.0 ")) && (USER_AGENT = "jose/v6.3.1");
var customFetch = /* @__PURE__ */ Symbol();
async function fetchJwks(url, headers, signal, fetchImpl = fetch) {
  const response = await fetchImpl(url, {
    method: "GET",
    signal,
    redirect: "manual",
    headers
  }).catch((err) => {
    throw err.name === "TimeoutError" ? new JWKSTimeout(void 0, { cause: err }) : err;
  });
  if (response.status !== 200)
    throw new JOSEError("Expected 200 OK from the JSON Web Key Set HTTP response");
  try {
    return await response.json();
  } catch (cause) {
    throw signal.aborted ? new JWKSTimeout(void 0, { cause }) : new JOSEError("Failed to parse the JSON Web Key Set HTTP response as JSON", { cause });
  }
}
var jwksCache = /* @__PURE__ */ Symbol();
function isFreshFor(timestamp, duration) {
  return Number.isFinite(timestamp) && Date.now() < timestamp + duration;
}
function validateDuration(value, fallback, option) {
  if (Number.isNaN(value))
    throw new TypeError(`"${option}" option must not be NaN`);
  if (typeof value == "number" && value < 0)
    throw new TypeError(`"${option}" option must not be negative`);
  return typeof value == "number" ? value : fallback;
}
function createRemoteJWKSet(url, options) {
  if (!(url instanceof URL))
    throw new TypeError("url must be an instance of URL");
  const href = new URL(url.href).href, opts = options ?? {}, timeoutOption = opts.timeoutDuration;
  if (typeof timeoutOption == "number" && (!Number.isInteger(timeoutOption) || timeoutOption < 0))
    throw new TypeError('"timeoutDuration" option must be a non-negative integer');
  const timeoutDuration = typeof timeoutOption == "number" ? timeoutOption : 5e3, cooldownDuration = validateDuration(opts.cooldownDuration, 3e4, "cooldownDuration"), cacheMaxAge = validateDuration(opts.cacheMaxAge, 6e5, "cacheMaxAge"), headers = new Headers(opts.headers);
  USER_AGENT && !headers.has("User-Agent") && headers.set("User-Agent", USER_AGENT), headers.has("accept") || headers.set("accept", "application/json, application/jwk-set+json");
  const fetchImpl = opts[customFetch], cache2 = opts[jwksCache];
  let jwksTimestamp, pendingFetch, reloadSequence = 0, appliedSequence = 0, local;
  if (cache2 && typeof cache2 == "object") {
    const { uat, jwks } = cache2;
    isFreshFor(uat, cacheMaxAge) && isJwkSet(jwks) && (jwksTimestamp = uat, local = createLocalJWKSet(jwks));
  }
  const reload = async () => {
    if (pendingFetch && isCloudflareWorkers() && (pendingFetch = void 0), !pendingFetch) {
      const sequence = ++reloadSequence, current = pendingFetch = fetchJwks(href, headers, AbortSignal.timeout(timeoutDuration), fetchImpl).then((json) => {
        const next = createLocalJWKSet(json);
        if (sequence <= appliedSequence)
          return;
        local = next;
        const updatedAt = Date.now();
        cache2 && (cache2.uat = updatedAt, cache2.jwks = json), jwksTimestamp = updatedAt, appliedSequence = sequence;
      }).finally(() => {
        pendingFetch === current && (pendingFetch = void 0);
      });
    }
    await pendingFetch;
  };
  return Object.defineProperties(async (protectedHeader, token) => {
    (!local || !isFreshFor(jwksTimestamp, cacheMaxAge)) && await reload();
    try {
      return await local(protectedHeader, token);
    } catch (err) {
      if (err instanceof JWKSNoMatchingKey && !isFreshFor(jwksTimestamp, cooldownDuration))
        return await reload(), local(protectedHeader, token);
      throw err;
    }
  }, {
    coolingDown: {
      get: () => isFreshFor(jwksTimestamp, cooldownDuration),
      enumerable: true
    },
    fresh: {
      get: () => isFreshFor(jwksTimestamp, cacheMaxAge),
      enumerable: true
    },
    reload: {
      value: reload,
      enumerable: true
    },
    reloading: {
      get: () => !!pendingFetch,
      enumerable: true
    },
    jwks: {
      value: () => local?.jwks(),
      enumerable: true
    }
  });
}

// node_modules/jose/dist/webapi/util/decode_jwt.js
function decodeJwt(jwt) {
  if (typeof jwt != "string")
    throw new JWTInvalid("JWTs must use Compact JWS serialization, JWT must be a string");
  const { 1: encodedPayload, length } = jwt.split(".");
  if (length === 5)
    throw new JWTInvalid("Only JWTs using Compact JWS serialization can be decoded");
  if (length !== 3)
    throw new JWTInvalid("Invalid JWT");
  if (!encodedPayload)
    throw new JWTInvalid("JWTs must contain a payload");
  let claimsSetBytes;
  try {
    claimsSetBytes = decode(encodedPayload);
  } catch (cause) {
    throw new JWTInvalid("Failed to base64url decode the payload", { cause });
  }
  let claimsSet;
  try {
    claimsSet = JSON.parse(strictDecoder.decode(claimsSetBytes));
  } catch (cause) {
    throw new JWTInvalid("Failed to parse the decoded payload as JSON", { cause });
  }
  if (!isObject(claimsSet))
    throw new JWTInvalid("Invalid JWT Claims Set");
  return claimsSet;
}

// access-setup.js
function hints(assertion) {
  if (!assertion) return null;
  try {
    const { iss, aud } = decodeJwt(assertion);
    const team = typeof iss === "string" && /^https:\/\/([a-z0-9-]{1,63})\.cloudflareaccess\.com\/?$/.exec(iss)?.[1];
    const audience = Array.isArray(aud) && aud.length === 1 ? aud[0] : aud;
    if (team && typeof audience === "string" && /^[a-f0-9]{64}$/i.test(audience))
      return { team, audience };
  } catch {
  }
  return null;
}
function setupPage(request) {
  const values = hints(request.headers.get("Cf-Access-Jwt-Assertion"));
  const content = values ? `
  <p>\u05D4\u05E2\u05E8\u05DB\u05D9\u05DD \u05D4\u05D1\u05D0\u05D9\u05DD \u05D4\u05EA\u05E7\u05D1\u05DC\u05D5 \u05D1\u05D1\u05E7\u05E9\u05D4 \u05D4\u05E0\u05D5\u05DB\u05D7\u05D9\u05EA \u05D5\u05D8\u05E8\u05DD \u05D0\u05D5\u05DE\u05EA\u05D5. \u05D9\u05E9 \u05DC\u05D1\u05D3\u05D5\u05E7 \u05E9\u05D4\u05DD \u05E9\u05D9\u05D9\u05DB\u05D9\u05DD \u05DC\u05D9\u05D9\u05E9\u05D5\u05DD \u05E9\u05DC\u05DB\u05DD \u05D1\u05BECloudflare Access \u05DC\u05E4\u05E0\u05D9 \u05D4\u05E9\u05DE\u05D9\u05E8\u05D4.</p>
  <label>TEAM<input readonly dir="ltr" value="${values.team}"></label>
  <label>AUD<textarea readonly dir="ltr" rows="4">${values.audience}</textarea></label>
  <p>\u05DC\u05D4\u05E2\u05EA\u05E7\u05D4, \u05DC\u05D7\u05E6\u05D5 \u05DC\u05D7\u05D9\u05E6\u05D4 \u05D0\u05E8\u05D5\u05DB\u05D4 \u05E2\u05DC \u05D4\u05E2\u05E8\u05DA \u05D5\u05D1\u05D7\u05E8\u05D5 \u05D4\u05DB\u05D5\u05DC.</p>
  <p>\u05D1\u05BECloudflare \u05E4\u05EA\u05D7\u05D5 \u05D0\u05EA roy-delivery \u05D5\u05D1\u05D7\u05E8\u05D5 Settings \u2190 Runtime variables and secrets \u2190 Production. \u05D4\u05D5\u05E1\u05D9\u05E4\u05D5 \u05D0\u05EA \u05E9\u05E0\u05D9 \u05D4\u05DE\u05E9\u05EA\u05E0\u05D9\u05DD \u05DB\u05D8\u05E7\u05E1\u05D8 \u05D5\u05E9\u05DE\u05E8\u05D5 \u05D1\u05D0\u05DE\u05E6\u05E2\u05D5\u05EA Deploy.</p>` : `<p>\u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0\u05D5 \u05E4\u05E8\u05D8\u05D9 \u05D4\u05D6\u05D3\u05D4\u05D5\u05EA \u05DE\u05EA\u05D0\u05D9\u05DE\u05D9\u05DD. \u05D1\u05D3\u05E7\u05D5 \u05E9\u05D4\u05D2\u05E0\u05EA Access \u05DE\u05D5\u05E4\u05E2\u05DC\u05EA \u05E2\u05D1\u05D5\u05E8 All traffic \u05D5\u05E4\u05EA\u05D7\u05D5 \u05D0\u05EA \u05D4\u05D0\u05EA\u05E8 \u05D1\u05D7\u05DC\u05D5\u05DF \u05E4\u05E8\u05D8\u05D9 \u05DB\u05D3\u05D9 \u05DC\u05D4\u05EA\u05D7\u05D1\u05E8 \u05DE\u05D7\u05D3\u05E9.</p>`;
  return new Response(
    `<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>\u05D4\u05D2\u05D3\u05E8\u05EA \u05D2\u05D9\u05E9\u05D4</title><style>body{background:#f6f6f6;color:#222;font:17px/1.55 Arial;margin:0 auto;max-width:490px;padding:18px}main{background:white;border-radius:16px;border-top:5px solid #ff751f;padding:20px}h1{font-size:24px;margin:0}label{display:block;font-weight:bold;margin-top:12px}input,textarea{display:block;box-sizing:border-box;width:100%;font:16px/1.5 monospace;padding:10px;border:1px solid #ccc;border-radius:8px;overflow-wrap:anywhere}</style>
  <main><h1>\u05D4\u05E9\u05DC\u05DE\u05EA \u05D4\u05D2\u05D3\u05E8\u05EA \u05D4\u05D2\u05D9\u05E9\u05D4</h1>${content}</main></html>`,
    {
      status: 403,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
        "Cache-Control": "private, no-store"
      }
    }
  );
}

// demo.sql
var demo_default = "INSERT OR IGNORE INTO products VALUES\n('9030AB','\u05E0\u05D9\u05E1\u05D9\u05D5\u05DF \xB7 \u05DE\u05D2\u05E9 \u05E6\u05DC\u05E2\u05D5\u05EA \u05E9\u05D7\u05D5\u05E8','','','\u05E7\u05E8\u05D8\u05D5\u05DF',''),\n('100090','\u05E0\u05D9\u05E1\u05D9\u05D5\u05DF \xB7 \u05DB\u05E4\u05E4\u05D5\u05EA \u05E0\u05D9\u05D8\u05E8\u05D9\u05DC','','','\u05D1\u05D5\u05D3\u05D3',''),\n('3840AB','\u05E0\u05D9\u05E1\u05D9\u05D5\u05DF \xB7 \u05DB\u05D5\u05E1\u05D5\u05EA \u05E4\u05DC\u05E1\u05D8\u05D9\u05E7','','','\u05E7\u05E8\u05D8\u05D5\u05DF','');\n";

// schema.sql
var schema_default = "CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY,name TEXT NOT NULL,address TEXT NOT NULL,phone TEXT NOT NULL,code TEXT,identity_key TEXT,agent TEXT NOT NULL DEFAULT '',UNIQUE(agent,identity_key));\nCREATE UNIQUE INDEX IF NOT EXISTS customer_agent_code ON customers(agent,code) WHERE code!='';\nCREATE TABLE IF NOT EXISTS products(sku TEXT PRIMARY KEY NOT NULL,name TEXT NOT NULL,barcode TEXT,category TEXT,unit TEXT,pack TEXT);\nCREATE TABLE IF NOT EXISTS drafts(id TEXT PRIMARY KEY,agent TEXT,data TEXT,updated INTEGER);\nCREATE TABLE IF NOT EXISTS orders(num INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,agent TEXT,created INTEGER,day TEXT,data TEXT,entered INTEGER DEFAULT 0,canceled INTEGER DEFAULT 0,pdf TEXT);\nCREATE TABLE IF NOT EXISTS chunks(upload TEXT,part INTEGER,bytes BLOB,PRIMARY KEY(upload,part));\nCREATE TABLE IF NOT EXISTS audit(num INTEGER,actor TEXT,at INTEGER,action TEXT);\n";

// worker.js
var keys;
var sampleName = "\u05D0\u05E7\u05D5\u05E0\u05D5\u05DE\u05D9\u05E7\u05D4 4 \u05DC\u05D9\u05D8\u05E8 \u05D8\u05D0\u05E6'";
var agents = ["\u05D1\u05E8\u05E7", "\u05E8\u05D5\u05E2\u05D9", "\u05E8\u05D5\u05EA\u05D9"];
function check(ok, message2 = "\u05E4\u05E8\u05D8\u05D9\u05DD \u05D7\u05E1\u05E8\u05D9\u05DD \u05D0\u05D5 \u05E9\u05D2\u05D5\u05D9\u05D9\u05DD", status = 400) {
  if (!ok) throw new Response(message2, { status });
}
var valid = (s) => typeof s === "string" && s.trim() && s.length <= 500;
var uuid = (s) => typeof s === "string" && /^[a-f0-9-]{36}$/.test(s);
var customer = (c) => c && [c.name, c.address, c.phone].every(valid) && typeof c.code === "string" && c.code.length <= 80;
var identity = (c) => c.name.toLowerCase().replace(/\s/g, "") + "|" + c.phone.replace(/\D/g, "");
var product = "INSERT INTO products(sku,name,barcode,category,unit,pack) VALUES(?,?,?,?,?,?) ON CONFLICT(sku) DO UPDATE SET name=excluded.name,barcode=excluded.barcode,category=excluded.category,unit=excluded.unit,pack=excluded.pack";
var cols = "num,id,agent,created,day,data,entered,canceled,pdf IS NOT NULL AS ready";
async function handle(r, e) {
  const u = new URL(r.url), path = u.pathname.slice(5), q = u.searchParams, local = e.LOCAL === "yes" && ["localhost", "127.0.0.1"].includes(u.hostname);
  const direct = !local && e.MODE === "test" && e.DIRECT_ENTRY === "yes";
  let email = local ? "local" : null;
  if (!local && !direct) {
    const issuer = "https://" + e.TEAM + ".cloudflareaccess.com";
    if ((!e.TEAM || !e.AUD) && u.pathname === "/" && r.method === "GET")
      return setupPage(r);
    check(e.TEAM && e.AUD, "\u05E0\u05D3\u05E8\u05E9\u05EA \u05D4\u05D2\u05D3\u05E8\u05EA \u05D2\u05D9\u05E9\u05D4", 403);
    try {
      keys ??= createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"));
      email = (await jwtVerify(r.headers.get("Cf-Access-Jwt-Assertion"), keys, {
        issuer,
        audience: e.AUD,
        algorithms: ["RS256"]
      })).payload.email.toLowerCase();
    } catch {
      throw new Response("\u05D2\u05D9\u05E9\u05D4 \u05D7\u05E1\u05D5\u05DE\u05D4", { status: 403 });
    }
  }
  if (!u.pathname.startsWith("/api/")) return e.ASSETS.fetch(r);
  const admin = local || !!email && (e.ADMINS || "").toLowerCase().split(",").map((x) => x.trim()).includes(email);
  const test = local || e.MODE !== "live";
  const write = r.method === "POST";
  check(
    r.method === "GET" || write && r.headers.get("x-roy") === "1",
    "\u05D2\u05D9\u05E9\u05D4 \u05D7\u05E1\u05D5\u05DE\u05D4",
    403
  );
  const stmt = (sql, ...args) => e.DB.prepare(sql).bind(...args);
  const all = async (...a) => (await stmt(...a).all()).results;
  const first = (...a) => stmt(...a).first();
  const body = write && path !== "chunk" ? await r.json() : {};
  const b = body, now = Date.now(), offset = Math.max(0, Number(q.get("offset")) || 0), s = (q.get("q") || "").trim().toLowerCase();
  const scope = q.get("agent") || "";
  if (!write && ["customers", "orders", "pdf"].includes(path)) {
    check(agents.includes(scope) || admin && !scope, "\u05D9\u05E9 \u05DC\u05D1\u05D7\u05D5\u05E8 \u05E1\u05D5\u05DB\u05DF", 403);
  }
  if (!write) {
    switch (path) {
      case "info":
        if (!await first(
          "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='orders'"
        )) {
          const statements = (direct ? schema_default + "\n" + demo_default : schema_default).split(";").map((sql) => sql.trim()).filter(Boolean);
          await e.DB.batch(statements.map((sql) => stmt(sql)));
        }
        const migrated = () => first(
          "SELECT 1 FROM pragma_table_info('customers') WHERE name='agent'"
        );
        if (!await migrated()) {
          try {
            await e.DB.batch([
              stmt("ALTER TABLE customers RENAME TO customers_legacy"),
              ...schema_default.split(";").slice(0, 2).map((sql) => stmt(sql.trim())),
              stmt(`WITH links AS (
                SELECT json_extract(data,'$.customer.id') AS cid,agent FROM drafts
                UNION SELECT json_extract(data,'$.customer.id'),agent FROM orders
              ), owners AS (
                SELECT cid,min(agent) AS owner FROM links GROUP BY cid HAVING count(*)=1
              )
              INSERT INTO customers(id,name,address,phone,code,identity_key,agent)
              SELECT c.id,c.name,c.address,c.phone,c.code,c.identity_key,coalesce(o.owner,'')
              FROM customers_legacy c LEFT JOIN owners o ON c.id=o.cid`)
            ]);
          } catch (error) {
            if (!await migrated()) throw error;
          }
        }
        if (direct || local) {
          await stmt(
            "INSERT OR IGNORE INTO products (sku,name,barcode,category,unit,pack) VALUES ('',?,'','\u05E0\u05D9\u05E1\u05D9\u05D5\u05DF','\u05E7\u05E8\u05D8\u05D5\u05DF','')",
            sampleName
          ).run();
        }
        return {
          admin,
          direct,
          test,
          local,
          last: (await first("SELECT max(num) n FROM orders")).n || 0
        };
      case "customers":
        return all(
          "SELECT * FROM customers WHERE (?='' OR agent=?) AND instr(lower(name||' '||phone||' '||code),?) ORDER BY id DESC LIMIT 50 OFFSET ?",
          scope,
          scope,
          s,
          offset
        );
      case "products":
        return all(
          "SELECT * FROM products WHERE instr(lower(name||' '||sku||' '||barcode),?) ORDER BY sku LIMIT 50 OFFSET ?",
          s,
          offset
        );
      case "drafts":
        return all(
          "SELECT * FROM drafts WHERE agent=? ORDER BY updated DESC",
          q.get("agent")
        );
      case "orders":
        return all(
          "SELECT " + cols + " FROM orders WHERE instr(lower(json_extract(data,'$.customer.name')||' '||printf('%06d',num)||' '||num),?) AND (?='' OR agent=?) AND (?='' OR day=?) AND (?='' OR entered=?) ORDER BY num DESC LIMIT 50 OFFSET ?",
          s,
          ...["agent", "day", "entered"].flatMap((k) => [
            q.get(k) || "",
            q.get(k) || ""
          ]),
          offset
        );
      case "pdf": {
        const rows = await all(
          "SELECT bytes FROM chunks WHERE upload=(SELECT pdf FROM orders WHERE num=? AND (?='' OR agent=?)) ORDER BY part",
          q.get("num"),
          scope,
          scope
        );
        check(rows.length, "\u05D8\u05E8\u05DD \u05E0\u05D5\u05E6\u05E8 \u05E7\u05D5\u05D1\u05E5", 404);
        const bytes = new Uint8Array(
          rows.reduce((n, x) => n + x.bytes.length, 0)
        );
        let pos = 0;
        for (const row of rows) {
          bytes.set(row.bytes, pos);
          pos += row.bytes.length;
        }
        return new Response(bytes, {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": "attachment"
          }
        });
      }
      case "backup":
        check(admin, "\u05D0\u05D9\u05DF \u05D4\u05E8\u05E9\u05D0\u05D4", 403);
        check(
          [
            "orders",
            "drafts",
            "customers",
            "products",
            "audit",
            "chunks"
          ].includes(q.get("table"))
        );
        return all(
          "SELECT " + (q.get("table") === "chunks" ? "upload,part,hex(bytes) AS hex" : "*") + " FROM " + q.get("table") + " ORDER BY rowid LIMIT " + (q.get("table") === "chunks" ? 1 : 50) + " OFFSET ?",
          offset
        );
    }
  } else {
    if (path === "customer") {
      check(customer(b) && b.phone.replace(/\D/g, "").length >= 7);
      const values = [b.name, b.address, b.phone, b.code, identity(b)];
      check(agents.includes(b.agent), "\u05D9\u05E9 \u05DC\u05D1\u05D7\u05D5\u05E8 \u05E1\u05D5\u05DB\u05DF");
      if (!b.id)
        return first(
          "INSERT INTO customers(name,address,phone,code,identity_key,agent) VALUES(?,?,?,?,?,?) RETURNING *",
          ...values,
          b.agent
        );
      const updated = await first(
        "UPDATE customers SET name=?,address=?,phone=?,code=?,identity_key=?,agent=? WHERE id=? AND (agent=? OR (agent='' AND ?=1)) RETURNING *",
        ...values,
        b.agent,
        b.id,
        b.agent,
        Number(admin)
      );
      check(updated, "\u05D4\u05DC\u05E7\u05D5\u05D7 \u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0 \u05D0\u05E6\u05DC \u05D4\u05E1\u05D5\u05DB\u05DF", 404);
      return updated;
    }
    if (path === "draft" || path === "send") {
      check(
        uuid(b.id) && agents.includes(b.agent) && customer(b.customer) && Array.isArray(b.items) && typeof b.notes === "string" && b.notes.length <= 1e3
      );
      check(
        b.items.every(
          (i) => valid(i.name) && (valid(i.sku) || (direct || local) && i.sku === "" && i.name === sampleName) && ["\u05E7\u05E8\u05D8\u05D5\u05DF", "\u05D1\u05D5\u05D3\u05D3"].includes(i.unit) && Number.isSafeInteger(i.qty) && i.qty > 0 && i.qty <= 999999
        )
      );
      check(
        await first(
          "SELECT 1 FROM customers WHERE id=? AND agent=?",
          b.customer.id ?? null,
          b.agent
        ),
        "\u05D9\u05E9 \u05DC\u05D1\u05D7\u05D5\u05E8 \u05DC\u05E7\u05D5\u05D7 \u05D4\u05E9\u05D9\u05D9\u05DA \u05DC\u05E1\u05D5\u05DB\u05DF",
        403
      );
      check(
        !await first(
          "SELECT 1 FROM drafts WHERE id=? AND agent<>?",
          b.id,
          b.agent
        ),
        "\u05D8\u05D9\u05D5\u05D8\u05D4 \u05E9\u05DC \u05E1\u05D5\u05DB\u05DF \u05D0\u05D7\u05E8",
        403
      );
      const data = JSON.stringify({
        customer: b.customer,
        items: b.items,
        notes: b.notes,
        test,
        contact: e.CONTACT || "",
        bank: e.BANK_DETAILS || ""
      });
      check(data.length < 4e5, "\u05D4\u05D4\u05D6\u05DE\u05E0\u05D4 \u05D2\u05D3\u05D5\u05DC\u05D4 \u05DE\u05D3\u05D9");
      if (path === "draft") {
        await stmt(
          "INSERT INTO drafts SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM orders WHERE id=?) ON CONFLICT(id) DO UPDATE SET data=excluded.data,updated=excluded.updated WHERE drafts.agent=excluded.agent",
          b.id,
          b.agent,
          data,
          now,
          b.id
        ).run();
        return true;
      }
      check(b.items.length, "\u05D9\u05E9 \u05DC\u05D4\u05D5\u05E1\u05D9\u05E3 \u05DE\u05D5\u05E6\u05E8");
      const day = new Date(now).toLocaleDateString("sv-SE", {
        timeZone: "Asia/Jerusalem"
      });
      const res = await e.DB.batch([
        stmt(
          "INSERT INTO orders(id,agent,created,day,data) SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM orders WHERE id=?)",
          b.id,
          b.agent,
          now,
          day,
          data,
          b.id
        ),
        stmt("DELETE FROM drafts WHERE id=? AND agent=?", b.id, b.agent),
        stmt(
          "SELECT " + cols + " FROM orders WHERE id=? AND agent=?",
          b.id,
          b.agent
        )
      ]);
      check(res[2].results.length, "\u05DC\u05D0 \u05E0\u05D9\u05EA\u05DF \u05DC\u05E9\u05DC\u05D5\u05D7 \u05D4\u05D6\u05DE\u05E0\u05D4 \u05D6\u05D5", 409);
      return res[2].results[0];
    }
    if (path === "chunk") {
      const id = q.get("id"), part = Number(q.get("part")), buf = await r.arrayBuffer();
      check(
        uuid(id) && Number.isInteger(part) && part >= 0 && buf.byteLength <= 5e5
      );
      await stmt(
        "INSERT INTO chunks SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM orders WHERE pdf=?)",
        id,
        part,
        buf,
        id
      ).run();
      return true;
    }
    if (path === "finish") {
      check(uuid(b.id) && b.count > 0 && agents.includes(b.agent));
      await stmt(
        "UPDATE orders SET pdf=? WHERE num=? AND agent=? AND pdf IS NULL AND (SELECT CASE WHEN min(part)=0 AND max(part)=count(*)-1 THEN count(*) ELSE 0 END FROM chunks WHERE upload=?)=?",
        b.id,
        b.num,
        b.agent,
        b.id,
        b.count
      ).run();
      return !!(await first(
        "SELECT pdf FROM orders WHERE num=? AND agent=?",
        b.num,
        b.agent
      ))?.pdf;
    }
    check(admin, "\u05D0\u05D9\u05DF \u05D4\u05E8\u05E9\u05D0\u05EA \u05E0\u05D9\u05D4\u05D5\u05DC", 403);
    if (path === "import") {
      check(Array.isArray(b) && b.length > 0 && b.length <= 80);
      await e.DB.batch(
        b.map((p) => {
          check(valid(p.sku) && valid(p.name));
          return stmt(
            product,
            p.sku,
            p.name,
            p.barcode || "",
            p.category || "",
            p.unit || "",
            p.pack || ""
          );
        })
      );
      return true;
    }
    if (path === "status") {
      check(["entered", "canceled"].includes(b.key));
      await e.DB.batch([
        stmt(
          "UPDATE orders SET " + b.key + "=? WHERE num=?",
          b.value ? 1 : 0,
          b.num
        ),
        stmt(
          "INSERT INTO audit VALUES(?,?,?,?)",
          b.num,
          email,
          now,
          JSON.stringify(b)
        )
      ]);
      return true;
    }
    if (path === "restore") {
      check(
        b.table !== "orders" || b.rows.every((row) => JSON.parse(row.data).test === test)
      );
      const fields = {
        customers: "id,name,address,phone,code,identity_key,agent",
        products: "sku,name,barcode,category,unit,pack",
        drafts: "id,agent,data,updated",
        orders: "num,id,agent,created,day,data,entered,canceled,pdf",
        chunks: "upload,part,bytes",
        audit: "num,actor,at,action"
      };
      check(Object.hasOwn(fields, b.table) && b.rows.length <= 50);
      const names = fields[b.table].split(",");
      await e.DB.batch(
        b.rows.map(
          (row) => stmt(
            "INSERT OR IGNORE INTO " + b.table + " (" + fields[b.table] + ") VALUES(" + names.map(() => "?").join(",") + ")",
            ...names.map(
              (k) => k === "bytes" ? Uint8Array.from(row.hex.match(/../g), (x) => parseInt(x, 16)).buffer : k === "agent" && b.table === "customers" ? row.agent ?? "" : row[k]
            )
          )
        )
      );
      return true;
    }
  }
  throw new Response("\u05DC\u05D0 \u05E0\u05DE\u05E6\u05D0", { status: 404 });
}
var worker_default = {
  async fetch(r, e) {
    try {
      const result = await handle(r, e);
      if (result instanceof Response) {
        const response = new Response(result.body, result);
        response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
        response.headers.set("X-Content-Type-Options", "nosniff");
        response.headers.set("X-Frame-Options", "SAMEORIGIN");
        response.headers.set("Cache-Control", "private, no-store");
        return response;
      }
      return Response.json(result, {
        headers: { "Cache-Control": "no-store" }
      });
    } catch (err) {
      if (err instanceof Response) return err;
      if (String(err).includes("UNIQUE"))
        return new Response("\u05D4\u05E8\u05E9\u05D5\u05DE\u05D4 \u05DB\u05D1\u05E8 \u05E7\u05D9\u05D9\u05DE\u05EA. \u05D9\u05E9 \u05DC\u05D1\u05D3\u05D5\u05E7 \u05DB\u05E4\u05D9\u05DC\u05D5\u05D9\u05D5\u05EA.", {
          status: 409
        });
      console.error(err.message);
      return new Response("\u05E9\u05D2\u05D9\u05D0\u05D4 \u05D1\u05E9\u05DE\u05D9\u05E8\u05D4 \u05D0\u05D5 \u05D1\u05E7\u05E8\u05D9\u05D0\u05D4. \u05E0\u05E1\u05D5 \u05E9\u05D5\u05D1", { status: 500 });
    }
  }
};
export {
  worker_default as default
};
