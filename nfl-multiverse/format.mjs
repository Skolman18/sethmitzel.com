// Format presentation values only. Years, draft IDs, seed text and form
// values never pass through these formatters.
const counts = new Intl.NumberFormat("en-US", { maximumFractionDigits: 3 });
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
export const count = (n) =>
  typeof n === "number" && Number.isFinite(n) ? counts.format(n) : n;
export const dollarsText = (n) =>
  Number.isFinite(n) ? currency.format(n) : "—";
