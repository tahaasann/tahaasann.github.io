/* Ortak site davranışları: navigasyon, mobil menü, görünme animasyonu, kart ışığı */
(function () {
    "use strict";

    var nav = document.getElementById("nav");
    var menuBtn = document.getElementById("menuBtn");

    // Kaydırınca navigasyona arka plan ver
    if (nav && !nav.classList.contains("solid")) {
        var onScroll = function () {
            nav.classList.toggle("scrolled", window.scrollY > 12);
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
    }

    // Mobil menü
    if (nav && menuBtn) {
        menuBtn.addEventListener("click", function () {
            var open = nav.classList.toggle("open");
            menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
        });
        nav.querySelectorAll(".nav-links a").forEach(function (a) {
            a.addEventListener("click", function () {
                nav.classList.remove("open");
                menuBtn.setAttribute("aria-expanded", "false");
            });
        });
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape") nav.classList.remove("open");
        });
    }

    // Görünme animasyonu
    var items = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("in");
                        io.unobserve(entry.target);
                    }
                });
            },
            { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
        );
        items.forEach(function (el) {
            io.observe(el);
        });
    } else {
        items.forEach(function (el) {
            el.classList.add("in");
        });
    }

    // Kart üzerinde imleci takip eden ışık
    document.querySelectorAll(".card").forEach(function (card) {
        card.addEventListener("pointermove", function (e) {
            var r = card.getBoundingClientRect();
            card.style.setProperty("--mx", e.clientX - r.left + "px");
            card.style.setProperty("--my", e.clientY - r.top + "px");
        });
    });

    var year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();
})();
