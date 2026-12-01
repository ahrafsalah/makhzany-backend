
import { randomInt } from "node:crypto";

export const generateSKU = () => {
  return `ITM-${Date.now()}-${randomInt(1000, 9999)}`;
};

export const generateBarcode = () => {
  const digits = Array.from(
    { length: 12 },
    () => randomInt(0, 10)
  ).join("");

  const sum = digits
    .split("")
    .reduce((total, digit, index) => {
      return total + Number(digit) * (index % 2 === 0 ? 1 : 3);
    }, 0);

  const checkDigit = (10 - (sum % 10)) % 10;

  return digits + checkDigit;
};
