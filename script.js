const navToggle = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Scroll reveal in the spirit of "animate on scroll": headings slide up first,
// then cards and screenshots fade up one after another. Elements that drop back
// below the screen reset, so the motion plays again on the next scroll down.
const REVEAL_GROUPS = [
  [".section-heading > *, .line-copy > *, .standards-copy > *, .contact-info > *", "up", 90],
  [".proof-inner li, .pain-card, .ss-tab, .feature-card, .timeline li, .trust-grid article, .faq-item", "up", 80],
  [".faq-chat, .ss-window, .bq-screen, .office", "zoom", 0],
  [".screen-shot, .shot-phone, .contact-form", "zoom", 120],
];

const revealTargets = [];
REVEAL_GROUPS.forEach(([selector, kind, step]) => {
  const groups = new Map();
  document.querySelectorAll(selector).forEach((element) => {
    const parent = element.parentElement;
    const index = groups.get(parent) ?? 0;
    groups.set(parent, index + 1);
    element.dataset.reveal = kind; // CSS turns this into a plain fade under reduced motion
    element.style.setProperty("--reveal-delay", `${Math.min(index, 6) * step}ms`);
    revealTargets.push(element);
  });
});

const revealObserver = new IntersectionObserver(
  (entries) =>
    entries.forEach((entry) => {
      if (arrivingSection?.contains(entry.target)) return;
      if (entry.isIntersecting) {
        entry.target.classList.add("in-view");
      } else if (entry.boundingClientRect.top > 0) {
        entry.target.classList.remove("in-view");
      }
    }),
  { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
);
revealTargets.forEach((element) => revealObserver.observe(element));

if (!reducedMotion) {
  const visual = document.querySelector(".hero-visual");
  const laptop = visual?.querySelector(".laptop");

  visual?.addEventListener("pointermove", ({ clientX, clientY }) => {
    const bounds = visual.getBoundingClientRect();
    laptop?.style.setProperty("--tilt-x", `${((clientX - bounds.left) / bounds.width - 0.5) * 12}deg`);
    laptop?.style.setProperty("--tilt-y", `${((clientY - bounds.top) / bounds.height - 0.5) * -8}deg`);
  });

  visual?.addEventListener("pointerleave", () => {
    laptop?.style.removeProperty("--tilt-x");
    laptop?.style.removeProperty("--tilt-y");
  });

  // Gentle parallax: the phone floats faster than the laptop in the hero,
  // and the navy LINE section background drifts slower than the page.
  // Values are written straight onto each moving element (not as inherited CSS
  // variables) so a scroll frame only touches those few layers, not whole sections.
  const lineSection = document.querySelector("#line");
  const glow = document.createElement("div");
  glow.className = "navy-glow";
  glow.setAttribute("aria-hidden", "true");
  lineSection?.prepend(glow);
  const heroLayers = visual
    ? [
        [visual.querySelector(".laptop"), -0.06],
        [visual.querySelector(".phone"), -0.16],
        [visual.querySelector(".fold-phone"), -0.11],
      ].filter(([element]) => element)
    : [];
  const wideScreen = window.matchMedia("(min-width: 1101px)");
  let ticking = false;

  const updateParallax = () => {
    ticking = false;
    const y = window.scrollY;
    if (wideScreen.matches && y < window.innerHeight * 1.2) {
      heroLayers.forEach(([element, speed]) => {
        element.style.translate = `0 ${(y * speed).toFixed(1)}px`;
      });
    }
    if (lineSection) {
      const rect = lineSection.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) {
        glow.style.transform = `translate3d(0, ${(rect.top * 0.25).toFixed(1)}px, 0)`;
      }
    }
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateParallax);
      }
    },
    { passive: true }
  );
  updateParallax();
}

const closeMenu = () => {
  navToggle?.setAttribute("aria-expanded", "false");
  navToggle?.setAttribute("aria-label", "เปิดเมนู");
  navLinks?.classList.remove("open");
};

navToggle?.addEventListener("click", () => {
  const expanded = navToggle.getAttribute("aria-expanded") === "true";
  navToggle.setAttribute("aria-expanded", String(!expanded));
  navToggle.setAttribute("aria-label", expanded ? "เปิดเมนู" : "ปิดเมนู");
  navLinks?.classList.toggle("open");
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navLinks?.classList.contains("open")) {
    closeMenu();
    navToggle?.focus();
  }
});

// Scroll position that centres a section's content in the area below the fixed header.
// Uses offsetTop (ignores reveal transforms) so the landing spot is stable.
const pageTop = (element) => {
  let top = 0;
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  return top;
};

const sectionScrollTop = (section) => {
  const headerHeight = document.querySelector(".site-header")?.offsetHeight ?? 0;
  const content = section.querySelector(":scope > .block-inner, :scope > .section-content") ?? section;
  const available = window.innerHeight - headerHeight;
  const contentTop = pageTop(content);
  const contentHeight = content.offsetHeight;

  if (contentHeight + 32 >= available) {
    // Taller than the screen: show its start just under the header.
    return contentTop - headerHeight - 16;
  }
  return contentTop - headerHeight - (available - contentHeight) / 2;
};

// Entrance animation replayed on a section after jumping to it from the menu:
// text rises in first, then images and cards, staggered.
const ARRIVE_TEXT = ".section-kicker, h2, .section-heading p, .line-copy > p, .standards-copy > p, .check-list li, .team-card p, .contact-info p, .contact-info dl";
const ARRIVE_MEDIA = "img, .shot-phone, .line-demo figcaption, .mock-screen, .feature-card, .pain-card, .solution-card h3, .timeline li, .trust-grid article, .standards-grid article, .contact-form";

// The section being jumped to from the menu. While the page glides there, the scroll
// reveal leaves that section alone, so its entrance plays once, after the scroll stops.
let arrivingSection = null;
const ARRIVE_ALL = `${ARRIVE_TEXT}, ${ARRIVE_MEDIA}`;

const prepareArrival = (section) => {
  if (section === document.body) return;
  if (arrivingSection && arrivingSection !== section) playArrival(arrivingSection); // a second click mid-scroll
  arrivingSection = section;
  section.querySelectorAll("[data-reveal]").forEach((item) => {
    item.style.transition = "none"; // hide at once, without a fade-out
    item.classList.remove("in-view");
  });
  section.querySelectorAll(ARRIVE_ALL).forEach((element) => {
    if (!element.closest("[data-reveal]")) element.classList.add("arrive-wait");
  });
};

const playArrival = (section) => {
  if (section === document.body) return;
  arrivingSection = null;
  const reveals = [...section.querySelectorAll("[data-reveal]")];
  reveals.forEach((item) => item.style.removeProperty("transition"));
  void section.offsetWidth; // commit the hidden state before revealing
  reveals.forEach((item) => item.classList.add("in-view"));

  // Anything not covered by the scroll reveal gets a short keyframe entrance.
  const animate = (elements, kind, startDelay, step) => {
    elements
      .filter((element) => !element.closest("[data-reveal]"))
      .forEach((element, index) => {
        element.classList.remove("arrive-wait");
        element.style.setProperty("--arrive-delay", `${startDelay + Math.min(index, 8) * step}ms`);
        element.classList.add(kind);
        element.addEventListener("animationend", () => element.classList.remove(kind), { once: true });
      });
  };

  animate([...section.querySelectorAll(ARRIVE_TEXT)], "arrive-text", 0, 70);
  animate([...section.querySelectorAll(ARRIVE_MEDIA)], "arrive-media", 180, 60);
};

const whenScrollEnds = (callback) => {
  // scrollend is not available everywhere, so also watch for the position to settle.
  let done = false;
  let lastY = window.scrollY;
  let stillFrames = 0;
  let moved = false;
  const started = performance.now();

  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener("scrollend", finish);
    callback();
  };

  const watch = () => {
    if (done) return;
    const delta = Math.abs(window.scrollY - lastY);
    if (delta >= 1) moved = true;
    stillFrames = delta < 1 ? stillFrames + 1 : 0;
    lastY = window.scrollY;
    if ((moved && stillFrames >= 6) || performance.now() - started > 2000) {
      finish();
      return;
    }
    requestAnimationFrame(watch);
  };

  window.addEventListener("scrollend", finish, { once: true });
  window.setTimeout(finish, 2200); // never leave content hidden, even if frames are paused
  requestAnimationFrame(watch);
};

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
    closeMenu();

    const targetTop = target === document.body ? 0 : sectionScrollTop(target);

    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: reducedMotion ? "auto" : "smooth",
    });
    history.pushState(null, "", targetId);
    prepareArrival(target);
    if (Math.abs(window.scrollY - Math.max(0, targetTop)) < 4) {
      playArrival(target);
    } else {
      whenScrollEnds(() => playArrival(target));
    }
    if (target !== document.body) {
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    }
  });
});

const contactForm = document.querySelector(".contact-form");

const fieldMessage = (field) => {
  if (field.validity.valueMissing) {
    if (field.type === "checkbox") return "กรุณายินยอมก่อนส่งคำขอ";
    if (field.tagName === "SELECT") return "กรุณาเลือกจำนวนสมาชิก";
    return "กรุณากรอกช่องนี้";
  }
  if (field.validity.patternMismatch || field.validity.typeMismatch) return "รูปแบบไม่ถูกต้อง กรุณาตรวจอีกครั้ง";
  return "";
};

const showFieldError = (field) => {
  const label = field.closest("label");
  let error = label?.querySelector(".field-error");
  const message = fieldMessage(field);

  if (!message) {
    field.removeAttribute("aria-invalid");
    error?.remove();
    return true;
  }

  if (!error && label) {
    error = document.createElement("span");
    error.className = "field-error";
    error.id = `${field.name}-error`;
    label.append(error);
  }
  if (error) error.textContent = message;
  field.setAttribute("aria-invalid", "true");
  field.setAttribute("aria-describedby", `${field.name}-error`);
  return false;
};

contactForm?.querySelectorAll("input, select, textarea").forEach((field) => {
  field.addEventListener("blur", () => field.hasAttribute("aria-invalid") && showFieldError(field));
  field.addEventListener("change", () => field.hasAttribute("aria-invalid") && showFieldError(field));
});

contactForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = [...contactForm.querySelectorAll("[required]")];
  const invalid = fields.filter((field) => !showFieldError(field));

  if (invalid.length) {
    invalid[0].focus();
    return;
  }

  const button = contactForm.querySelector("button");
  const status = contactForm.querySelector(".form-status");
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "กำลังส่ง...";

  // TODO: ส่งข้อมูลจริงไปยัง LINE OA / อีเมล / Google Sheet (ตอนนี้ยังไม่ได้ส่งไปไหน)
  window.setTimeout(() => {
    status.textContent = "ได้รับคำขอนัดสาธิตแล้ว ทีมงานจะติดต่อกลับ";
    button.textContent = originalText;
    button.disabled = false;
    contactForm.reset();
  }, 600);
});

// Hero foldable phone: a short loop on the opened screen. Home screen, tap the NexCoop
// icon, face-scan sign-in, then the app. Runs only while the phone is on screen.
const foldPhone = document.querySelector(".fold-phone");
if (foldPhone) {
  const FP_STEPS = [
    ["home", 1800],
    ["tap", 650],
    ["login", 1700],
    ["ok", 1000],
    ["app", 5200],
  ];
  let fpIndex = 0;
  let fpTimer = 0;
  const fpNext = () => {
    const [step, wait] = FP_STEPS[fpIndex];
    foldPhone.dataset.step = step;
    fpIndex = (fpIndex + 1) % FP_STEPS.length;
    fpTimer = window.setTimeout(fpNext, wait);
  };
  new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting && !fpTimer) {
        fpIndex = 0;
        fpNext();
      } else if (!entry.isIntersecting && fpTimer) {
        window.clearTimeout(fpTimer);
        fpTimer = 0;
        foldPhone.dataset.step = "home";
      }
    },
    { threshold: 0.2 }
  ).observe(foldPhone);
}


// FAQ: tap a question on the left and the answer types itself out in the chat panel.
const faqList = document.querySelector(".faq-list");
const faqLog = document.querySelector(".faq-log");
if (faqList && faqLog) {
  document.querySelector(".faq-layout")?.classList.add("faq-ready");
  const questions = [...faqList.querySelectorAll(".faq-q")];
  const narrow = window.matchMedia("(max-width: 900px)");
  const segmenter = "Segmenter" in Intl ? new Intl.Segmenter("th", { granularity: "word" }) : null;
  const pieces = (text) => (segmenter ? [...segmenter.segment(text)].map((part) => part.segment) : [...text]);
  let run = 0;
  let finishCurrent = null;

  const message = (who, text) => {
    const row = document.createElement("div");
    row.className = `faq-msg faq-msg-${who} lc-new`;
    const bubble = document.createElement("p");
    if (text) bubble.textContent = text;
    row.append(bubble);
    faqLog.append(row);
    while (faqLog.children.length > 9) faqLog.firstElementChild.remove();
    return bubble;
  };

  const toBottom = () => {
    faqLog.scrollTop = faqLog.scrollHeight;
  };

  const ask = (button) => {
    finishCurrent?.();
    const id = ++run;
    const question = button.querySelector(".faq-text").textContent.trim();
    const answer = button.parentElement.querySelector(".faq-a").textContent.trim();

    questions.forEach((item) => item.removeAttribute("aria-current"));
    button.setAttribute("aria-current", "true");
    button.classList.add("is-asked");
    message("me", question);

    // Screen readers get the whole answer at once; the typing effect is visual only.
    const row = document.createElement("div");
    row.className = "faq-msg faq-msg-bot lc-new";
    const typing = document.createElement("span");
    typing.className = "faq-typing";
    typing.setAttribute("aria-hidden", "true");
    typing.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
    row.append(typing);
    faqLog.append(row);
    toBottom();

    const bubble = document.createElement("p");
    const visible = document.createElement("span");
    visible.setAttribute("aria-hidden", "true");
    const spoken = document.createElement("span");
    spoken.className = "visually-hidden";
    spoken.textContent = answer;
    bubble.append(visible, spoken);

    const parts = pieces(answer);
    let index = 0;
    let timer = 0;
    const done = () => {
      window.clearTimeout(timer);
      visible.textContent = answer;
      bubble.classList.remove("faq-streaming");
      if (typing.isConnected) typing.replaceWith(bubble);
      toBottom();
      finishCurrent = null;
    };
    finishCurrent = done;

    if (reducedMotion) {
      done();
      return;
    }

    const stream = () => {
      if (id !== run) return;
      visible.textContent += parts[index];
      index += 1;
      toBottom();
      if (index >= parts.length) {
        done();
        return;
      }
      timer = window.setTimeout(stream, 45);
    };

    timer = window.setTimeout(() => {
      if (id !== run) return;
      bubble.classList.add("faq-streaming");
      typing.replaceWith(bubble);
      stream();
    }, 750);
  };

  questions.forEach((button) =>
    button.addEventListener("click", () => {
      ask(button);
      if (narrow.matches) {
        document.querySelector(".faq-chat")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
      }
    })
  );

  // The first question answers itself the first time the section is seen, so the panel never looks empty.
  const intro = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      intro.disconnect();
      if (!faqList.querySelector("[aria-current]")) window.setTimeout(() => ask(questions[0]), 500);
    },
    { threshold: 0.5 }
  );
  intro.observe(faqLog);
}

// Tab demos (self-service section and board questions): each tab plays its story in the panel. While the section is on
// screen and nobody has picked a tab, it moves to the next one on its own.
document.querySelectorAll(".ss-layout").forEach((ssLayout) => {
  const ssTabs = [...ssLayout.querySelectorAll(".ss-tab")];
  if (!ssTabs.length) return;
  const CYCLE = 7500;
  let current = 0;
  let timer = 0;
  let onScreen = false;
  let userPicked = false;

  const show = (index, focus = false) => {
    current = (index + ssTabs.length) % ssTabs.length;
    ssTabs.forEach((tab, i) => {
      const selected = i === current;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panel.hidden = !selected;
      panel.classList.remove("play");
      if (selected) {
        void panel.offsetWidth; // restart the sequence
        panel.classList.add("play");
      }
    });
    if (focus) ssTabs[current].focus();
    // restart the progress bar
    ssLayout.classList.remove("ss-auto");
    if (auto()) {
      void ssLayout.offsetWidth;
      ssLayout.classList.add("ss-auto");
    }
    schedule();
  };

  const auto = () => onScreen && !userPicked && !reducedMotion;

  const schedule = () => {
    window.clearTimeout(timer);
    if (auto()) timer = window.setTimeout(() => show(current + 1), CYCLE);
  };

  ssLayout.style.setProperty("--ss-cycle", `${CYCLE}ms`);

  ssTabs.forEach((tab, i) => {
    tab.addEventListener("click", () => {
      userPicked = true;
      show(i);
    });
    tab.addEventListener("keydown", (event) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
      if (step) {
        event.preventDefault();
        userPicked = true;
        show(current + step, true);
      } else if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        userPicked = true;
        show(event.key === "Home" ? 0 : ssTabs.length - 1, true);
      }
    });
  });

  new IntersectionObserver(
    ([entry]) => {
      const wasOnScreen = onScreen;
      onScreen = entry.isIntersecting;
      if (onScreen && !wasOnScreen) show(current); // replay when the section comes into view
      if (!onScreen) {
        window.clearTimeout(timer);
        ssLayout.classList.remove("ss-auto");
      }
    },
    { threshold: 0.35 }
  ).observe(ssLayout);
});

// Team office: each desk shows what that person is busy with; tap a desk for their role.
const office = document.querySelector(".office");
if (office) {
  office.classList.add("office-ready");
  const detail = office.querySelector(".office-detail");
  const desks = [...office.querySelectorAll(".desk-btn")];
  const STATUS = [
    ["ตรวจงบทดลอง", "ทบทวนระเบียบเงินกู้", "ปิดบัญชีสิ้นเดือน"],
    ["ทดสอบการคำนวณดอกเบี้ย", "ปรับฐานข้อมูลยอดหุ้น", "ตรวจยอดให้ตรงทุกบัญชี"],
    ["จัดหน้าจอรับฝากเงิน", "ทดสอบกับเจ้าหน้าที่", "ปรับปุ่มให้กดง่ายขึ้น"],
    ["สแกนช่องโหว่", "ตรวจสิทธิ์ผู้ใช้", "สำรองข้อมูลเสร็จแล้ว"],
    ["ย้ายข้อมูลสหกรณ์", "อบรมเจ้าหน้าที่", "ตอบ LINE ลูกค้า"],
  ];

  const select = (index, animate = true) => {
    desks.forEach((desk, i) => desk.setAttribute("aria-pressed", String(i === index)));
    const info = desks[index].parentElement.querySelector(".desk-info");
    const photo = desks[index].querySelector(".desk-person").cloneNode();
    photo.removeAttribute("loading");
    photo.className = "";
    const text = document.createElement("div");
    text.append(...[...info.children].map((child) => child.cloneNode(true)));
    detail.replaceChildren(photo, text);
    detail.classList.remove("is-new");
    if (animate && !reducedMotion) {
      void detail.offsetWidth;
      detail.classList.add("is-new");
    }
  };

  desks.forEach((desk, i) => desk.addEventListener("click", () => select(i)));
  select(0, false);

  // Status bubbles take turns changing, so the office feels busy without everything moving at once.
  const bubbles = desks.map((desk) => desk.querySelector(".desk-bubble"));
  const step = STATUS.map(() => 0);
  bubbles.forEach((bubble, i) => {
    bubble.textContent = STATUS[i][0];
  });

  if (!reducedMotion) {
    let turn = 0;
    let timer = 0;
    const tick = () => {
      const i = turn % bubbles.length;
      turn += 1;
      step[i] = (step[i] + 1) % STATUS[i].length;
      bubbles[i].classList.add("is-swapping");
      window.setTimeout(() => {
        bubbles[i].textContent = STATUS[i][step[i]];
        bubbles[i].classList.remove("is-swapping");
      }, 300);
    };
    new IntersectionObserver(
      ([entry]) => {
        window.clearInterval(timer);
        if (entry.isIntersecting) timer = window.setInterval(tick, 1400);
      },
      { threshold: 0.2 }
    ).observe(office);
  }
}

// Hero LINE chat: rich-menu tiles answer with a balance card (fictional data).
// While nobody touches it, it demos itself by tapping tiles in turn.
const lineChat = document.querySelector(".line-chat");
if (lineChat) {
  const chat = lineChat.querySelector(".lc-chat");
  const tiles = [...lineChat.querySelectorAll(".lc-tile")];
  const REPLIES = {
    member: { tone: "member", kicker: "MEMBER", amount: "เลขที่ 048291", sub: "คุณนิคม · สถานะปกติ", rows: [["หน่วยงาน", "กองคลัง"], ["เป็นสมาชิกมา", "12 ปี"]] },
    shares: { tone: "dividend", kicker: "DIVIDEND & REFUND", amount: "33,675.00 บาท", sub: "ยอดรับสุทธิ ปี 2569", rows: [["เงินปันผล (5.85%)", "27,495.00"], ["เฉลี่ยคืน (12.50%)", "6,180.00"]] },
    loan: { tone: "loan", kicker: "LOAN SUMMARY", amount: "842,500.00 บาท", sub: "ยอดเงินต้นคงเหลือรวม 2 สัญญา", rows: [["สม.66/01942", "812,500.00"], ["ฉฉ.69/00815", "30,000.00"]] },
    deposit: { tone: "deposit", kicker: "DEPOSIT BALANCE", amount: "326,450.75 บาท", sub: "ยอดเงินฝากรวม 2 บัญชี", rows: [["ออมทรัพย์", "74,200.50"], ["ออมทรัพย์พิเศษ", "252,250.25"]] },
    bill: { tone: "bill", kicker: "ใบแจ้งเรียกเก็บรายเดือน", amount: "22,485.00 บาท", sub: "ประจำเดือน ธันวาคม 2569", rows: [["ค่าหุ้นรายเดือน", "3,500.00"], ["เงินต้นกู้สามัญ", "8,400.00"]] },
    other: { text: "เลือกบริการได้เลยครับ: ข่าวสารสหกรณ์ ติดต่อเจ้าหน้าที่ หรือดาวน์โหลดแบบฟอร์ม" },
  };

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };

  const push = (node) => {
    node.classList.add("lc-new");
    chat.append(node);
    while (chat.children.length > 4) chat.firstElementChild.remove();
  };

  const botRow = () => {
    const row = el("div", "lc-msg lc-bot");
    const avatar = el("span", "lc-avatar", "N");
    avatar.setAttribute("aria-hidden", "true");
    row.append(avatar);
    return row;
  };

  const replyNode = (key) => {
    const data = REPLIES[key];
    const row = botRow();
    if (data.text) {
      row.append(el("p", "lc-bubble", data.text));
      return row;
    }
    const card = el("div", `lc-card tone-${data.tone}`);
    const top = el("div", "lc-card-top");
    top.append(el("em", "", data.kicker), el("b", "", data.amount), el("small", "", data.sub));
    const list = el("dl");
    data.rows.forEach(([label, value]) => {
      const line = el("div");
      line.append(el("dt", "", label), el("dd", "", value));
      list.append(line);
    });
    card.append(top, list);
    row.append(card);
    return row;
  };

  let pending = 0;
  const ask = (tile) => {
    const key = tile.dataset.lc;
    tiles.forEach((item) => item.classList.toggle("is-active", item === tile));
    const mine = el("div", "lc-msg lc-me");
    mine.append(el("p", "lc-bubble", tile.querySelector("b").textContent.trim()));
    push(mine);

    const typing = botRow();
    const dots = el("span", "lc-typing");
    dots.append(el("i"), el("i"), el("i"));
    typing.append(dots);
    const token = ++pending;
    window.setTimeout(() => {
      if (token !== pending) return; // a newer tap took over
      push(typing);
      window.setTimeout(() => {
        typing.remove();
        if (token === pending) push(replyNode(key));
      }, 650);
    }, 250);
  };

  // Self-demo while the hero is visible and nobody is using the menu.
  let demoTimer = 0;
  let demoIndex = 0;
  let pausedUntil = 0;
  let visible = false;
  const DEMO_ORDER = ["deposit", "loan", "shares", "bill"];

  const scheduleDemo = () => {
    window.clearTimeout(demoTimer);
    if (reducedMotion || !visible) return;
    demoTimer = window.setTimeout(() => {
      if (Date.now() >= pausedUntil) {
        ask(tiles.find((tile) => tile.dataset.lc === DEMO_ORDER[demoIndex % DEMO_ORDER.length]));
        demoIndex += 1;
      }
      scheduleDemo();
    }, 3600);
  };

  tiles.forEach((tile) =>
    tile.addEventListener("click", () => {
      pausedUntil = Date.now() + 10000;
      chat.setAttribute("aria-live", "polite");
      ask(tile);
    })
  );

  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      scheduleDemo();
    },
    { threshold: 0.4 }
  ).observe(lineChat);
}

// Member LINE phone: rotate through the real LINE captures while it is on screen.
document.querySelectorAll(".shot-cycle").forEach((frame) => {
  const shots = [...frame.querySelectorAll("img")];
  if (shots.length < 2 || reducedMotion) return;
  let index = 0;
  let timer = 0;
  const next = () => {
    shots[index].classList.remove("is-on");
    index = (index + 1) % shots.length;
    shots[index].classList.add("is-on");
  };
  new IntersectionObserver(
    ([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting) timer = window.setInterval(next, 3200);
    },
    { threshold: 0.3 }
  ).observe(frame);
});
