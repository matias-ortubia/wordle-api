const pool = require('../db');

const GAMES_LIMIT = 5;

const LetterStatus = Object.freeze({
  CORRECT: 'correct',
  ALMOST: 'almost',
  NOT_IN_WORD: 'notInWord',
});

async function pickRandomWord(excludeIds = []) {
  const result = await pool.query(`
    SELECT id, word FROM words
    WHERE language_code = 'es' AND length = 5 AND is_solution = true
      AND id != ALL($1::bigint[])
    ORDER BY random() LIMIT 1
  `, [excludeIds]);
  return result.rows[0];
}

/*
 * Returns a list of LetterStatus flags, aligned position by position
 * with inputWord.
 */
function compareGuess(inputWord, answer) {
  const length = answer.length;
  const flags = Array(length).fill(null);
  const result = Array(length).fill(null);

  for (let i = 0; i < length; i++) {
    if (inputWord[i] === answer[i]) {
      result[i] = LetterStatus.CORRECT;
    }
  }

  let inputCounter = 0;
  while (inputCounter < length) {
    if (result[inputCounter] === LetterStatus.CORRECT) {
      inputCounter += 1;
      continue;
    }

    let answerCounter = 0;
    while (answerCounter < length) {
      if (flags[answerCounter] === LetterStatus.ALMOST ||
          result[inputCounter] === LetterStatus.ALMOST ||
          result[answerCounter] === LetterStatus.CORRECT) {
        answerCounter += 1;
        continue;
      }
      if (answer[answerCounter] === inputWord[inputCounter]) {
        flags[answerCounter] = LetterStatus.ALMOST;
        result[inputCounter] = LetterStatus.ALMOST;
        break;
      }
      answerCounter += 1;
    }
    if (result[inputCounter] !== LetterStatus.ALMOST) {
      result[inputCounter] = LetterStatus.NOT_IN_WORD;
    }
    inputCounter += 1;
  }
  return result;
}

function normalizeEs(str) {
  return str
    .toLowerCase()
    .replace(/[áàäâ]/g, 'a')
    .replace(/[éèëê]/g, 'e')
    .replace(/[íìïî]/g, 'i')
    .replace(/[óòöô]/g, 'o')
    .replace(/[úùüû]/g, 'u');
}

module.exports = { GAMES_LIMIT, LetterStatus, pickRandomWord, compareGuess, normalizeEs };
