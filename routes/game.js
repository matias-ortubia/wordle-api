const express = require('express');
const router = express.Router();
const pool = require('../db');
const { GAMES_LIMIT, pickRandomWord, compareGuess } = require('../lib/gameLogic');

router.post('/session', async (req, res) => {
  try {
    const sessionRes = await pool.query(`INSERT INTO sessions DEFAULT VALUES RETURNING id`);
    const sessionId = sessionRes.rows[0].id;

    const word = await pickRandomWord();
    const roundRes = await pool.query(
      `INSERT INTO game_rounds (session_id, word_id) VALUES ($1, $2) RETURNING id`,
      [sessionId, word.id]
    );

    res.json({
      session_id: sessionId,
      game_id: roundRes.rows[0].id,
      length: word.word.length,
      games_played: 0,
      games_limit: GAMES_LIMIT,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/guess', async (req, res) => {
  try {
    const { session_id, game_id, guess } = req.body;
    if (!guess || guess.length !== 5) {
      return res.status(400).json({ status: 'error', message: 'El intento debe tener 5 letras' });
    }

    const roundRes = await pool.query(`
      SELECT gr.attempts, gr.finished_at, w.word
      FROM game_rounds gr
      JOIN words w ON w.id = gr.word_id
      WHERE gr.id = $1 AND gr.session_id = $2
    `, [game_id, session_id]);

    if (roundRes.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Partida no encontrada' });
    }
    const round = roundRes.rows[0];
    if (round.finished_at) {
      return res.status(400).json({ status: 'error', message: 'Esta partida ya terminó' });
    }

    const result = compareGuess(guess.toLowerCase(), round.word);
    const isWin = result.every(r => r === 'correct');
    const newAttempts = [...round.attempts, { guess, result }];
    const isGameOver = isWin || newAttempts.length >= 6;

    await pool.query(`
      UPDATE game_rounds
      SET attempts = $1, is_won = $2, finished_at = $3
      WHERE id = $4
    `, [
      JSON.stringify(newAttempts),
      isGameOver ? isWin : null,
      isGameOver ? new Date() : null,
      game_id,
    ]);

    let nextGame = null;
    let locked = false;
    let answer = null;

    if (isGameOver) {
      answer = round.word;

      const sessionRes = await pool.query(`
        UPDATE sessions SET games_played = games_played + 1
        WHERE id = $1 RETURNING games_played, unlocked
      `, [session_id]);
      const { games_played, unlocked } = sessionRes.rows[0];

      if (games_played < GAMES_LIMIT || unlocked) {
        const usedRes = await pool.query(
          `SELECT word_id FROM game_rounds WHERE session_id = $1`, [session_id]
        );
        const nextWord = await pickRandomWord(usedRes.rows.map(r => r.word_id));
        const nextRoundRes = await pool.query(
          `INSERT INTO game_rounds (session_id, word_id) VALUES ($1, $2) RETURNING id`,
          [session_id, nextWord.id]
        );
        nextGame = { game_id: nextRoundRes.rows[0].id, length: nextWord.word.length };
      } else {
        locked = true;
      }
    }

    res.json({ result, is_win: isWin, is_game_over: isGameOver, answer, next_game: nextGame, locked });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});

/* TODO en front
router.post('/session/unlock', async (req, res) => {
  try {
    const { session_id } = req.body;
    await pool.query(`UPDATE sessions SET unlocked = true WHERE id = $1`, [session_id]);
    res.json({ status: 'ok' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'error', message: err.message });
  }
});
*/
module.exports = router;
