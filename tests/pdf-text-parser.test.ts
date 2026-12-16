import assert from "node:assert/strict";
import { parseInvoiceText } from "@/modules/facturas/actions/pdf-text-parser";

const text = [
  "Cliente: YACELLTECH TIENDA VERON",
  "1 VIDEO JUEGOS NINTENDO SWICHT 2 HAW5058840 1,000.00",
  "1 VIDEO JUEGOS NINTENDO SWICHT 2 HAW5058841 1,000.00",
].join("\n");

const { items } = parseInvoiceText(text);
assert.equal(items.length, 1);
assert.equal(items[0].description, "VIDEO JUEGOS NINTENDO SWICHT 2");
assert.equal(items[0].quantity, 2);
assert.deepEqual(items[0].imeis.split("\n").sort(), ["HAW5058840", "HAW5058841"]);

console.log("pdf-text-parser: ok");
