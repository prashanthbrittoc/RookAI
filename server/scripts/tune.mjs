/*
Top mistakes viewer script (dev tool).
Reads the saved analysis files for a chosen depth from the out folder
(made by the batch analysis script) and prints each game's top mistakes
for the user's colour as a table: move, label, evaluation loss and the engine's best move.
*/

import fs from 'fs'
import { pickTopMistakes } from '../src/chess/classify.mjs'

const depth = process.argv[2] || 10
const files = fs.readdirSync('out').filter( f => f.endsWith(`.d${depth}.json`))

for (const f of files )
{
    const { color, moves } = JSON.parse(fs.readFileSync(`out/${f}`, 'utf-8'))
    console.log('\n' + f)
    console.table(
        pickTopMistakes( moves, { color }).map( m => ({
            move: `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.played}`,
            label: m.label,
            loss: m.loss,
            best: m.bestUci
        }))
    )
}