const pool = require('../db');

const GAMES_LIMIT = 5;

async function pickRandomWord(excludeIds = []) {
  const result = await pool.query(`
    SELECT id, word FROM words
    WHERE language_code = 'es' AND length = 5 AND is_solution = true
      AND id != ALL($1::bigint[])
    ORDER BY random() LIMIT 1
  `, [excludeIds]);
  return result.rows[0];
}

function compareGuess(guess, target) {
  const result = Array(5).fill('absent');
  const targetLetters = target.split('');
  const guessLetters = guess.split('');

  guessLetters.forEach((letter, i) => {
    if (letter === targetLetters[i]) {
      result[i] = 'correct';
      targetLetters[i] = null;
    }
  });

  guessLetters.forEach((letter, i) => {
    if (result[i] === 'correct') return;
    const idx = targetLetters.indexOf(letter);
    if (idx !== -1) {
      result[i] = 'present';
      targetLetters[idx] = null;
    }
  });

  return result;
}

module.exports = { GAMES_LIMIT, pickRandomWord, compareGuess };
