/** proofData.js — 南関 / 中央の検証結果と見本（scripts/onedayBacktest.mjs が作る・手で書かない）。 */
import nankanRecord from '../../data/oneday/record.json';
import nankanPreview from '../../data/oneday/preview.json';
import nankanSample from '../../data/oneday/sample.json';
import jraRecord from '../../data/oneday/jra/record.json';
import jraPreview from '../../data/oneday/jra/preview.json';
import jraSample from '../../data/oneday/jra/sample.json';

const DATA = {
  nankan: { record: nankanRecord, preview: nankanPreview, sample: nankanSample },
  jra: { record: jraRecord, preview: jraPreview, sample: jraSample },
};
export const proofOf = (market) => DATA[market];
