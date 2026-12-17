/** The eleven vulnerability categories in the OWASP Benchmark for Java, version 1.2. */
export const CATEGORIES = [
  'cmdi',
  'crypto',
  'hash',
  'ldapi',
  'pathtraver',
  'securecookie',
  'sqli',
  'trustbound',
  'weakrand',
  'xpathi',
  'xss',
] as const

export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_NAMES: Record<Category, string> = {
  cmdi: 'Command injection',
  crypto: 'Weak encryption',
  hash: 'Weak hashing',
  ldapi: 'LDAP injection',
  pathtraver: 'Path traversal',
  securecookie: 'Cookie without Secure flag',
  sqli: 'SQL injection',
  trustbound: 'Trust boundary violation',
  weakrand: 'Weak randomness',
  xpathi: 'XPath injection',
  xss: 'Cross-site scripting',
}

/** The CWE the Benchmark files each category under. */
export const CATEGORY_CWE: Record<Category, number> = {
  cmdi: 78,
  crypto: 327,
  hash: 328,
  ldapi: 90,
  pathtraver: 22,
  securecookie: 614,
  sqli: 89,
  trustbound: 501,
  weakrand: 330,
  xpathi: 643,
  xss: 79,
}

/**
 * CWEs that count as a report of each category. Beyond the Benchmark's own CWE, only close children
 * are accepted (for example CWE-338, a weak random generator used for security, under CWE-330).
 * Parent or loosely related CWEs are left out, so a vague report does not earn a hit.
 */
export const CWE_TO_CATEGORY: Readonly<Record<number, Category>> = {
  78: 'cmdi',
  77: 'cmdi',
  327: 'crypto',
  326: 'crypto',
  780: 'crypto',
  328: 'hash',
  916: 'hash',
  90: 'ldapi',
  22: 'pathtraver',
  23: 'pathtraver',
  36: 'pathtraver',
  73: 'pathtraver',
  614: 'securecookie',
  89: 'sqli',
  564: 'sqli',
  501: 'trustbound',
  330: 'weakrand',
  338: 'weakrand',
  643: 'xpathi',
  79: 'xss',
  80: 'xss',
}

/** SpotBugs and FindSecBugs bug types, counted alongside any CWE the report gives. */
export const SPOTBUGS_TYPES: Readonly<Record<string, Category>> = {
  COMMAND_INJECTION: 'cmdi',
  CIPHER_INTEGRITY: 'crypto',
  DES_USAGE: 'crypto',
  TDES_USAGE: 'crypto',
  ECB_MODE: 'crypto',
  PADDING_ORACLE: 'crypto',
  STATIC_IV: 'crypto',
  WEAK_MESSAGE_DIGEST_MD5: 'hash',
  WEAK_MESSAGE_DIGEST_SHA1: 'hash',
  LDAP_INJECTION: 'ldapi',
  PATH_TRAVERSAL_IN: 'pathtraver',
  PATH_TRAVERSAL_OUT: 'pathtraver',
  PT_RELATIVE_PATH_TRAVERSAL: 'pathtraver',
  PT_ABSOLUTE_PATH_TRAVERSAL: 'pathtraver',
  INSECURE_COOKIE: 'securecookie',
  SQL_INJECTION: 'sqli',
  SQL_INJECTION_JDBC: 'sqli',
  SQL_INJECTION_SPRING_JDBC: 'sqli',
  SQL_INJECTION_HIBERNATE: 'sqli',
  SQL_INJECTION_JPA: 'sqli',
  SQL_PREPARED_STATEMENT_GENERATED_FROM_NONCONSTANT_STRING: 'sqli',
  SQL_NONCONSTANT_STRING_PASSED_TO_EXECUTE: 'sqli',
  TRUST_BOUNDARY_VIOLATION: 'trustbound',
  PREDICTABLE_RANDOM: 'weakrand',
  XPATH_INJECTION: 'xpathi',
  XSS_REQUEST_WRAPPER: 'xss',
  XSS_SERVLET: 'xss',
  XSS_JSP_PRINT: 'xss',
  XSS_REQUEST_PARAMETER_TO_SERVLET_WRITER: 'xss',
  XSS_REQUEST_PARAMETER_TO_SEND_ERROR: 'xss',
  XSS_REQUEST_PARAMETER_TO_JSP_WRITER: 'xss',
}

export function categoryOfCwe(cwe: number): Category | undefined {
  return CWE_TO_CATEGORY[cwe]
}

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value)
}
