import { readFileSync } from 'node:fs'
import { parseDataset } from '../../app/src/domain/validation/validate.ts'
export const raw = readFileSync('app/src/data/generated/pilot.json', 'utf8')
export const fixture = () => parseDataset(raw)
