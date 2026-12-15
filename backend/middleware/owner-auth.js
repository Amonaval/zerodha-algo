const profiles = require('./profile-auth');
function isOwner(req) {
  const owner = process.env.OWNER_PROFILE;
  if (!owner || req.get('x-profile') !== owner) return false;
  return profiles.verify(owner, req.get('x-profile-token'));
}
function ownerOnly(req,res,next) {
  if (!isOwner(req)) return res.status(403).json({ success: false, error: 'Owner authorization required' });
  next();
}
module.exports = { isOwner, ownerOnly };
