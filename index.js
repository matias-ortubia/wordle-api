require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db');
const gameRouter = require('./routes/game');

const app = express();
const allowedOrigin = process.env.FRONTEND_URL || 'http://localhost:5173';
app.use(cors({ origin: allowedOrigin }));
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT count(*) FROM words');
    res.json({ status: 'ok', total_palabras: result.rows[0].count });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.use('/api', gameRouter);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`API corriendo en http://localhost:${PORT}`));
