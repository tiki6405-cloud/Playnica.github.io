exports.getGames = async (req, res) => {
  const result = await db.query('SELECT * FROM games ORDER BY created_at DESC');
  res.json(result.rows);
};