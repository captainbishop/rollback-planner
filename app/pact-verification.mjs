export function matchesVerification(record, provider, check) {
  if (record?.providerName !== provider.name || record.providerApplicationVersion !== provider.version
    || record.success !== (check.result === 'pass') || typeof record.verificationDate !== 'string'
    || Date.parse(record.verificationDate) !== Date.parse(check.verifiedAt)) return false;

  const originalPath = new URL(check.url).pathname;
  // Pact Broker can omit the consumer-version metadata segment from its canonical self link.
  const canonicalPath = originalPath.replace(/\/metadata\/[^/]+(?=\/verification-results\/)/, '');
  try {
    const path = new URL(record._links?.self?.href).pathname;
    return path === originalPath || path === canonicalPath;
  } catch {
    return false;
  }
}

export function httpStatusMismatch(value) {
  const match = typeof value === 'string' && /^expected ([1-5]\d\d) but was ([1-5]\d\d)$/.exec(value);
  if (match && match[1] !== match[2]) return 'expected ' + match[1] + ' but was ' + match[2];
}

export function verificationStatusMismatch(record) {
  if (!Array.isArray(record.testResults)) return;
  for (const result of record.testResults) {
    if (result?.success !== false || !Array.isArray(result.mismatches)) continue;
    for (const mismatch of result.mismatches) {
      if (mismatch?.attribute !== 'status') continue;
      const summary = httpStatusMismatch(mismatch.description);
      if (summary) return summary;
    }
  }
}
