const jwt = require('jsonwebtoken');
require('dotenv').config();

// Middleware that protects routes requiring authentication.
// Reads the JWT from the Authorization header (Bearer <token>), verifies it,
// and attaches the decoded user payload to req.user so downstream handlers
// can access the authenticated user's id, username, and role.
// Returns 401 if the token is missing or invalid.
exports.protect = (req, res, next) => {
  let token;

  //console.log(`Req Header: ${req.headers.authorization}`);

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      //console.log(`TOKEN : ${token}`);

      //console.table(decoded);

      req.user = decoded;
      next();
    } catch (err) {
      console.log(err);
      res.status(401).json({ error: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ error: 'Not authorized, no token' });
  }
};

// Middleware that restricts access to admin users only.
// Must be used after `protect` so that req.user is already populated.
// Returns 403 if the authenticated user does not have the 'admin' role.
exports.adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Not authorized' });
  }
};
