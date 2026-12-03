const { test } = require('uvu');
const assert = require('uvu/assert');
const { shorten, createShorten, parse, count } = require('../dist/index.js');

function is(input, opts, expect) {
	assert.is(shorten(input, opts), expect, `shorten(${input}, ${JSON.stringify(opts)}) ~> "${expect}"`);
}

const TOKENS = 12669477740;

test('esm build exposes the same API', async () => {
	const esm = await import('../dist/index.mjs');
	assert.is(esm.shorten(TOKENS), '12b');
	assert.is(esm.shorten(TOKENS, { symbolCase: 'upper' }), '12B');
	assert.is(esm.count`12B`, 12e9);
});

test('shorten() :: picks the largest unit and truncates by default (lowercase)', () => {
	is(0, undefined, '0');
	is(999, undefined, '999');
	is(999.999, undefined, '999');
	is(1000, undefined, '1k');
	is(74853, undefined, '74k');
	is(60108.993, undefined, '60k');
	is(TOKENS, undefined, '12b');
	is(1e12, undefined, '1t');
	is(1.5e15, undefined, '1,500t');
});

test('shorten() :: symbolCase: "upper" reproduces v1.0.0 output', () => {
	is(0, { symbolCase: 'upper' }, '0');
	is(999, { symbolCase: 'upper' }, '999');
	is(1000, { symbolCase: 'upper' }, '1K');
	is(74853, { symbolCase: 'upper' }, '74K');
	is(TOKENS, { symbolCase: 'upper' }, '12B');
	is(TOKENS, { decimals: 2, symbolCase: 'upper' }, '12.66B');
	is(TOKENS, { maxUnit: 'M', symbolCase: 'upper' }, '12,669M');
	is(1e12, { symbolCase: 'upper' }, '1T');
	is(1.5e15, { symbolCase: 'upper' }, '1,500T');
});

test('shorten() :: decimals is a maximum, trailing zeros dropped by default', () => {
	is(TOKENS, { decimals: 2 }, '12.66b');
	is(12.4e9, { decimals: 2 }, '12.4b');
	is(12e9, { decimals: 2 }, '12b');
	is(1150, { decimals: 2 }, '1.15k'); // naive float math gives 1.14k
	is(999.999, { decimals: 2 }, '999.99');
});

test('shorten() :: minDecimals preserves trailing zeros and raises effective decimals', () => {
	is(1000, { minDecimals: 1 }, '1.0k');
	is(1000, { decimals: 1, minDecimals: 1 }, '1.0k');
	is(1000, { minDecimals: 1, decimals: 0 }, '1.0k');
	is(1200, { minDecimals: 2, decimals: 3 }, '1.20k');
	is(1234, { minDecimals: 2, decimals: 3 }, '1.234k');
	is(999950, { decimals: 1, minDecimals: 1, rounding: 'nearest' }, '1.0m');
	is(12e9, { decimals: 2, minDecimals: 2 }, '12.00b');
	is(12.4e9, { decimals: 2, minDecimals: 2 }, '12.40b');
	is(12.4e9, { decimals: 2, minDecimals: 1 }, '12.4b');
	is(12e9, { decimals: 2, minDecimals: 1 }, '12.0b');
	is(0, { decimals: 2, minDecimals: 2 }, '0.00');
});

test('shorten() :: rounding modes', () => {
	is(TOKENS, { rounding: 'trunc' }, '12b');
	is(TOKENS, { rounding: 'floor' }, '12b');
	is(TOKENS, { rounding: 'ceil' }, '13b');
	is(TOKENS, { rounding: 'nearest' }, '13b');
	is(-TOKENS, { rounding: 'trunc' }, '-12b');
	is(-TOKENS, { rounding: 'floor' }, '-13b');
	is(-TOKENS, { rounding: 'ceil' }, '-12b');
	is(-TOKENS, { rounding: 'nearest' }, '-13b');
	is(TOKENS, { decimals: 2, rounding: 'nearest' }, '12.67b');
	is(1500, { rounding: 'nearest' }, '2k');
	is(-1500, { rounding: 'nearest' }, '-2k');
	is(1499, { rounding: 'nearest' }, '1k');
	is(-0.4, undefined, '0');
});

test('shorten() :: rounding up promotes to the next unit (trunc never overstates)', () => {
	is(999950, undefined, '999k');
	is(999950, { rounding: 'nearest' }, '1m');
	is(999950, { decimals: 1, rounding: 'nearest' }, '1m');
	is(999999, { rounding: 'nearest' }, '1m');
	is(999999, { rounding: 'ceil' }, '1m');
	is(999999, undefined, '999k');
	is(999.6, { rounding: 'nearest' }, '1k');
	is(999999999, { rounding: 'nearest', maxUnit: 'M' }, '1,000m');
});

test('shorten() :: maxUnit caps the suffix (case-insensitive)', () => {
	is(TOKENS, { maxUnit: 'M' }, '12,669m');
	is(TOKENS, { maxUnit: 'm' }, '12,669m');
	is(TOKENS, { maxUnit: 'M', decimals: 2 }, '12,669.47m');
	is(TOKENS, { maxUnit: 'K' }, '12,669,477k');
	is(TOKENS, { maxUnit: 'k' }, '12,669,477k');
	is(74853, { maxUnit: 'M', decimals: 2 }, '74.85k');
});

test('shorten() :: useGrouping controls thousands separators', () => {
	is(1_500_000_000, { maxUnit: 'M' }, '1,500m');
	is(1.5e9, { maxUnit: 'M', useGrouping: false }, '1500m');
	is(1.5e15, { useGrouping: false }, '1500t');
	is(TOKENS, { maxUnit: 'm', useGrouping: false }, '12669m');
});

test('shorten() :: locale and non-finite values', () => {
	is(TOKENS, { maxUnit: 'M', decimals: 2, locale: 'de-DE' }, '12.669,47m');
	is(NaN, undefined, 'NaN');
	is(Infinity, undefined, 'Infinity');
});

test('shorten() :: rejects invalid options', () => {
	assert.throws(() => shorten(1, { decimals: 1.5 }), RangeError);
	assert.throws(() => shorten(1, { decimals: -1 }), RangeError);
	assert.throws(() => shorten(1, { minDecimals: 1.5 }), RangeError);
	assert.throws(() => shorten(1, { minDecimals: -1 }), RangeError);
	assert.throws(() => shorten(1, { rounding: 'up' }), RangeError);
	assert.throws(() => shorten(1, { maxUnit: 'G' }), RangeError);
	assert.throws(() => shorten(1, { maxUnit: 123 }), RangeError);
	assert.throws(() => createShorten({ maxUnit: '' }), RangeError);
	assert.throws(() => shorten(1, { symbolCase: 'mixed' }), RangeError);
	assert.throws(() => shorten(1, { useGrouping: 'false' }), RangeError);
});

test('createShorten() :: defaults apply and per-call overrides win', () => {
	const opts = { decimals: 2, minDecimals: 1, symbolCase: 'upper', useGrouping: false };
	const fmt = createShorten(opts);
	opts.decimals = 0; // later mutation must not leak in
	opts.symbolCase = 'lower';
	assert.is(fmt(TOKENS), '12.66B');
	assert.is(fmt(12e9), '12.0B');
	assert.is(fmt(TOKENS, { decimals: 0, minDecimals: 0 }), '12B');
	assert.is(fmt(TOKENS, { maxUnit: 'M' }), '12669.47M');
	assert.is(fmt(TOKENS, { maxUnit: 'M', useGrouping: true, symbolCase: 'lower' }), '12,669.47m');
	assert.is(fmt(TOKENS), '12.66B');
	assert.is(createShorten({ decimals: 0 })(1000, { minDecimals: 1 }), '1.0k');
	assert.is(createShorten({ minDecimals: 1 })(1000, { decimals: 0 }), '1.0k');
});

test('parse()', () => {
	assert.is(parse('0'), 0);
	assert.is(parse('100'), 100);
	assert.is(parse('1k'), 1000);
	assert.is(parse('1.15K'), 1150);
	assert.is(parse('.5m'), 500000);
	assert.is(parse('12B'), 12e9);
	assert.is(parse('12b'), 12e9);
	assert.is(parse('12 bn'), 12e9);
	assert.is(parse('2t'), 2e12);
	assert.is(parse('-1.5k'), -1500);
	assert.is(parse('12,669M'), 12669e6);
	assert.is(parse('3 million'), 3e6);
	assert.is(parse('1 billion'), 1e9);
	assert.is(parse('☃'), undefined);
	assert.is(parse('10-.5'), undefined);
	assert.is(parse('5x'), undefined);
});

test('parse() :: round-trips shorten() output in both cases', () => {
	assert.is(parse(shorten(TOKENS, { decimals: 2 })), 12.66e9);
	assert.is(parse(shorten(TOKENS, { maxUnit: 'M' })), 12669e6);
	assert.is(parse(shorten(TOKENS, { decimals: 2, symbolCase: 'upper' })), 12.66e9);
	assert.is(parse(shorten(TOKENS, { maxUnit: 'M', symbolCase: 'upper' })), 12669e6);
});

test('count`` :: tagged template', () => {
	assert.is(count`12B`, 12e9);
	assert.is(count`12b`, 12e9);
	assert.is(count`${1.5}M`, 1500000);
	assert.is(count`${10} thousand`, 10000);
	assert.is(count`☃`, undefined);
});

test.run();
