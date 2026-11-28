function presentUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function presentTransaction(tx) {
  const doc = {
    id: tx._id,
    type: tx.type,
    category: tx.category,
    amount: tx.amount,
    date: tx.date,
    note: tx.note || '',
    createdAt: tx.createdAt,
  };
  if (tx.user && tx.user.name) {
    doc.user = { id: tx.user._id, name: tx.user.name, email: tx.user.email };
  }
  return doc;
}

module.exports = { presentUser, presentTransaction };
