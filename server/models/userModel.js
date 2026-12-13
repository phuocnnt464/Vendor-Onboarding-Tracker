// Model user: nơi duy nhất viết SQL cho bảng users.

const toUser = (row) => (row ? { id: row.id, username: row.username, name: row.name } : null);

export function createUserModel(db) {
  const byUsername = db.prepare('SELECT * FROM users WHERE username = ?');
  const byId = db.prepare('SELECT * FROM users WHERE id = ?');

  return {
    /** Trả cả password để controller so khớp; không bao giờ đưa ra ngoài API. */
    findByUsernameWithPassword(username) {
      const row = byUsername.get(username);
      return row ? { ...toUser(row), password: row.password } : null;
    },
    findById(id) {
      return toUser(byId.get(id));
    },
  };
}
