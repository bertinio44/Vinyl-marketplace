const HttpError = require('./HttpError');

function invalid(message) {
  throw new HttpError(400, 'VALIDATION_ERROR', message);
}

function checkKeys(value, allowed) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('Expected an object');
  const keys = Object.keys(value);
  if (!keys.length || keys.some(key => !allowed.includes(key))) invalid('Missing or unexpected fields');
}

function checkText(value, max, field) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) invalid('Invalid ' + field);
}

function validateListing(body, partial = false) {
  checkKeys(body, ['price', 'condition', 'description', 'vinyl']);
  if (!partial || 'price' in body) {
    if (!Number.isSafeInteger(body.price) || body.price <= 0) invalid('Expected a positive price in cents');
  }
  if ((!partial || 'condition' in body) && !['M', 'NM', 'VG+', 'VG', 'G+', 'G', 'F', 'P'].includes(body.condition)) {
    invalid('Invalid condition');
  }
  if ('description' in body) checkText(body.description, 2000, 'description');
  if (!partial || 'vinyl' in body) {
    const vinyl = body.vinyl;
    checkKeys(vinyl, ['title', 'artist', 'genre', 'format', 'releaseYear']);
    if (!partial || 'title' in vinyl) checkText(vinyl.title, 150, 'title');
    if (!partial || 'artist' in vinyl) checkText(vinyl.artist, 150, 'artist');
    if ('genre' in vinyl) checkText(vinyl.genre, 60, 'genre');
    if ('format' in vinyl) checkText(vinyl.format, 30, 'format');
    if ('releaseYear' in vinyl && (!Number.isInteger(vinyl.releaseYear)
        || vinyl.releaseYear < 1900 || vinyl.releaseYear > new Date().getFullYear())) invalid('Invalid year');
  }
  return { ...body };
}

module.exports = validateListing;
