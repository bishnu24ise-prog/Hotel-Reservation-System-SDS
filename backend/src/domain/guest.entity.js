/**
 * Domain Entity: Guest (Module 1 & 2).
 * Plain JavaScript entity with no Mongoose or Express dependencies.
 */

class Guest {
  constructor({
    id = null,
    userName,
    fullName,
    email,
    phone = '',
    role = 'user',
    verified = false,
    status = 'register'
  }) {
    if (!email) throw new Error('Guest email is required');

    this.id = id;
    this.userName = userName || '';
    this.fullName = fullName || '';
    this.email = email;
    this.phone = phone;
    this.role = role;
    this.verified = Boolean(verified);
    this.status = status;
  }

  isBlocked() {
    return this.status === 'blocked';
  }

  isAdmin() {
    return this.role === 'admin';
  }
}

module.exports = { Guest };
