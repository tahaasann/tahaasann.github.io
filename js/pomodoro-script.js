/* =========================================================
   Pomodoro — doğru süreli zamanlayıcı
   - Süre "bitiş anı"na (Date.now) göre hesaplanır; sekme arka planda
     yavaşlatılsa bile kayma olmaz. 25 dakika = 25 dakika.
   - Tik sinyali Web Worker'dan gelir (tarayıcılar arka plan sekmesindeki
     worker zamanlayıcılarını sayfa zamanlayıcıları kadar kısmaz).
   - Alarm, başlatıldığı anda ses kartının saatine (AudioContext) önceden
     kurulur; JS uyusa bile tam bitişte çalar. Dış ses dosyası yok.
   - Otomatik başlatmada yeni süre, önceki sürenin gerçek bitiş anından
     başlar; gecikme birikmez.
   - Çalışan zamanlayıcı sayfa yenilense de kaldığı yerden sürer.
   ========================================================= */
(function () {
    "use strict";

    var $ = function (id) {
        return document.getElementById(id);
    };

    // ---------- DOM ----------
    var minutesSpan = $("minutes");
    var secondsSpan = $("seconds");
    var startStopBtn = $("startStopBtn");
    var resetBtn = $("resetBtn");
    var settingsBtn = $("settingsBtn");
    var modeButtons = document.querySelectorAll(".mode-btn");
    var pomodoroCountSpan = $("pomodoroCount");
    var pomodoroStatusText = $("pomodoroStatusText");
    var startOverlay = $("startOverlay");
    var unlockAudioBtn = $("unlockAudioBtn");

    var settingsModal = $("settingsModal");
    var closeModalBtn = $("closeModalBtn");
    var saveSettingsBtn = $("saveSettingsBtn");
    var pomodoroTimeInput = $("pomodoroTime");
    var shortBreakTimeInput = $("shortBreakTime");
    var longBreakTimeInput = $("longBreakTime");
    var autoStartBreaksInput = $("autoStartBreaks");
    var autoStartPomodorosInput = $("autoStartPomodoros");
    var longBreakIntervalInput = $("longBreakInterval");
    var alarmSoundSelect = $("alarmSound");
    var alarmVolumeInput = $("alarmVolume");
    var testSoundBtn = $("testSoundBtn");
    var notifyInput = $("notifyEnabled");

    var SETTINGS_KEY = "pomodoroSettings";
    var STATE_KEY = "pomodoroState";
    var MODE_LABEL = { pomodoro: "Çalışma Zamanı", shortBreak: "Kısa Mola", longBreak: "Uzun Mola" };
    var MODE_BG = { pomodoro: "bg-color", shortBreak: "secondary-accent", longBreak: "accent-color" };

    // ---------- Ayarlar ----------
    var DEFAULTS = {
        pomodoro: 25,
        shortBreak: 5,
        longBreak: 15,
        autoStartBreaks: false,
        autoStartPomodoros: false,
        longBreakInterval: 4,
        alarmSound: "focusChime",
        alarmVolume: 0.5,
        notify: false
    };

    function clampInt(v, min, max, def) {
        var n = parseInt(v, 10);
        if (!isFinite(n)) return def;
        return Math.min(max, Math.max(min, n));
    }

    function readSettings() {
        var s = {};
        try {
            s = JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
        } catch (e) {}
        var out = {};
        Object.keys(DEFAULTS).forEach(function (k) {
            out[k] = s[k] !== undefined ? s[k] : DEFAULTS[k];
        });
        out.pomodoro = clampInt(out.pomodoro, 1, 600, 25);
        out.shortBreak = clampInt(out.shortBreak, 1, 600, 5);
        out.longBreak = clampInt(out.longBreak, 1, 600, 15);
        out.longBreakInterval = clampInt(out.longBreakInterval, 1, 20, 4);
        out.alarmVolume = Math.min(1, Math.max(0, parseFloat(out.alarmVolume) || 0));
        if (!SOUNDS[out.alarmSound]) out.alarmSound = "focusChime";
        out.autoStartBreaks = !!out.autoStartBreaks;
        out.autoStartPomodoros = !!out.autoStartPomodoros;
        out.notify = !!out.notify;
        return out;
    }

    function durationOf(mode) {
        return settings[mode] * 60000;
    }

    // ---------- Ses (Web Audio ile üretilir, dosya yok) ----------
    var ctx = null;
    var pending = null; // { at, endAt, master, nodes } — ileride çalacak alarm
    var ringing = []; // şu an çalan alarmlar

    function ensureCtx() {
        try {
            if (!ctx) {
                var AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
            }
            if (ctx.state === "suspended") {
                // Bağlam açılınca bekleyen alarmı ses saatine kur
                ctx.resume().then(function () {
                    if (state.running && !pending) schedulePending();
                });
            }
        } catch (e) {
            return null;
        }
        return ctx;
    }

    function tone(dest, t, freq, type, dur, peak, attack) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + (attack || 0.006));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(dest);
        o.start(t);
        o.stop(t + dur + 0.05);
        return o;
    }

    // Her ses ~4–6 sn sürer
    var SOUNDS = {
        focusChime: function (d, t) {
            var n = [];
            for (var r = 0; r < 3; r++) {
                var b = t + r * 1.7;
                n.push(tone(d, b, 880, "sine", 1.3, 0.55));
                n.push(tone(d, b + 0.22, 1318.5, "sine", 1.4, 0.45));
                n.push(tone(d, b + 0.44, 1760, "sine", 1.2, 0.3));
            }
            return n;
        },
        kitchen: function (d, t) {
            var n = [];
            for (var r = 0; r < 3; r++) {
                for (var i = 0; i < 6; i++) {
                    var b = t + r * 1.6 + i * 0.13;
                    n.push(tone(d, b, i % 2 ? 2637 : 2349, "triangle", 0.35, 0.4, 0.002));
                }
            }
            return n;
        },
        digital: function (d, t) {
            var n = [];
            for (var r = 0; r < 4; r++) {
                for (var i = 0; i < 4; i++) {
                    n.push(tone(d, t + r * 1.2 + i * 0.16, 1000, "square", 0.09, 0.18, 0.002));
                }
            }
            return n;
        },
        bell: function (d, t) {
            var n = [];
            var partials = [
                [1, 0.6, 3.2],
                [2, 0.25, 2.2],
                [2.76, 0.18, 1.6],
                [5.4, 0.08, 0.9]
            ];
            for (var r = 0; r < 3; r++) {
                var b = t + r * 2;
                partials.forEach(function (p) {
                    n.push(tone(d, b, 392 * p[0], "sine", p[2], p[1], 0.003));
                });
            }
            return n;
        }
    };

    function buildAlarm(at, kind, volume) {
        var master = ctx.createGain();
        master.gain.value = Math.max(0.0001, volume);
        master.connect(ctx.destination);
        var nodes = (SOUNDS[kind] || SOUNDS.focusChime)(master, at);
        return { at: at, master: master, nodes: nodes };
    }

    function killAlarm(a) {
        if (!a) return;
        a.nodes.forEach(function (n) {
            try {
                n.stop(0);
            } catch (e) {}
        });
        try {
            a.master.disconnect();
        } catch (e) {}
    }

    function cancelPending() {
        killAlarm(pending);
        pending = null;
    }

    function silence() {
        ringing.forEach(killAlarm);
        ringing = [];
    }

    // Çalışan sürenin bitişine alarmı önceden kur
    function schedulePending() {
        cancelPending();
        if (!state.running || !ctx || ctx.state !== "running") return;
        var inSec = (state.endAt - Date.now()) / 1000;
        if (inSec <= 0) return;
        pending = buildAlarm(ctx.currentTime + inSec, settings.alarmSound, settings.alarmVolume);
        pending.endAt = state.endAt;
    }

    // Süre bittiğinde: önceden kurulan alarm çaldıysa dokunma, çalmadıysa şimdi çal
    function ringFor(endAt) {
        var c = ensureCtx();
        if (pending && pending.endAt === endAt && c && c.state === "running" && c.currentTime >= pending.at - 0.3) {
            ringing.push(pending);
            pending = null;
            return;
        }
        cancelPending();
        if (c && c.state === "running") {
            ringing.push(buildAlarm(c.currentTime + 0.02, settings.alarmSound, settings.alarmVolume));
        }
    }

    // ---------- Bildirim ----------
    function notifyEnd(finishedMode, nextMode) {
        if (!settings.notify || !("Notification" in window) || Notification.permission !== "granted") return;
        try {
            var n = new Notification(finishedMode === "pomodoro" ? "Pomodoro bitti" : "Mola bitti", {
                body: "Sıradaki: " + MODE_LABEL[nextMode],
                tag: "pomodoro",
                icon: "../real_photos.ico"
            });
            n.onclick = function () {
                window.focus();
                n.close();
            };
        } catch (e) {}
    }

    // ---------- Durum ----------
    var settings = readSettings();
    var state = {
        mode: "pomodoro",
        cycle: 1,
        running: false,
        endAt: 0,
        remaining: durationOf("pomodoro")
    };

    function saveState() {
        try {
            localStorage.setItem(STATE_KEY, JSON.stringify(state));
        } catch (e) {}
    }

    function restoreState() {
        var s = null;
        try {
            s = JSON.parse(localStorage.getItem(STATE_KEY));
        } catch (e) {}
        if (!s || !MODE_LABEL[s.mode]) return false;
        state.mode = s.mode;
        state.cycle = clampInt(s.cycle, 1, 9999, 1);
        state.running = !!s.running && typeof s.endAt === "number";
        state.endAt = s.endAt || 0;
        state.remaining = typeof s.remaining === "number" && s.remaining > 0 ? s.remaining : durationOf(s.mode);
        // Sayfa çok uzun süre kapalı kaldıysa (1 saatten fazla geçmiş bitiş) zinciri sürdürme
        if (state.running && Date.now() - state.endAt > 3600000) {
            state.running = false;
            state.remaining = durationOf(state.mode);
        }
        if (!state.running && state.remaining > durationOf(state.mode)) state.remaining = durationOf(state.mode);
        return state.running;
    }

    // Bir sürenin bitişini işler; endedAt = gerçek bitiş anı
    function completePeriod(endedAt) {
        var finished = state.mode;
        var next;
        if (finished === "pomodoro") {
            next = state.cycle % settings.longBreakInterval === 0 ? "longBreak" : "shortBreak";
        } else {
            next = "pomodoro";
            state.cycle++;
        }
        state.mode = next;
        var auto = next === "pomodoro" ? settings.autoStartPomodoros : settings.autoStartBreaks;
        if (auto) {
            state.running = true;
            state.endAt = endedAt + durationOf(next); // kayma yok: önceki bitişten başlar
        } else {
            state.running = false;
            state.remaining = durationOf(next);
        }
    }

    function tick() {
        if (state.running) {
            var now = Date.now();
            if (now >= state.endAt) {
                // Bilgisayar uyku vb. nedeniyle birden çok periyot geçtiyse hepsini işle,
                // ama alarmı ve bildirimi yalnızca en son biten periyot için ver.
                var guard = 0;
                var lastEnded = 0;
                var lastFinished = state.mode;
                while (state.running && now >= state.endAt && guard < 100) {
                    lastEnded = state.endAt;
                    lastFinished = state.mode;
                    completePeriod(lastEnded);
                    guard++;
                }
                ringFor(lastEnded);
                notifyEnd(lastFinished, state.mode);
                saveState();
                schedulePending();
            }
        }
        render();
    }

    // ---------- Görünüm ----------
    var lastShown = "";
    function render() {
        var ms = state.running ? Math.max(0, state.endAt - Date.now()) : state.remaining;
        var total = Math.ceil(ms / 1000);
        var m = Math.floor(total / 60);
        var s = total % 60;
        var mm = (m < 10 ? "0" : "") + m;
        var ss = (s < 10 ? "0" : "") + s;
        var key = mm + ss + state.mode + state.running + state.cycle;
        if (key === lastShown) return;
        lastShown = key;

        minutesSpan.textContent = mm;
        secondsSpan.textContent = ss;
        document.title = state.running ? mm + ":" + ss + " · " + MODE_LABEL[state.mode] : "Pomodoro Zamanlayıcı";
        startStopBtn.textContent = state.running ? "DURDUR" : "BAŞLAT";
        startStopBtn.classList.toggle("active", state.running);
        modeButtons.forEach(function (b) {
            b.classList.toggle("active", b.getAttribute("data-mode") === state.mode);
        });
        document.body.style.backgroundColor = "var(--" + MODE_BG[state.mode] + ")";
        pomodoroCountSpan.textContent = "#" + state.cycle;
        pomodoroStatusText.textContent = MODE_LABEL[state.mode];
    }

    // ---------- Eylemler ----------
    function start() {
        ensureCtx();
        silence();
        if (state.remaining <= 0) state.remaining = durationOf(state.mode);
        state.endAt = Date.now() + state.remaining;
        state.running = true;
        saveState();
        schedulePending();
        render();
    }

    function pause() {
        state.remaining = Math.max(0, state.endAt - Date.now());
        state.running = false;
        cancelPending();
        saveState();
        render();
    }

    function setMode(mode) {
        cancelPending();
        silence();
        state.mode = mode;
        state.running = false;
        state.remaining = durationOf(mode);
        saveState();
        render();
    }

    function reset() {
        state.cycle = 1;
        setMode("pomodoro");
    }

    // ---------- Ayarlar modalı ----------
    function fillSettingsForm() {
        pomodoroTimeInput.value = settings.pomodoro;
        shortBreakTimeInput.value = settings.shortBreak;
        longBreakTimeInput.value = settings.longBreak;
        autoStartBreaksInput.checked = settings.autoStartBreaks;
        autoStartPomodorosInput.checked = settings.autoStartPomodoros;
        longBreakIntervalInput.value = settings.longBreakInterval;
        alarmSoundSelect.value = settings.alarmSound;
        alarmVolumeInput.value = settings.alarmVolume;
        notifyInput.checked = settings.notify && "Notification" in window && Notification.permission === "granted";
        if (!("Notification" in window)) notifyInput.disabled = true;
    }

    function saveSettings() {
        var prevDuration = durationOf(state.mode);
        settings.pomodoro = clampInt(pomodoroTimeInput.value, 1, 600, settings.pomodoro);
        settings.shortBreak = clampInt(shortBreakTimeInput.value, 1, 600, settings.shortBreak);
        settings.longBreak = clampInt(longBreakTimeInput.value, 1, 600, settings.longBreak);
        settings.longBreakInterval = clampInt(longBreakIntervalInput.value, 1, 20, settings.longBreakInterval);
        settings.autoStartBreaks = autoStartBreaksInput.checked;
        settings.autoStartPomodoros = autoStartPomodorosInput.checked;
        settings.alarmSound = alarmSoundSelect.value;
        settings.alarmVolume = Math.min(1, Math.max(0, parseFloat(alarmVolumeInput.value) || 0));
        settings.notify = notifyInput.checked;
        try {
            localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (e) {}

        if (state.running) {
            // Süren periyot olduğu gibi devam eder; yeni süreler sonraki periyotta geçerli.
            schedulePending(); // ses/ses seviyesi değiştiyse alarmı yeniden kur
        } else if (state.remaining === prevDuration || state.remaining > durationOf(state.mode)) {
            // Başlamamış (veya artık süreden uzun) sayaç yeni süreye uyar
            state.remaining = durationOf(state.mode);
            saveState();
        }
        lastShown = "";
        render();
    }

    notifyInput.addEventListener("change", function () {
        if (!notifyInput.checked || !("Notification" in window)) return;
        if (Notification.permission === "granted") return;
        Notification.requestPermission().then(function (p) {
            notifyInput.checked = p === "granted";
        });
    });

    testSoundBtn.addEventListener("click", function () {
        var c = ensureCtx();
        if (!c) return;
        silence();
        var vol = Math.min(1, Math.max(0, parseFloat(alarmVolumeInput.value) || 0));
        var a = buildAlarm(c.currentTime + 0.05, alarmSoundSelect.value, vol);
        ringing.push(a);
    });

    // ---------- Olaylar ----------
    startStopBtn.addEventListener("click", function () {
        if (state.running) pause();
        else start();
    });

    resetBtn.addEventListener("click", reset);

    modeButtons.forEach(function (button) {
        button.addEventListener("click", function () {
            var mode = button.getAttribute("data-mode");
            if (mode === state.mode && !state.running) return;
            if (state.running && !confirm("Zamanlayıcı çalışıyor. Mod değiştirilirse mevcut süre sıfırlanacak. Devam edilsin mi?")) {
                return;
            }
            setMode(mode);
        });
    });

    settingsBtn.addEventListener("click", function () {
        fillSettingsForm();
        settingsModal.classList.add("visible");
    });
    closeModalBtn.addEventListener("click", function () {
        settingsModal.classList.remove("visible");
    });
    saveSettingsBtn.addEventListener("click", function () {
        saveSettings();
        settingsModal.classList.remove("visible");
    });
    window.addEventListener("click", function (e) {
        if (e.target === settingsModal) settingsModal.classList.remove("visible");
    });

    unlockAudioBtn.addEventListener("click", function () {
        ensureCtx();
        schedulePending();
        startOverlay.classList.add("hidden");
    });

    document.addEventListener("keydown", function (e) {
        if (settingsModal.classList.contains("visible")) {
            if (e.key === "Escape") settingsModal.classList.remove("visible");
            return;
        }
        if (e.code === "Space" && e.target === document.body) {
            e.preventDefault();
            startStopBtn.click();
        }
    });

    // ---------- Tik kaynağı ----------
    function startTicker() {
        try {
            var src =
                "var t=null;onmessage=function(e){clearInterval(t);if(e.data==='start'){t=setInterval(function(){postMessage(0)},250);}};";
            var url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
            var w = new Worker(url);
            w.onmessage = tick;
            w.postMessage("start");
        } catch (e) {
            setInterval(tick, 250);
        }
        // Sekmeye geri dönüldüğünde anında güncelle
        document.addEventListener("visibilitychange", function () {
            tick();
            if (document.visibilityState === "visible" && ctx && ctx.state === "suspended") {
                ctx.resume().then(schedulePending);
            }
        });
        window.addEventListener("focus", tick);
        window.addEventListener("pageshow", tick);
    }

    // ---------- Başlangıç ----------
    var resumedRunning = restoreState();
    tick();
    render();
    startTicker();
    // Sayfa yenilendiğinde zamanlayıcı çalışıyorsa alarm sesi için bir dokunuş iste
    if (state.running && resumedRunning) startOverlay.classList.remove("hidden");

    window.addEventListener("pagehide", saveState);

    // Teşhis için (konsoldan okunur): zamanlayıcı ve alarm durumu
    window.__pomodoro = {
        state: state,
        settings: function () {
            return settings;
        },
        tick: tick,
        debug: function () {
            return {
                audio: ctx ? ctx.state : "none",
                alarmInSec: pending && ctx ? +(pending.at - ctx.currentTime).toFixed(2) : null,
                timerInSec: state.running ? +((state.endAt - Date.now()) / 1000).toFixed(2) : null,
                ringing: ringing.length
            };
        }
    };
})();
