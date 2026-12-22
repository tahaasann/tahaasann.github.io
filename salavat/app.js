/* =========================================================
   Salavat — çoklu zikir sayacı
   - Veriler localStorage'a anında, IndexedDB'ye yedek olarak yazılır.
   - Hangisi daha yeniyse (rev) açılışta o kullanılır.
   - iOS 15 Safari ile uyumlu, harici bağımlılık yok.
   ========================================================= */
(function () {
    "use strict";

    var KEY = "salavat.v1";
    var IDB_NAME = "salavat";
    var IDB_STORE = "kv";
    var MAX_DAYS = 400;
    var RING_LEN = 2 * Math.PI * 88; // büyük halka çevresi
    var MINI_LEN = 2 * Math.PI * 20;

    var COLORS = [
        { id: "gold", c: "#e7c46d" },
        { id: "emerald", c: "#4fd1a1" },
        { id: "turquoise", c: "#5ed3e0" },
        { id: "rose", c: "#f59aa6" },
        { id: "violet", c: "#b9a3ff" },
        { id: "amber", c: "#ffb469" }
    ];
    var TARGETS = [0, 33, 99, 100, 500, 1000];
    var PRESETS = [
        { name: "Salavat-ı Şerîfe", target: 100, color: "gold", text: "اللَّهُمَّ صَلِّ عَلَى سَيِّدِنَا مُحَمَّدٍ\nAllâhümme salli alâ seyyidinâ Muhammed" },
        { name: "İstiğfar", target: 100, color: "turquoise", text: "أَسْتَغْفِرُ اللَّهَ\nEstağfirullah" },
        { name: "Sübhânallah", target: 33, color: "emerald", text: "سُبْحَانَ اللَّهِ\nSübhânallah" },
        { name: "Elhamdülillah", target: 33, color: "amber", text: "الْحَمْدُ لِلَّهِ\nElhamdülillah" },
        { name: "Allâhu Ekber", target: 33, color: "violet", text: "اللَّهُ أَكْبَرُ\nAllâhu Ekber" },
        { name: "Kelime-i Tevhîd", target: 100, color: "rose", text: "لَا إِلٰهَ إِلَّا اللَّهُ\nLâ ilâhe illallâh" }
    ];

    var ICON = {
        edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
        reset: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
        trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
        share: '<svg viewBox="0 0 24 24"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>',
        copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
        restore: '<svg viewBox="0 0 24 24"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M8 10l4 4 4-4"/><path d="M12 14V2"/></svg>',
        sound: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>',
        mute: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
        info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
        warn: '<svg viewBox="0 0 24 24"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>',
        sort: '<svg viewBox="0 0 24 24"><path d="M8 20V4M4 8l4-4 4 4"/><path d="M16 4v16M12 16l4 4 4-4"/></svg>',
        grip: '<svg viewBox="0 0 24 24"><path d="M5 8h14M5 12h14M5 16h14"/></svg>',
        shareIos: '<svg class="share-ico" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v13"/></svg>'
    };

    // ---------- Yardımcılar ----------
    function $(id) {
        return document.getElementById(id);
    }
    function pad(n) {
        return n < 10 ? "0" + n : "" + n;
    }
    function todayKey(d) {
        d = d || new Date();
        return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }
    function uid() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }
    var nf = window.Intl && Intl.NumberFormat ? new Intl.NumberFormat("tr-TR") : null;
    function fmt(n) {
        return nf ? nf.format(n) : String(n);
    }
    function esc(s) {
        return String(s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }
    function colorOf(c) {
        for (var i = 0; i < COLORS.length; i++) if (COLORS[i].id === c.color) return COLORS[i].c;
        return COLORS[0].c;
    }
    function toInt(v, def) {
        var n = Math.floor(Number(v));
        return isFinite(n) && n >= 0 ? n : def;
    }

    // ---------- Durum ----------
    function makeCounter(o) {
        var now = Date.now();
        return {
            id: uid(),
            name: (o && o.name) || "Yeni zikir",
            text: (o && o.text) || "",
            target: (o && o.target) || 0,
            color: (o && o.color) || "gold",
            count: 0,
            days: {},
            createdAt: now,
            updatedAt: now
        };
    }

    function defaultState() {
        return {
            v: 1,
            rev: 1,
            savedAt: Date.now(),
            sound: false,
            lastOpen: null,
            hintClosed: false,
            counters: [makeCounter(PRESETS[0])]
        };
    }

    // Dışarıdan gelen veriyi (depo/yedek) güvenli biçime getirir
    function normalize(s) {
        if (!s || typeof s !== "object" || !Array.isArray(s.counters)) return null;
        var out = {
            v: 1,
            rev: toInt(s.rev, 1) || 1,
            savedAt: toInt(s.savedAt, Date.now()),
            sound: !!s.sound,
            lastOpen: typeof s.lastOpen === "string" ? s.lastOpen : null,
            hintClosed: !!s.hintClosed,
            counters: []
        };
        var seen = {};
        s.counters.forEach(function (c) {
            if (!c || typeof c !== "object") return;
            var id = typeof c.id === "string" && c.id && !seen[c.id] ? c.id : uid();
            seen[id] = true;
            var days = {};
            if (c.days && typeof c.days === "object") {
                Object.keys(c.days).forEach(function (k) {
                    if (/^\d{4}-\d{2}-\d{2}$/.test(k)) days[k] = toInt(c.days[k], 0);
                });
            }
            out.counters.push({
                id: id,
                name: String(c.name || "Zikir").slice(0, 60),
                text: String(c.text || "").slice(0, 600),
                target: Math.min(toInt(c.target, 0), 1000000),
                color: typeof c.color === "string" ? c.color : "gold",
                count: toInt(c.count, 0),
                days: days,
                createdAt: toInt(c.createdAt, Date.now()),
                updatedAt: toInt(c.updatedAt, Date.now())
            });
        });
        return out;
    }

    var state = null;
    var currentId = null;

    function readLocal() {
        try {
            var raw = localStorage.getItem(KEY);
            return raw ? normalize(JSON.parse(raw)) : null;
        } catch (e) {
            return null;
        }
    }

    var lsFailed = false;
    function writeLocal() {
        try {
            localStorage.setItem(KEY, JSON.stringify(state));
            lsFailed = false;
        } catch (e) {
            if (!lsFailed) toast("Uyarı: Veri bu cihaza kaydedilemedi.");
            lsFailed = true;
        }
    }

    // ---------- IndexedDB yedeği ----------
    var dbPromise = null;
    function openDb() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise(function (resolve) {
            if (!window.indexedDB) return resolve(null);
            try {
                var req = indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = function () {
                    req.result.createObjectStore(IDB_STORE);
                };
                req.onsuccess = function () {
                    resolve(req.result);
                };
                req.onerror = function () {
                    resolve(null);
                };
                req.onblocked = function () {
                    resolve(null);
                };
            } catch (e) {
                resolve(null);
            }
        });
        return dbPromise;
    }

    function idbGet() {
        return openDb().then(function (db) {
            if (!db) return null;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(IDB_STORE, "readonly");
                    var r = tx.objectStore(IDB_STORE).get("state");
                    r.onsuccess = function () {
                        resolve(r.result ? normalize(r.result) : null);
                    };
                    r.onerror = function () {
                        resolve(null);
                    };
                } catch (e) {
                    resolve(null);
                }
            });
        });
    }

    function idbPut() {
        var snapshot = JSON.parse(JSON.stringify(state));
        return openDb().then(function (db) {
            if (!db) return;
            try {
                var tx = db.transaction(IDB_STORE, "readwrite");
                tx.objectStore(IDB_STORE).put(snapshot, "state");
            } catch (e) {}
        });
    }

    var idbTimer = null;
    function scheduleIdb() {
        clearTimeout(idbTimer);
        idbTimer = setTimeout(idbPut, 400);
    }
    function flush() {
        clearTimeout(idbTimer);
        writeLocal();
        idbPut();
    }

    function pruneDays(c) {
        var keys = Object.keys(c.days);
        if (keys.length <= MAX_DAYS) return;
        keys.sort();
        for (var i = 0; i < keys.length - MAX_DAYS; i++) delete c.days[keys[i]];
    }

    // Her değişiklikten sonra çağrılır
    function commit() {
        state.rev++;
        state.savedAt = Date.now();
        writeLocal();
        scheduleIdb();
    }

    function getCounter(id) {
        for (var i = 0; i < state.counters.length; i++) if (state.counters[i].id === id) return state.counters[i];
        return null;
    }
    function current() {
        return currentId ? getCounter(currentId) : null;
    }

    // ---------- Ses ----------
    var actx = null;
    function beep(kind) {
        if (!state.sound) return;
        try {
            if (!actx) {
                var AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                actx = new AC();
            }
            if (actx.state === "suspended") actx.resume();
            var t = actx.currentTime;
            var tones = kind === "done" ? [[784, 0, 0.5], [1175, 0.14, 0.7]] : [[1400, 0, 0.045]];
            tones.forEach(function (tn) {
                var o = actx.createOscillator();
                var g = actx.createGain();
                o.type = "sine";
                o.frequency.setValueAtTime(tn[0], t + tn[1]);
                g.gain.setValueAtTime(0.0001, t + tn[1]);
                g.gain.exponentialRampToValueAtTime(kind === "done" ? 0.22 : 0.1, t + tn[1] + 0.006);
                g.gain.exponentialRampToValueAtTime(0.0001, t + tn[1] + tn[2]);
                o.connect(g);
                g.connect(actx.destination);
                o.start(t + tn[1]);
                o.stop(t + tn[1] + tn[2] + 0.02);
            });
        } catch (e) {}
    }

    function buzz(ms) {
        try {
            if (navigator.vibrate) navigator.vibrate(ms);
        } catch (e) {}
    }

    // ---------- DOM ----------
    var listScreen = $("listScreen");
    var counterScreen = $("counterScreen");
    var counterList = $("counterList");
    var listScroll = $("listScroll");
    var sortBtn = $("sortBtn");
    var sorting = false; // sıralama modu açık mı
    var drag = null; // süren sürükleme
    var tapZone = $("tapZone");
    var countValue = $("countValue");
    var countSub = $("countSub");
    var ringProgress = $("ringProgress");
    var ringWrap = $("ringWrap");
    var statsEl = $("stats");
    var tapHint = $("tapHint");
    var sheet = $("sheet");
    var sheetBody = $("sheetBody");
    var sheetBackdrop = $("sheetBackdrop");
    var toastEl = $("toast");

    ringProgress.style.strokeDasharray = RING_LEN;

    // ---------- Liste ekranı ----------
    function renderList() {
        dropDrag(); // liste yeniden kurulurken yarım kalan sürükleme geçersizdir
        if (state.counters.length < 2) sorting = false;
        listScreen.classList.toggle("sorting", sorting);
        sortBtn.hidden = state.counters.length < 2;
        sortBtn.innerHTML = sorting ? "Bitti" : ICON.sort + "<span>Sırala</span>";
        sortBtn.setAttribute("aria-label", sorting ? "Sıralamayı bitir" : "Zikirleri sırala");

        var tk = todayKey();
        var todayTotal = 0;
        state.counters.forEach(function (c) {
            todayTotal += c.days[tk] || 0;
        });

        try {
            $("todayLabel").textContent = new Date().toLocaleDateString("tr-TR", {
                weekday: "long",
                day: "numeric",
                month: "long"
            });
        } catch (e) {}
        if (sorting) $("todayLabel").textContent = "Sağdaki çizgilerden sürükle";

        $("summary").innerHTML =
            '<div class="summary-item"><b>' +
            fmt(todayTotal) +
            "</b><span>Bugün okunan</span></div>" +
            '<div class="summary-item"><b>' +
            state.counters.length +
            "</b><span>Zikir</span></div>";

        var html = "";
        state.counters.forEach(function (c) {
            var t = c.target;
            var within = t ? c.count % t : 0;
            var full = t && c.count > 0 && within === 0;
            var pct = t ? (full ? 1 : within / t) : 0;
            var today = c.days[tk] || 0;
            var meta = [];
            if (t) meta.push("Hedef " + fmt(t));
            if (t && c.count >= t) meta.push(fmt(Math.floor(c.count / t)) + " tur");
            meta.push("Bugün " + fmt(today));
            var tag = sorting ? "div" : "button";
            html +=
                "<li><" +
                tag +
                ' class="counter-card" data-id="' +
                esc(c.id) +
                '" style="--c:' +
                colorOf(c) +
                '">' +
                '<svg class="mini-ring" viewBox="0 0 48 48"><circle class="t" cx="24" cy="24" r="20"/>' +
                '<circle class="p" cx="24" cy="24" r="20" stroke-dasharray="' +
                MINI_LEN +
                '" stroke-dashoffset="' +
                MINI_LEN * (1 - pct) +
                '"' +
                (t ? "" : ' style="opacity:0"') +
                "/></svg>" +
                '<div class="card-main"><div class="card-name">' +
                esc(c.name) +
                '</div><div class="card-meta">' +
                esc(meta.join(" · ")) +
                "</div></div>" +
                (sorting
                    ? '<button class="drag-handle" aria-label="' +
                      esc(c.name) +
                      ', sırasını değiştir (yukarı ve aşağı ok tuşları)">' +
                      ICON.grip +
                      "</button>"
                    : '<div class="card-count">' + fmt(c.count) + "<small>toplam</small></div>") +
                "</" +
                tag +
                "></li>";
        });
        counterList.innerHTML = html;
        renderHint();
    }

    counterList.addEventListener("click", function (e) {
        if (sorting) return;
        var b = e.target.closest(".counter-card");
        if (b) openCounter(b.getAttribute("data-id"));
    });

    // ---------- Sıralama ----------
    // Sürüklerken DOM'a dokunulmaz, kartlar yalnızca transform ile kayar: yakalanan
    // öğeyi DOM'da taşımak iOS'ta parmağı izlemeyi keser. Sıra bırakınca yazılır.
    function moveCounter(from, to) {
        state.counters.splice(to, 0, state.counters.splice(from, 1)[0]);
        commit();
        var li = counterList.children[from];
        counterList.insertBefore(li, counterList.children[to > from ? to + 1 : to] || null);
        return li;
    }

    function startDrag(e, handle) {
        var li = handle.closest("li");
        var items = [].slice.call(counterList.children).map(function (el) {
            return { el: el, top: el.offsetTop, h: el.offsetHeight };
        });
        var from = items.findIndex(function (it) {
            return it.el === li;
        });
        drag = {
            pointer: e.pointerId,
            items: items,
            from: from,
            to: from,
            gap: items[1].top - items[0].top - items[0].h,
            y: e.clientY,
            startY: e.clientY,
            startScroll: listScroll.scrollTop,
            dy: 0,
            raf: 0
        };
        handle.setPointerCapture(e.pointerId);
        counterList.classList.add("dragging");
        li.classList.add("dragged");
        buzz(8);
    }

    function updateDrag() {
        var items = drag.items;
        var me = items[drag.from];
        var last = items[items.length - 1];
        var dy = drag.y - drag.startY + listScroll.scrollTop - drag.startScroll;
        dy = Math.max(items[0].top - me.top, Math.min(last.top + last.h - me.top - me.h, dy));
        drag.dy = dy;
        var to = drag.from;
        items.forEach(function (it, i) {
            var mid = it.top + it.h / 2;
            if (i < drag.from && me.top + dy < mid) to = Math.min(to, i);
            if (i > drag.from && me.top + dy + me.h > mid) to = i;
        });
        if (to !== drag.to) buzz(8);
        drag.to = to;
        var shift = me.h + drag.gap;
        items.forEach(function (it, i) {
            var y = 0;
            if (i === drag.from) y = dy;
            else if (i > drag.from && i <= to) y = -shift;
            else if (i < drag.from && i >= to) y = shift;
            it.el.style.transform = y ? "translateY(" + y + "px)" : "";
        });
    }

    // Parmak listenin üst/alt kenarına yaklaşınca liste kendiliğinden kayar
    function autoScroll() {
        if (!drag) return;
        drag.raf = 0;
        var r = listScroll.getBoundingClientRect();
        var edge = 64;
        var over = drag.y < r.top + edge ? drag.y - r.top - edge : Math.max(0, drag.y - r.bottom + edge);
        if (!over) return;
        var before = listScroll.scrollTop;
        listScroll.scrollTop = before + Math.max(-12, Math.min(12, over / 5));
        if (listScroll.scrollTop === before) return;
        updateDrag();
        drag.raf = requestAnimationFrame(autoScroll);
    }

    function dropDrag() {
        if (!drag) return null;
        var d = drag;
        drag = null;
        cancelAnimationFrame(d.raf);
        counterList.classList.remove("dragging");
        d.items.forEach(function (it) {
            it.el.classList.remove("dragged");
            it.el.style.transform = "";
        });
        return d;
    }

    function endDrag(keep) {
        var d = dropDrag();
        if (!d) return;
        var me = d.items[d.from];
        if (keep && d.to !== d.from) moveCounter(d.from, d.to);
        // Bırakılan kart, bırakıldığı yerden yeni yerine kayarak otursun
        var li = me.el;
        li.style.transform = "translateY(" + (me.top + d.dy - li.offsetTop) + "px)";
        void li.offsetWidth;
        li.classList.add("settling");
        li.style.transform = "";
        setTimeout(function () {
            li.classList.remove("settling");
        }, 200);
    }

    counterList.addEventListener("pointerdown", function (e) {
        var handle = e.target.closest(".drag-handle");
        if (!handle || drag || e.button !== 0) return;
        e.preventDefault();
        startDrag(e, handle);
    });
    counterList.addEventListener("pointermove", function (e) {
        if (!drag || e.pointerId !== drag.pointer) return;
        drag.y = e.clientY;
        updateDrag();
        if (!drag.raf) drag.raf = requestAnimationFrame(autoScroll);
    });
    counterList.addEventListener("pointerup", function (e) {
        if (drag && e.pointerId === drag.pointer) endDrag(true);
    });
    ["pointercancel", "lostpointercapture"].forEach(function (type) {
        counterList.addEventListener(type, function (e) {
            if (drag && e.pointerId === drag.pointer) endDrag(false);
        });
    });

    counterList.addEventListener("keydown", function (e) {
        var handle = e.target.closest(".drag-handle");
        var step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
        if (!handle || !step || drag) return;
        e.preventDefault();
        var from = [].indexOf.call(counterList.children, handle.closest("li"));
        var to = from + step;
        if (to < 0 || to >= state.counters.length) return;
        moveCounter(from, to).scrollIntoView({ block: "nearest" });
        handle.focus();
        toast(state.counters[to].name + ": " + (to + 1) + ". sıra");
    });

    function setSorting(on) {
        sorting = on;
        renderList();
    }
    sortBtn.addEventListener("click", function () {
        setSorting(!sorting);
    });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && sorting && !drag) setSorting(false);
    });

    // ---------- Kurulum ipucu ----------
    var isStandalone =
        window.navigator.standalone === true ||
        (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    var isIOS =
        /iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isStandalone) document.documentElement.classList.add("standalone");

    function renderHint() {
        var el = $("installHint");
        if (isStandalone || state.hintClosed || !isIOS) {
            el.hidden = true;
            return;
        }
        el.hidden = false;
        el.innerHTML =
            "<div>Uygulama gibi kullanmak için Safari'de " +
            ICON.shareIos +
            " <b>Paylaş</b> → <b>Ana Ekrana Ekle</b>'ye dokun. Ana ekrandaki uygulama verilerini ayrı tutar; saymaya oradan başla.</div>" +
            '<button class="close" data-act="hint-close" aria-label="Kapat">×</button>';
    }

    $("installHint").addEventListener("click", function (e) {
        if (e.target.closest('[data-act="hint-close"]')) {
            state.hintClosed = true;
            commit();
            renderHint();
        }
    });

    // ---------- Sayaç ekranı ----------
    function openCounter(id) {
        var c = getCounter(id);
        if (!c) return;
        currentId = id;
        if (state.lastOpen !== id) {
            state.lastOpen = id;
            commit();
        }
        listScreen.hidden = true;
        counterScreen.hidden = false;
        renderCounterStatic();
        renderCounterNumbers(false);
        tapHint.style.opacity = c.count > 0 ? "0" : "1";
    }

    function showList() {
        currentId = null;
        if (state.lastOpen !== null) {
            state.lastOpen = null;
            commit();
        }
        counterScreen.hidden = true;
        listScreen.hidden = false;
        renderList();
    }

    function renderCounterStatic() {
        var c = current();
        if (!c) return;
        counterScreen.style.setProperty("--c", colorOf(c));
        $("counterName").textContent = c.name;
        var lines = c.text
            .split("\n")
            .map(function (l) {
                return l.trim();
            })
            .filter(Boolean);
        $("recite").innerHTML = lines
            .map(function (l) {
                var ar = /[؀-ۿ]/.test(l);
                return '<div class="' + (ar ? "ar" : "tr") + '"' + (ar ? ' dir="rtl"' : "") + ">" + esc(l) + "</div>";
            })
            .join("");
        $("recite").hidden = lines.length === 0;
        renderSoundBtn();
    }

    function renderCounterNumbers(animate) {
        var c = current();
        if (!c) return;
        var t = c.target;
        var within = t ? c.count % t : 0;
        var full = t && c.count > 0 && within === 0;
        var pct = t ? (full ? 1 : within / t) : 0;
        ringWrap.classList.toggle("no-target", !t);
        ringProgress.style.strokeDashoffset = RING_LEN * (1 - pct);
        countValue.textContent = fmt(c.count);
        if (animate) {
            countValue.classList.remove("bump");
            void countValue.offsetWidth;
            countValue.classList.add("bump");
        }
        countSub.innerHTML = t
            ? "<b>" + fmt(full ? t : within) + "</b> / " + fmt(t)
            : "hedef yok";
        var today = c.days[todayKey()] || 0;
        var html = "<div><b>" + fmt(today) + "</b><span>Bugün</span></div>";
        if (t) html += "<div><b>" + fmt(Math.floor(c.count / t)) + "</b><span>Tamamlanan tur</span></div>";
        statsEl.innerHTML = html;
    }

    function renderSoundBtn() {
        var b = $("soundBtn");
        b.innerHTML = state.sound ? ICON.sound : ICON.mute;
        b.classList.toggle("on", state.sound);
        b.setAttribute("aria-label", state.sound ? "Dokunma sesi açık" : "Dokunma sesi kapalı");
    }

    var celebrateTimer = null;
    function increment(x, y) {
        var c = current();
        if (!c || !sheet.hidden) return;
        c.count++;
        var k = todayKey();
        c.days[k] = (c.days[k] || 0) + 1;
        c.updatedAt = Date.now();
        pruneDays(c);
        commit();
        renderCounterNumbers(true);
        tapHint.style.opacity = "0";

        if (c.target && c.count % c.target === 0) {
            beep("done");
            buzz([60, 60, 60]);
            ringWrap.classList.remove("celebrate");
            void ringWrap.offsetWidth;
            ringWrap.classList.add("celebrate");
            clearTimeout(celebrateTimer);
            celebrateTimer = setTimeout(function () {
                ringWrap.classList.remove("celebrate");
            }, 1200);
            toast("Hedef tamamlandı · " + fmt(c.count / c.target) + ". tur");
        } else {
            beep("tick");
            buzz(8);
        }
        if (typeof x === "number") ripple(x, y);
    }

    function decrement() {
        var c = current();
        if (!c || c.count <= 0) return;
        c.count--;
        var k = todayKey();
        if (c.days[k] > 0) c.days[k]--;
        c.updatedAt = Date.now();
        commit();
        renderCounterNumbers(true);
    }

    function ripple(x, y) {
        var r = tapZone.getBoundingClientRect();
        var d = document.createElement("span");
        d.className = "ripple";
        d.style.left = x - r.left + "px";
        d.style.top = y - r.top + "px";
        tapZone.appendChild(d);
        setTimeout(function () {
            if (d.parentNode) d.parentNode.removeChild(d);
        }, 550);
    }

    // Dokunma: anında tepki için pointerdown (yoksa touchstart)
    function press() {
        tapZone.classList.add("pressed");
    }
    function release() {
        tapZone.classList.remove("pressed");
    }
    if (window.PointerEvent) {
        tapZone.addEventListener("pointerdown", function (e) {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            e.preventDefault();
            press();
            increment(e.clientX, e.clientY);
        });
        tapZone.addEventListener("pointerup", release);
        tapZone.addEventListener("pointercancel", release);
        tapZone.addEventListener("pointerleave", release);
    } else {
        tapZone.addEventListener(
            "touchstart",
            function (e) {
                e.preventDefault();
                press();
                for (var i = 0; i < e.changedTouches.length; i++) {
                    increment(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
                }
            },
            { passive: false }
        );
        tapZone.addEventListener("touchend", release);
        tapZone.addEventListener("mousedown", function (e) {
            press();
            increment(e.clientX, e.clientY);
        });
        tapZone.addEventListener("mouseup", release);
    }

    document.addEventListener("keydown", function (e) {
        if (counterScreen.hidden || !sheet.hidden) return;
        if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.key === " " || e.key === "Enter" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!e.repeat) increment();
        } else if (e.key === "Backspace" || e.key === "ArrowDown") {
            e.preventDefault();
            decrement();
        } else if (e.key === "Escape") {
            showList();
        }
    });

    $("backBtn").addEventListener("click", showList);
    $("undoBtn").addEventListener("click", decrement);
    $("soundBtn").addEventListener("click", function () {
        state.sound = !state.sound;
        commit();
        renderSoundBtn();
        if (state.sound) beep("tick");
    });
    $("titleBtn").addEventListener("click", function () {
        var c = current();
        if (c) openEditor(c, true);
    });
    $("menuBtn").addEventListener("click", function () {
        var c = current();
        if (c) openCounterMenu(c);
    });
    $("addBtn").addEventListener("click", function () {
        openEditor(null, false);
    });
    $("settingsBtn").addEventListener("click", openSettings);

    // iOS: iki parmakla yakınlaştırmayı engelle
    document.addEventListener("gesturestart", function (e) {
        e.preventDefault();
    });

    // ---------- Alt sayfa (sheet) ----------
    var sheetHandler = null;
    function openSheet(html, handler, full) {
        sheetBody.innerHTML = html;
        sheetHandler = handler || null;
        sheet.classList.toggle("full", !!full);
        sheet.hidden = false;
        sheetBackdrop.hidden = false;
        sheetBody.scrollTop = 0;
    }
    function closeSheet() {
        if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
        sheet.hidden = true;
        sheetBackdrop.hidden = true;
        sheetBody.innerHTML = "";
        sheetHandler = null;
    }
    sheetBackdrop.addEventListener("click", closeSheet);
    sheetBody.addEventListener("click", function (e) {
        var el = e.target.closest("[data-act]");
        if (!el) return;
        var act = el.getAttribute("data-act");
        if (act === "close") return closeSheet();
        if (sheetHandler) sheetHandler(act, el, e);
    });

    // Yeni / düzenle
    function openEditor(c, focusName) {
        var isNew = !c;
        var draft = c
            ? { name: c.name, target: c.target, color: c.color, text: c.text }
            : { name: "", target: 33, color: COLORS[state.counters.length % COLORS.length].id, text: "" };
        var custom = TARGETS.indexOf(draft.target) === -1;

        function targetChips() {
            return (
                TARGETS.map(function (t) {
                    var on = !custom && draft.target === t;
                    return (
                        '<button class="chip' + (on ? " on" : "") + '" data-act="target" data-v="' + t + '">' +
                        (t ? fmt(t) : "Yok") +
                        "</button>"
                    );
                }).join("") +
                '<button class="chip' + (custom ? " on" : "") + '" data-act="custom">Özel</button>'
            );
        }

        var html =
            '<div class="sheet-head"><button data-act="close">Vazgeç</button><b>' +
            (isNew ? "Yeni zikir" : "Düzenle") +
            '</b><button class="strong" data-act="save">Kaydet</button></div>' +
            (isNew
                ? '<div class="field"><label>Hazır şablonlar</label><div class="chips">' +
                  PRESETS.map(function (p, i) {
                      return '<button class="chip" data-act="preset" data-i="' + i + '">' + esc(p.name) + "</button>";
                  }).join("") +
                  "</div></div>"
                : "") +
            '<div class="field"><label for="fName">İsim</label>' +
            '<input id="fName" type="text" maxlength="40" autocomplete="off" placeholder="Örn. Salavat, İstiğfar, Tesbihat" value="' +
            esc(draft.name) +
            '"></div>' +
            '<div class="field"><label>Hedef</label><div class="chips" id="fTargets">' +
            targetChips() +
            "</div>" +
            '<input id="fCustom" type="number" inputmode="numeric" min="1" max="1000000" placeholder="Özel hedef (örn. 313)" style="margin-top:10px"' +
            (custom ? ' value="' + draft.target + '"' : " hidden") +
            ">" +
            '<div class="hint">Hedefe ulaşınca bir tur tamamlanır; sayım kaldığı yerden devam eder.</div></div>' +
            '<div class="field"><label>Renk</label><div class="colors" id="fColors">' +
            COLORS.map(function (col) {
                return (
                    '<button class="color-dot' + (draft.color === col.id ? " on" : "") + '" data-act="color" data-v="' + col.id +
                    '" style="--c:' + col.c + '" aria-label="' + col.id + '"></button>'
                );
            }).join("") +
            "</div></div>" +
            '<div class="field"><label for="fText">Okunacak metin <span style="font-weight:400;color:var(--muted)">(isteğe bağlı)</span></label>' +
            '<textarea id="fText" rows="3" placeholder="Arapça metin ve/veya okunuşu">' +
            esc(draft.text) +
            "</textarea>" +
            '<div class="hint">Sayaç ekranında rakamın üstünde görünür. Her satır ayrı gösterilir.</div></div>' +
            (isNew ? "" : '<button class="btn danger" data-act="delete" style="margin-top:8px">' + ICON.trash + " Zikri sil</button>");

        openSheet(
            html,
            function (act, el) {
                var nameIn = $("fName");
                var customIn = $("fCustom");
                if (act === "target") {
                    custom = false;
                    draft.target = toInt(el.getAttribute("data-v"), 0);
                    customIn.hidden = true;
                    $("fTargets").innerHTML = targetChips();
                } else if (act === "custom") {
                    custom = true;
                    customIn.hidden = false;
                    $("fTargets").innerHTML = targetChips();
                    customIn.focus();
                } else if (act === "color") {
                    draft.color = el.getAttribute("data-v");
                    var dots = document.querySelectorAll("#fColors .color-dot");
                    for (var i = 0; i < dots.length; i++) dots[i].classList.toggle("on", dots[i] === el);
                } else if (act === "preset") {
                    var p = PRESETS[toInt(el.getAttribute("data-i"), 0)];
                    nameIn.value = p.name;
                    $("fText").value = p.text;
                    draft.target = p.target;
                    draft.color = p.color;
                    custom = false;
                    customIn.hidden = true;
                    $("fTargets").innerHTML = targetChips();
                    var ds = document.querySelectorAll("#fColors .color-dot");
                    for (var j = 0; j < ds.length; j++) ds[j].classList.toggle("on", ds[j].getAttribute("data-v") === p.color);
                } else if (act === "delete") {
                    confirmDelete(c);
                } else if (act === "save") {
                    var name = nameIn.value.replace(/\s+/g, " ").trim();
                    if (!name) {
                        nameIn.style.borderColor = "var(--danger)";
                        nameIn.focus();
                        return;
                    }
                    var target = draft.target;
                    if (custom) {
                        target = Math.min(toInt(customIn.value, 0), 1000000);
                        if (!target) {
                            customIn.style.borderColor = "var(--danger)";
                            customIn.focus();
                            return;
                        }
                    }
                    var text = $("fText").value.replace(/\r/g, "").trim().slice(0, 600);
                    if (isNew) {
                        var nc = makeCounter({ name: name, target: target, color: draft.color, text: text });
                        state.counters.push(nc);
                        commit();
                        closeSheet();
                        openCounter(nc.id);
                        toast("“" + name + "” eklendi");
                    } else {
                        c.name = name;
                        c.target = target;
                        c.color = draft.color;
                        c.text = text;
                        c.updatedAt = Date.now();
                        commit();
                        closeSheet();
                        if (current()) {
                            renderCounterStatic();
                            renderCounterNumbers(false);
                        } else renderList();
                        toast("Kaydedildi");
                    }
                }
            },
            true
        );
        if (focusName) {
            var inp = $("fName");
            inp.focus();
            try {
                inp.setSelectionRange(inp.value.length, inp.value.length);
            } catch (e) {}
        }
    }

    function openCounterMenu(c) {
        var html =
            '<h2 class="center">' + esc(c.name) + "</h2>" +
            '<p class="lead center">Toplam ' + fmt(c.count) + (c.target ? " · Hedef " + fmt(c.target) : "") + "</p>" +
            '<div class="menu-list">' +
            '<button data-act="edit">' + ICON.edit + "İsim, hedef ve metni düzenle</button>" +
            "</div>" +
            '<div class="menu-list">' +
            '<button class="danger" data-act="reset">' + ICON.reset + "Sayacı sıfırla</button>" +
            '<button class="danger" data-act="delete">' + ICON.trash + "Zikri sil</button>" +
            "</div>" +
            '<button class="btn" data-act="close">Kapat</button>';
        openSheet(html, function (act) {
            if (act === "edit") openEditor(c, false);
            else if (act === "reset") confirmReset(c);
            else if (act === "delete") confirmDelete(c);
        });
    }

    function confirmSheet(opts) {
        var html =
            '<div class="confirm-ico">' + (opts.icon || ICON.warn) + "</div>" +
            '<h2 class="center">' + esc(opts.title) + "</h2>" +
            '<p class="lead center">' + opts.message + "</p>" +
            '<button class="btn danger" data-act="ok">' + esc(opts.ok) + "</button>" +
            '<button class="btn" data-act="close">Vazgeç</button>';
        openSheet(html, function (act) {
            if (act === "ok") {
                closeSheet();
                opts.onOk();
            }
        });
    }

    function confirmReset(c) {
        confirmSheet({
            icon: ICON.reset,
            title: "Sayaç sıfırlansın mı?",
            message: "“" + esc(c.name) + "” sayacı <b>" + fmt(c.count) + "</b> değerinden 0'a dönecek. Günlük geçmiş korunur.",
            ok: "Evet, sıfırla",
            onOk: function () {
                var before = c.count;
                c.count = 0;
                c.updatedAt = Date.now();
                commit();
                if (current()) renderCounterNumbers(true);
                else renderList();
                toast("Sayaç sıfırlandı", "Geri al", function () {
                    var cc = getCounter(c.id);
                    if (!cc) return;
                    cc.count = before;
                    commit();
                    if (current()) renderCounterNumbers(true);
                    else renderList();
                });
            }
        });
    }

    function confirmDelete(c) {
        confirmSheet({
            icon: ICON.trash,
            title: "Zikir silinsin mi?",
            message: "“" + esc(c.name) + "” ve tüm sayım geçmişi silinecek.",
            ok: "Evet, sil",
            onOk: function () {
                var idx = state.counters.indexOf(c);
                if (idx === -1) return;
                var removed = state.counters.splice(idx, 1)[0];
                commit();
                showList();
                toast("Zikir silindi", "Geri al", function () {
                    if (getCounter(removed.id)) return;
                    state.counters.splice(Math.min(idx, state.counters.length), 0, removed);
                    commit();
                    renderList();
                });
            }
        });
    }

    // ---------- Ayarlar ve yedek ----------
    function backupText() {
        return JSON.stringify({
            app: "salavat",
            exportedAt: new Date().toISOString(),
            data: state
        });
    }

    function openSettings() {
        var last = new Date(state.savedAt);
        var html =
            "<h2>Ayarlar</h2>" +
            '<p class="lead">Son kayıt: ' + esc(last.toLocaleString("tr-TR")) + "</p>" +
            '<div class="menu-list"><button data-act="sound">' + ICON.sound + 'Dokunma sesi<span class="switch' +
            (state.sound ? " on" : "") + '" id="soundSwitch"></span></button></div>' +
            '<div class="section-label">Yedekleme</div>' +
            '<div class="menu-list">' +
            (navigator.share ? '<button data-act="share">' + ICON.share + "Yedeği paylaş / kaydet</button>" : "") +
            '<button data-act="copy">' + ICON.copy + "Yedeği panoya kopyala</button>" +
            '<button data-act="restore">' + ICON.restore + "Yedekten geri yükle</button>" +
            "</div>" +
            '<p class="lead" style="font-size:13px">Verilerin cihazında otomatik ve kalıcı olarak saklanır. Uygulamayı ana ekrandan silersen veriler de silinir; bu yüzden ara sıra yedeği Notlar\'a kaydetmen iyi olur.</p>' +
            '<div class="section-label">Bilgi</div>' +
            '<div class="menu-list"><button data-act="howto">' + ICON.info + "Ana ekrana nasıl eklenir?</button></div>" +
            '<button class="btn" data-act="close">Kapat</button>';
        openSheet(html, function (act) {
            if (act === "sound") {
                state.sound = !state.sound;
                commit();
                $("soundSwitch").classList.toggle("on", state.sound);
                if (state.sound) beep("tick");
                if (current()) renderSoundBtn();
            } else if (act === "share") {
                navigator
                    .share({ title: "Salavat yedeği " + todayKey(), text: backupText() })
                    .catch(function () {});
            } else if (act === "copy") {
                copyText(backupText());
            } else if (act === "restore") {
                openRestore();
            } else if (act === "howto") {
                openHowTo();
            }
        });
    }

    function copyText(text) {
        function fallback() {
            var ta = document.createElement("textarea");
            ta.value = text;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            ta.setSelectionRange(0, text.length);
            var ok = false;
            try {
                ok = document.execCommand("copy");
            } catch (e) {}
            document.body.removeChild(ta);
            toast(ok ? "Yedek panoya kopyalandı" : "Kopyalanamadı");
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
                toast("Yedek panoya kopyalandı");
            }, fallback);
        } else fallback();
    }

    function openRestore() {
        var html =
            '<div class="sheet-head"><button data-act="close">Vazgeç</button><b>Geri yükle</b><span style="width:60px"></span></div>' +
            '<p class="lead">Daha önce aldığın yedek metnini aşağıya yapıştır. Mevcut zikirlerin yedektekilerle değiştirilir.</p>' +
            '<textarea class="backup-box" id="restoreBox" placeholder="{&quot;app&quot;:&quot;salavat&quot;, …}"></textarea>' +
            '<button class="btn primary" data-act="do-restore" style="margin-top:14px">' + ICON.restore + " Yedeği yükle</button>";
        openSheet(
            html,
            function (act) {
                if (act !== "do-restore") return;
                var raw = $("restoreBox").value.trim();
                var parsed = null;
                try {
                    var obj = JSON.parse(raw);
                    parsed = normalize(obj && obj.data ? obj.data : obj);
                } catch (e) {}
                if (!parsed || !parsed.counters.length) {
                    toast("Yedek metni okunamadı");
                    return;
                }
                var n = parsed.counters.length;
                confirmSheet({
                    icon: ICON.restore,
                    title: "Yedek yüklensin mi?",
                    message: "Yedekte <b>" + n + "</b> zikir var. Şu anki " + state.counters.length + " zikrin yerine geçecek.",
                    ok: "Evet, yükle",
                    onOk: function () {
                        var prev = state;
                        parsed.rev = Math.max(parsed.rev, prev.rev) + 1;
                        parsed.lastOpen = null;
                        parsed.hintClosed = prev.hintClosed;
                        state = parsed;
                        commit();
                        flush();
                        showList();
                        toast("Yedek yüklendi", "Geri al", function () {
                            prev.rev = state.rev + 1;
                            state = prev;
                            commit();
                            showList();
                        });
                    }
                });
            },
            true
        );
    }

    function openHowTo() {
        var html =
            "<h2>Ana ekrana ekleme</h2>" +
            '<div class="menu-list">' +
            "<button>1. Bu sayfayı <b>&nbsp;Safari&nbsp;</b> ile aç</button>" +
            "<button>2. Alttaki " + ICON.share + " <b>&nbsp;Paylaş&nbsp;</b> düğmesine dokun</button>" +
            "<button>3. <b>&nbsp;Ana Ekrana Ekle</b>'yi seç, sonra <b>&nbsp;Ekle</b></button>" +
            "</div>" +
            '<p class="lead" style="font-size:13.5px">Artık Salavat ana ekranında tek dokunuşla açılır, internet olmadan da çalışır ve en son kullandığın zikirden devam eder. Not: Safari\'de saydıkların ana ekran uygulamasına otomatik taşınmaz; gerekiyorsa Ayarlar → Yedek ile aktarabilirsin.</p>' +
            '<button class="btn" data-act="close">Tamam</button>';
        openSheet(html, null);
    }

    // ---------- Bildirim (toast) ----------
    var toastTimer = null;
    var toastAction = null;
    function toast(msg, actionLabel, action) {
        clearTimeout(toastTimer);
        toastAction = action || null;
        toastEl.innerHTML = "<span>" + esc(msg) + "</span>" + (actionLabel ? "<button>" + esc(actionLabel) + "</button>" : "");
        toastEl.classList.add("show");
        toastTimer = setTimeout(
            function () {
                toastEl.classList.remove("show");
                toastAction = null;
            },
            actionLabel ? 6000 : 2200
        );
    }
    toastEl.addEventListener("click", function (e) {
        if (e.target.tagName === "BUTTON" && toastAction) {
            var fn = toastAction;
            toastAction = null;
            toastEl.classList.remove("show");
            fn();
        }
    });

    // ---------- Yaşam döngüsü ----------
    function rerender() {
        if (current()) {
            renderCounterStatic();
            renderCounterNumbers(false);
        } else if (!counterScreen.hidden) {
            showList();
        } else renderList();
    }

    document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") flush();
        else rerender(); // gün değişmiş olabilir
    });
    window.addEventListener("pagehide", flush);

    // Başka sekmede değişiklik olursa
    window.addEventListener("storage", function (e) {
        if (e.key !== KEY || !e.newValue) return;
        try {
            var s = normalize(JSON.parse(e.newValue));
            if (s && s.rev > state.rev) {
                state = s;
                if (currentId && !getCounter(currentId)) currentId = null;
                rerender();
            }
        } catch (err) {}
    });

    function boot(s) {
        state = s;
        if (!state.counters.length) state.counters.push(makeCounter(PRESETS[0]));
        var last = state.lastOpen && getCounter(state.lastOpen);
        if (last) openCounter(last.id);
        else {
            counterScreen.hidden = true;
            listScreen.hidden = false;
            renderList();
        }
    }

    var local = readLocal();
    boot(local || defaultState());

    // IndexedDB'deki kopya daha yeniyse (örn. localStorage silinmişse) onu kullan
    idbGet().then(function (fromDb) {
        if (fromDb && fromDb.rev > state.rev) {
            var openId = currentId;
            state = fromDb;
            writeLocal();
            if (openId && getCounter(openId)) {
                currentId = openId;
                rerender();
            } else boot(state);
        } else if (!fromDb || fromDb.rev < state.rev) {
            if (!local) writeLocal();
            idbPut();
        }
    });

    // Tarayıcıdan kalıcı depolama iste (destekleniyorsa)
    try {
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } catch (e) {}

    // Çevrimdışı çalışma
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("sw.js").catch(function () {});
        });
    }
})();
