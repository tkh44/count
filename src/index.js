var SUFFIXES_LOWER = ['', 'k', 'm', 'b', 't'],
	SUFFIXES_UPPER = ['', 'K', 'M', 'B', 'T'],
	CASES = { lower: SUFFIXES_LOWER, upper: SUFFIXES_UPPER },
	MODES = { trunc: 1, floor: 1, ceil: 1, nearest: 1 },
	RGX = /^(-?(?:\d+)?\.?\d+) *(?:(k|thousand)|(m|million)|(b|bn|billion)|(t|tn|trillion))?$/,
	CACHE = {};

export function parse(val) {
	var arr = String(val).replace(/,/g, '').trim().toLowerCase().match(RGX);
	if (arr == null) return;
	// Shift via the exponent so decimal inputs like "1.15k" stay exact.
	var exp = arr[2] ? 3 : arr[3] ? 6 : arr[4] ? 9 : arr[5] ? 12 : 0;
	return Number(arr[1] + 'e' + exp);
}

export function count(strings) {
	var str = '', i = 0, args = arguments;
	for (; i < strings.length; i++) {
		str += strings[i];
		if (i < args.length - 1) str += args[i + 1];
	}
	return parse(str);
}

function resolve(base, opts) {
	var out = {
		decimals: base.decimals,
		minDecimals: base.minDecimals,
		rounding: base.rounding,
		maxUnit: base.maxUnit,
		locale: base.locale,
		symbolCase: base.symbolCase,
		useGrouping: base.useGrouping
	};
	if (opts) {
		if (opts.decimals !== undefined) out.decimals = opts.decimals;
		if (opts.minDecimals !== undefined) out.minDecimals = opts.minDecimals;
		if (opts.rounding !== undefined) out.rounding = opts.rounding;
		if (opts.maxUnit !== undefined) out.maxUnit = opts.maxUnit;
		if (opts.locale !== undefined) out.locale = opts.locale;
		if (opts.symbolCase !== undefined) out.symbolCase = opts.symbolCase;
		if (opts.useGrouping !== undefined) out.useGrouping = opts.useGrouping;
	}
	var d = out.decimals, m = out.minDecimals;
	if (d !== (d | 0) || d < 0 || d > 20) {
		throw new RangeError('decimals must be an integer from 0 to 20, got ' + d);
	}
	if (m !== (m | 0) || m < 0 || m > 20) {
		throw new RangeError('minDecimals must be an integer from 0 to 20, got ' + m);
	}
	if (m > d) {
		throw new RangeError('minDecimals (' + m + ') cannot exceed decimals (' + d + ')');
	}
	if (!MODES[out.rounding]) {
		throw new RangeError('rounding must be "trunc", "floor", "ceil", or "nearest", got ' + out.rounding);
	}
	out.max = typeof out.maxUnit === 'string' ? SUFFIXES_UPPER.indexOf(out.maxUnit.toUpperCase()) : -1;
	if (out.max < 1) {
		throw new RangeError('maxUnit must be "k", "m", "b", or "t" (case-insensitive), got ' + out.maxUnit);
	}
	if (!CASES[out.symbolCase]) {
		throw new RangeError('symbolCase must be "lower" or "upper", got ' + out.symbolCase);
	}
	if (typeof out.useGrouping !== 'boolean') {
		throw new RangeError('useGrouping must be a boolean, got ' + out.useGrouping);
	}
	return out;
}

function formatter(locale, minD, maxD, useGrouping) {
	var key = locale + '|' + minD + '|' + maxD + '|' + (useGrouping ? 1 : 0);
	return CACHE[key] || (CACHE[key] = new Intl.NumberFormat(locale, {
		minimumFractionDigits: minD,
		maximumFractionDigits: maxD,
		useGrouping: useGrouping
	}));
}

// Returns `value / 1000^idx` scaled by 10^d and rounded to an integer.
// Dividing (or multiplying) by a single power of ten keeps integer inputs exact.
function scale(value, idx, d, mode) {
	var shift = 3 * idx - d,
		x = shift > 0 ? value / Math.pow(10, shift) : value * Math.pow(10, -shift);
	if (mode === 'floor') x = Math.floor(x);
	else if (mode === 'ceil') x = Math.ceil(x);
	else if (mode === 'nearest') x = x < 0 ? -Math.floor(-x + 0.5) : Math.floor(x + 0.5);
	else x = Math.trunc(x);
	return x === 0 ? 0 : x; // drop -0
}

function run(value, o) {
	if (!isFinite(value)) return String(value);
	var d = o.decimals, abs = Math.abs(value), idx = 0, q;
	while (idx < o.max && abs >= Math.pow(1000, idx + 1)) idx++;
	q = scale(value, idx, d, o.rounding);
	// Rounding up can reach the next unit: 999,999 -> "1m", not "1,000k".
	while (idx < o.max && Math.abs(q) >= 1000 * Math.pow(10, d)) {
		q = scale(value, ++idx, d, o.rounding);
	}
	return formatter(o.locale, o.minDecimals, d, o.useGrouping).format(q / Math.pow(10, d)) + CASES[o.symbolCase][idx];
}

export function createShorten(defaults) {
	var base = resolve({
		decimals: 0,
		minDecimals: 0,
		rounding: 'trunc',
		maxUnit: 'T',
		locale: 'en-US',
		symbolCase: 'lower',
		useGrouping: true
	}, defaults);
	return function shorten(value, overrides) {
		return run(value, overrides ? resolve(base, overrides) : base);
	};
}

export var shorten = createShorten();
