const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const tenths = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** Always rounds down, so the page never says the player can afford something they can't. */
export const formatNumber = (value: number): string => whole.format(Math.floor(value));

/** Small rates keep a decimal, since 1.6 and 2.5 a beat are different spells. */
export const formatRate = (value: number): string =>
  value < 100 ? tenths.format(value) : formatNumber(value);
