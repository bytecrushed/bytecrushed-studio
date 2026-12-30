import crypto from 'node:crypto';

export const EMAIL_STORAGE_TIERS = {
  standard: {
    id: 'standard',
    name: 'Standard Mailbox',
    quotaMb: 10240,
    monthlyGbp: 4
  },
  pro: {
    id: 'pro',
    name: 'Pro Mailbox',
    quotaMb: 51200,
    monthlyGbp: 8
  }
};

export function normalizeDomain(domain) {
  return String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '');
}

export function normalizeCluster(cluster) {
  const c = String(cluster || process.env.OPENSRS_EMAIL_CLUSTER || 'a').trim().toLowerCase();
  return c === 'b' ? 'b' : 'a';
}

export function getOpenSrsClusterConfig(cluster = 'a', domain = '') {
  const normCluster = normalizeCluster(cluster);
  const cleanDomain = normalizeDomain(domain);
  const webmailHost = process.env.EMAIL_WEBMAIL_HOST?.trim() || 'webmail.bytecrushed.com';

  return {
    cluster: normCluster,
    mxHost: cleanDomain ? `mx.${cleanDomain}.cust.${normCluster}.hostedemail.com` : `mx.cust.${normCluster}.hostedemail.com`,
    mxPriority: 10,
    mailCname: cleanDomain ? `mail.${cleanDomain}.cust.${normCluster}.hostedemail.com` : `mail.cust.${normCluster}.hostedemail.com`,
    imapHost: `mail.${normCluster}.hostedemail.com`,
    imapPort: 993,
    smtpHost: `mail.${normCluster}.hostedemail.com`,
    smtpPort: 465,
    spfInclude: '_spf.hostedemail.com',
    apiBase: `https://admin.${normCluster}.hostedemail.com/api`,
    webmailHost
  };
}

export function detectEmailProviderFromMx(mxRecords) {
  if (!Array.isArray(mxRecords) || mxRecords.length === 0) {
    return 'none';
  }
  const exchanges = mxRecords
    .map((r) => String(typeof r === 'string' ? r : r?.exchange || r?.content || '').toLowerCase())
    .filter(Boolean);

  if (exchanges.length === 0) return 'none';

  const joined = exchanges.join(' ');
  if (joined.includes('google.com') || joined.includes('googlemail.com') || joined.includes('smtp.google.com')) {
    return 'google_workspace';
  }
  if (joined.includes('outlook.com') || joined.includes('protection.outlook.com') || joined.includes('microsoft.com')) {
    return 'microsoft_365';
  }
  if (joined.includes('zoho.com') || joined.includes('zoho.eu') || joined.includes('zohomail')) {
    return 'zoho';
  }
  if (joined.includes('fastmail.com') || joined.includes('messagingengine.com')) {
    return 'fastmail';
  }
  if (joined.includes('hostedemail.com')) {
    return 'opensrs';
  }
  return 'custom';
}

export function generateDkimKeyPair(selector = 'bcmail') {
  const cleanSelector = String(selector || 'bcmail').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'bcmail';
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
  const publicKeyBase64 = publicKey.toString('base64');
  return {
    selector: cleanSelector,
    privateKeyPem: privateKey,
    publicKeyBase64,
    dnsName: `${cleanSelector}._domainkey`,
    txtValue: `v=DKIM1; k=rsa; p=${publicKeyBase64}`
  };
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateAppleMobileconfig({
  email,
  displayName,
  imapHost,
  imapPort = 993,
  smtpHost,
  smtpPort = 465,
  organization = 'bytecrushed'
}) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const domain = cleanEmail.includes('@') ? cleanEmail.split('@')[1] : 'bytecrushed.com';
  const label = displayName || cleanEmail;
  const emailUuid = crypto.randomUUID().toUpperCase();
  const profileUuid = crypto.randomUUID().toUpperCase();
  const identifierBase = `com.bytecrushed.mail.${domain.replace(/[^a-z0-9.-]/g, '')}.${cleanEmail.split('@')[0].replace(/[^a-z0-9._-]/g, '')}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>EmailAccountDescription</key>
      <string>${escapeXml(label)}</string>
      <key>EmailAccountName</key>
      <string>${escapeXml(label)}</string>
      <key>EmailAccountType</key>
      <string>EmailTypeIMAP</string>
      <key>EmailAddress</key>
      <string>${escapeXml(cleanEmail)}</string>
      <key>IncomingMailServerAuthentication</key>
      <string>EmailAuthPassword</string>
      <key>IncomingMailServerHostName</key>
      <string>${escapeXml(imapHost)}</string>
      <key>IncomingMailServerPortNumber</key>
      <integer>${Number(imapPort)}</integer>
      <key>IncomingMailServerUseSSL</key>
      <true/>
      <key>IncomingMailServerUsername</key>
      <string>${escapeXml(cleanEmail)}</string>
      <key>OutgoingMailServerAuthentication</key>
      <string>EmailAuthPassword</string>
      <key>OutgoingMailServerHostName</key>
      <string>${escapeXml(smtpHost)}</string>
      <key>OutgoingMailServerPortNumber</key>
      <integer>${Number(smtpPort)}</integer>
      <key>OutgoingMailServerUseSSL</key>
      <true/>
      <key>OutgoingMailServerUsername</key>
      <string>${escapeXml(cleanEmail)}</string>
      <key>OutgoingPasswordSameAsIncomingPassword</key>
      <true/>
      <key>PayloadDescription</key>
      <string>Configures IMAP and SMTP email settings for ${escapeXml(cleanEmail)}</string>
      <key>PayloadDisplayName</key>
      <string>${escapeXml(cleanEmail)}</string>
      <key>PayloadIdentifier</key>
      <string>${escapeXml(identifierBase)}.account</string>
      <key>PayloadType</key>
      <string>com.apple.mail.managed</string>
      <key>PayloadUUID</key>
      <string>${emailUuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
    </dict>
  </array>
  <key>PayloadDisplayName</key>
  <string>${escapeXml(`${organization} Email — ${cleanEmail}`)}</string>
  <key>PayloadIdentifier</key>
  <string>${escapeXml(identifierBase)}.profile</string>
  <key>PayloadOrganization</key>
  <string>${escapeXml(organization)}</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${profileUuid}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}

export function generateAutoconfigXml({
  domain,
  imapHost,
  imapPort = 993,
  smtpHost,
  smtpPort = 465
}) {
  const cleanDomain = normalizeDomain(domain);
  return `<?xml version="1.0" encoding="UTF-8"?>
<clientConfig version="1.1">
  <emailProvider id="${escapeXml(cleanDomain)}">
    <domain>${escapeXml(cleanDomain)}</domain>
    <displayName>${escapeXml(cleanDomain)} Mail</displayName>
    <displayShortName>${escapeXml(cleanDomain)}</displayShortName>
    <incomingServer type="imap">
      <hostname>${escapeXml(imapHost)}</hostname>
      <port>${Number(imapPort)}</port>
      <socketType>SSL</socketType>
      <authentication>password-cleartext</authentication>
      <username>%EMAILADDRESS%</username>
    </incomingServer>
    <outgoingServer type="smtp">
      <hostname>${escapeXml(smtpHost)}</hostname>
      <port>${Number(smtpPort)}</port>
      <socketType>SSL</socketType>
      <authentication>password-cleartext</authentication>
      <username>%EMAILADDRESS%</username>
    </outgoingServer>
  </emailProvider>
</clientConfig>
`;
}
