const LIMIT = 300;

export function describe(text) {
  const count = text.split(/\s+/).filter(Boolean).length;
  const words = `${count} ${count === 1 ? "word" : "words"}`;
  const left = LIMIT - count;
  return left < 0 ? `${words}, ${-left} over the limit` : `${words}, ${left} left`;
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
