const PLACE = "tapecheck.visitor";

const create = () => [...crypto.getRandomValues(new Uint8Array(32))].map((byte) => byte.toString(16).padStart(2, "0")).join("");

const read = () => {
  try {
    const known = localStorage.getItem(PLACE);
    if (known) return known;
    const key = create();
    localStorage.setItem(PLACE, key);
    return key;
  } catch {
    return create(); // Storage is blocked: the visit still works, but is forgotten on reload.
  }
};

/** The only thing that ties recordings and checks to this browser. There are no accounts. */
export const visitorKey = read();
