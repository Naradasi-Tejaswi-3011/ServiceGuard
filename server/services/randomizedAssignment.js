const { randomInt } = require('crypto');

const assignRandomizedControlGroup = (recordCount, controlPercentage) => {
  if (!Number.isInteger(recordCount) || recordCount < 0) {
	throw new TypeError('recordCount must be a non-negative integer.');
  }
  if (!Number.isFinite(controlPercentage) || controlPercentage < 0 || controlPercentage > 50) {
	throw new RangeError('controlPercentage must be between 0 and 50.');
  }

  const indexes = Array.from({ length: recordCount }, (_, index) => index);
  for (let index = indexes.length - 1; index > 0; index -= 1) {
	const swapIndex = randomInt(index + 1);
	[indexes[index], indexes[swapIndex]] = [indexes[swapIndex], indexes[index]];
  }

  const controlCount = Math.round((recordCount * controlPercentage) / 100);
  return new Set(indexes.slice(0, controlCount));
};

module.exports = { assignRandomizedControlGroup };
