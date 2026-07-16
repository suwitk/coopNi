const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!reducedMotion) {
  const visual = document.querySelector(".hero-visual");
  const laptop = visual?.querySelector(".laptop");

  visual?.addEventListener("pointermove", ({ clientX, clientY }) => {
    const bounds = visual.getBoundingClientRect();
    laptop?.style.setProperty("--tilt-x", `${((clientX - bounds.left) / bounds.width - 0.5) * 12}deg`);
    laptop?.style.setProperty("--tilt-y", `${((clientY - bounds.top) / bounds.height - 0.5) * -8}deg`);
  });

  visual?.addEventListener("pointerleave", () => laptop?.removeAttribute("style"));

  const revealItems = document.querySelectorAll(
    ".section-heading, .feature-card, .platform-main, .platform-benefits, .why-card, .why-cta, .price-card, .contact-content"
  );
  revealItems.forEach((item) => item.classList.add("is-reveal"));

  const observer = new IntersectionObserver(
    (entries) => entries.forEach((entry) => entry.isIntersecting && entry.target.classList.add("in-view")),
    { threshold: 0.12 }
  );
  revealItems.forEach((item) => observer.observe(item));
}

navToggle?.addEventListener("click", () => {
  const expanded = navToggle.getAttribute("aria-expanded") === "true";
  navToggle.setAttribute("aria-expanded", String(!expanded));
  navLinks?.classList.toggle("open");
});

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    const targetId = link.getAttribute("href");

    if (!targetId || targetId === "#") {
      return;
    }

    const target = targetId === "#top" ? document.body : document.querySelector(targetId);

    if (!target) {
      return;
    }

    event.preventDefault();
    navToggle?.setAttribute("aria-expanded", "false");
    navLinks?.classList.remove("open");

    const targetTop =
      target === document.body
        ? 0
        : target.getBoundingClientRect().top + window.scrollY;

    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: "smooth",
    });
  });
});

document.querySelector(".contact-form")?.addEventListener("submit", (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button");
  const originalText = button.textContent;
  button.textContent = "ส่งข้อความแล้ว";
  button.disabled = true;

  window.setTimeout(() => {
    button.textContent = originalText;
    button.disabled = false;
    event.currentTarget.reset();
  }, 1800);
});
