# count

> A tiny utility to shorten big numbers and parse them back: `12,669,477,740` → `12b`.

---

***NOTICE:** This follows the API style of [@tkh44/bytes](https://github.com/tkh44/bytes) and [@lukeed/ms](https://github.com/lukeed/ms), but for plain counts (k, m, b, t) instead of bytes or time.*

---

## Install

```
$ npm install --save @tkh44/count
```

## Usage

```js
import { shorten, createShorten, parse, count } from '@tkh44/count';

// number => string
shorten(12_669_477_740);                                    //=> '12b'
shorten(12_669_477_740, { decimals: 2 });                   //=> '12.66b'
shorten(12_669_477_740, { maxUnit: 'M' });                  //=> '12,669m'
shorten(12_669_477_740, { rounding: 'nearest' });           //=> '13b'
shorten(74_853);                                            //=> '74k'
shorten(999);                                               //=> '999'
shorten(1_000, { minDecimals: 1 });                         //=> '1.0k'
shorten(1.5e9, { maxUnit: 'M', useGrouping: false });       //=> '1500m'
shorten(12_669_477_740, { symbolCase: 'upper' });           //=> '12B'

// string => number
parse('12b');        //=> 12000000000
parse('1.5K');       //=> 1500
parse('12,669m');    //=> 12669000000
parse('3 million');  //=> 3000000

// tagged template literal
count`12b`;          //=> 12000000000
count`${1.5}M`;      //=> 1500000
```

### One formatter for your whole app

Define your formatting rules once, then import them everywhere:

```js
// utils/count.js
import { createShorten } from '@tkh44/count';

export const shorten = createShorten({ decimals: 2 });
export const shortenAxis = createShorten();
export const shortenTable = createShorten({ decimals: 1, maxUnit: 'M' });
```

```js
import { shorten } from './utils/count';

`${shorten(credits)} cr · ${shorten(tokens)} tok · ${shorten(requests)} req`;
//=> '31.45k cr · 1.19b tok · 6.76k req'
```

## Rules

- **Units** are `k` (10³), `m` (10⁶), `b` (10⁹), and `t` (10¹²): short-scale counts, not bytes. Suffixes are lowercase by default to match the common JS formatting convention (`d3-format`, `numeral`, and `numbro` all emit `1.2k`). Pass `symbolCase: 'upper'` to get `Intl.NumberFormat`-style `1.2K`/`1.2M`/`1.2B`.
- **The largest unit wins** unless `maxUnit` caps it. Values below 1,000 get no suffix. Values beyond the cap are grouped by default: `1.5e15` → `'1,500t'` (pass `useGrouping: false` for `'1500t'`).
- **No decimals by default.** `decimals` sets the maximum; trailing zeros are dropped (`12.4b`, not `12.40b`) unless `minDecimals` is set.
- **Truncation by default.** Extra digits are dropped toward zero, so the output never overstates the value (`shorten(999_950)` → `'999k'`). Use `rounding` to change this.
- **Unit promotion requires rounding up (`rounding: 'nearest'` or `'ceil'`).** Default `'trunc'` never overstates (`999_950` → `'999k'`). When rounding carries to `1000`, the unit promotes instead of choosing the unit before rounding: `shorten(999_950, { rounding: 'nearest' })` → `'1m'` (and `{ decimals: 1, minDecimals: 1, rounding: 'nearest' }` → `'1.0m'`), not `'1000k'`. A `maxUnit` cap still wins: `'1,000m'`.
- Integer inputs are scaled with exact decimal math: `shorten(1150, { decimals: 2 })` → `'1.15k'`.

## API

### shorten(value, options?)
Returns: `String`

Shortens `value` using the default options. `NaN` and `±Infinity` are returned as `'NaN'` / `'Infinity'`.

#### options.decimals
Type: `Number`<br>
Default: `0`

Maximum digits after the decimal point, from `0` to `20`.
#### options.minDecimals
Type: `Number`<br>
Default: `0`

Minimum digits after the decimal point, from `0` to `20`. If `minDecimals` exceeds `decimals`, `minDecimals` wins (`effectiveDecimals = Math.max(decimals, minDecimals)`), so `shorten(1000, { minDecimals: 1 })` → `'1.0k'` without needing to also pass `decimals`.

#### options.rounding
Type: `'trunc' | 'floor' | 'ceil' | 'nearest'`<br>
Default: `'trunc'`

How to handle digits past `decimals`:

| Mode | `12.669b` | `-12.669b` |
|---|---:|---:|
| `trunc`: toward zero | `12b` | `-12b` |
| `floor`: toward −∞ | `12b` | `-13b` |
| `ceil`: toward +∞ | `13b` | `-12b` |
| `nearest`: ties away from zero | `13b` | `-13b` |

#### options.maxUnit
Type: `'k' | 'm' | 'b' | 't' | 'K' | 'M' | 'B' | 'T'`<br>
Default: `'T'`

Largest suffix allowed (case-insensitive). Smaller values still use smaller units: `shorten(74853, { maxUnit: 'M' })` → `'74k'`.

#### options.locale
Type: `String`<br>
Default: `'en-US'`

Locale for digit grouping and the decimal separator. Suffixes stay `k`/`m`/`b`/`t` (or `K`/`M`/`B`/`T` with `symbolCase: 'upper'`).

#### options.symbolCase
Type: `'lower' | 'upper'`<br>
Default: `'lower'`

Case of the output suffix. Suffixes are lowercase by default to match the common JS formatting convention (`d3-format`, `numeral`, and `numbro` all emit `1.2k`). Pass `symbolCase: 'upper'` to get `Intl.NumberFormat`-style `1.2K`/`1.2M`/`1.2B`.

#### options.useGrouping
Type: `Boolean`<br>
Default: `true`

Whether to include locale grouping separators (e.g. `'1,500m'` vs `'1500m'`).

Invalid options throw a `RangeError`.

### createShorten(defaults?)
Returns: `(value, overrides?) => String`

Returns a `shorten` function with your defaults baked in. Per-call `overrides` win over `defaults`. Defaults are copied, so mutating the object later has no effect.

### parse(input)
Returns: `Number` | `undefined`

Parses a count string, or returns `undefined` if it can't be parsed. Case-insensitive; commas are ignored. Accepts `k`/`thousand`, `m`/`million`, `b`/`bn`/`billion`, and `t`/`tn`/`trillion`.

### count\`input\`
Returns: `Number` | `undefined`

Tagged template literal for `parse()`:

```js
count`10k`       // => 10000
count`${2.5}B`   // => 2500000000
```

## Migrating from v1 to v2

- **Default suffix case changed from uppercase (`K`/`M`/`B`/`T`) to lowercase (`k`/`m`/`b`/`t`).** Suffixes are lowercase by default to match the common JS formatting convention (`d3-format`, `numeral`, and `numbro` all emit `1.2k`). Pass `symbolCase: 'upper'` (or `createShorten({ symbolCase: 'upper' })`) to get `Intl.NumberFormat`-style `1.2K`/`1.2M`/`1.2B` and preserve v1 output identically.
- `parse()` and `count` remain case-insensitive.
- New options: `minDecimals`, `symbolCase`, and `useGrouping`; `maxUnit` now accepts both lowercase and uppercase unit letters.

## License

MIT © [Kye Hohenberger](https://github.com/tkh44)
