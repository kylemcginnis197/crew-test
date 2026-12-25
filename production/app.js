const LIMIT = 300;

export function describe(text) {
  const count = text.split(/\s+/).filter(Boolean).length;
  const words = `${count} ${count === 1 ? "word" : "words"}`;
  return count > LIMIT ? `${words}, ${count - LIMIT} over the limit` : words;
}

export function mount(document) {
  const text = document.querySelector("#text");
  const result = document.querySelector("#result");
  const update = () => {
    result.textContent = describe(text.value);
  };
  text.addEventListener("input", update);
  update();
}
