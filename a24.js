// Phones: the header (about 240px tall) hides while scrolling down so it doesn't cover the products,
// and comes back as soon as the customer scrolls up a little, or reaches the top.
(function () {
  const top = document.getElementById("top");
  if (!top) return;
  const phone = window.matchMedia("(max-width: 900px)");
  let last = window.scrollY, up = 0, ticking = false;
  function update() {
    ticking = false;
    const y = window.scrollY, h = top.offsetHeight;
    const busy = top.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (!phone.matches || y < h || busy) { top.classList.remove("hdrhide"); up = 0; }
    else if (y > last + 4) { top.classList.add("hdrhide"); up = 0; }
    else if (y < last) { up += last - y; if (up > 24) top.classList.remove("hdrhide"); }
    last = y;
  }
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  phone.addEventListener && phone.addEventListener("change", update);
})();
