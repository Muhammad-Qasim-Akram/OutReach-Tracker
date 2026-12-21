function normalizeWebsite(website) {
  if (typeof website !== 'string' || !website.trim()) {
    throw new TypeError('Website must be a valid HTTP or HTTPS URL');
  }

  let url;
  try {
    url = new URL(website.trim());
  } catch (err) {
    throw new TypeError('Website must be a valid HTTP or HTTPS URL');
  }

  if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password) {
    throw new TypeError('Website must be a valid HTTP or HTTPS URL');
  }

  const hostname = url.host.toLowerCase().replace(/^www\./, '');
  const pathname = url.pathname.replace(/\/+$/, '');
  return `${hostname}${pathname}${url.search}`;
}

module.exports = { normalizeWebsite };
