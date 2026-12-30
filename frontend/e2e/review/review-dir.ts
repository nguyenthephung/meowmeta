const dir = process.env['REVIEW_DIR'];
if (dir === undefined) {
  throw new Error('set REVIEW_DIR to the folder the review captures are written to');
}
export const REVIEW_DIR = dir;
