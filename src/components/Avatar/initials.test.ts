import { getInitials } from "./initials";

describe("getInitials", () => {
  it.each([
    ["Ada Lovelace", "AL"],
    ["ada lovelace", "AL"],
    ["Madonna", "M"],
    ["  Grace   Brewster  Hopper ", "GH"],
    ["Maria da Silva", "MS"],
    ["Ana de Souza e Silva", "AS"],
    ["Ludwig van Beethoven", "LB"],
    ["Da Silva", "DS"],
    ["de Souza", "S"],
    ["Maria da", "M"],
    ["de", "D"],
    ["Élodie Östergård", "ÉÖ"],
    ["élodie", "É"],
    ["Anne-Marie Smith", "AS"],
    ["山田 太郎", "山太"],
    ["🚀 Rocket Labs", "RL"],
    ["Acme (Pty) Ltd", "AL"],
  ])("%s gives %s", (name, expected) => {
    expect(getInitials(name)).toBe(expected);
  });

  it("keeps a combining accent with its letter", () => {
    expect(getInitials("Élodie Smith")).toBe("ÉS".normalize("NFC"));
  });

  it("returns nothing for an empty name or one with no letters", () => {
    expect(getInitials("")).toBe("");
    expect(getInitials("   ")).toBe("");
    expect(getInitials("🙂")).toBe("");
    expect(getInitials("--- ...")).toBe("");
  });

  it("gives one letter when max is 1", () => {
    expect(getInitials("Ada Lovelace", 1)).toBe("A");
  });
});
