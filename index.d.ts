export type Unit = 'k' | 'm' | 'b' | 't' | 'K' | 'M' | 'B' | 'T';
export type Rounding = 'trunc' | 'floor' | 'ceil' | 'nearest';
export type SymbolCase = 'lower' | 'upper';

export interface ShortenOptions {
	/** Maximum digits after the decimal point (0–20). Default `0`. */
	decimals?: number;
	/** Minimum digits after the decimal point (0–20). If greater than `decimals`, `minDecimals` wins (`effectiveDecimals = Math.max(decimals, minDecimals)`). Default `0` (trailing zeros dropped). */
	minDecimals?: number;
	/** How to handle digits past `decimals`. Default `'trunc'` (toward zero). */
	rounding?: Rounding;
	/** Largest suffix allowed (case-insensitive: `'k' | 'm' | 'b' | 't'` or `'K' | 'M' | 'B' | 'T'`). Default `'T'`. */
	maxUnit?: Unit;
	/** Locale for digit grouping and the decimal separator. Default `'en-US'`. */
	locale?: string;
	/** Case of the output suffix (`'lower'` emits `k`/`m`/`b`/`t`; `'upper'` emits `K`/`M`/`B`/`T`). Default `'lower'`. */
	symbolCase?: SymbolCase;
	/** Whether to use grouping separators (e.g. `'1,500m'` vs `'1500m'`). Default `true`. */
	useGrouping?: boolean;
}

export type Shorten = (value: number, overrides?: ShortenOptions) => string;

export function createShorten(defaults?: ShortenOptions): Shorten;
export const shorten: Shorten;
export function parse(input: string): number | undefined;
export function count(strings: TemplateStringsArray, ...values: unknown[]): number | undefined;
