document.documentElement.classList.add("motion-ready");

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const items = document.querySelectorAll("[data-reveal]");

items.forEach((item, index) => item.style.setProperty("--reveal-order", String(index)));

if (reduced || !("IntersectionObserver" in window)) {
  items.forEach((item) => item.classList.add("is-visible"));
} else {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.08, rootMargin: "0px 0px -8% 0px" });
  items.forEach((item) => observer.observe(item));
}
