/* =========================================================
   Pomodoro — doğru süreli odak zamanlayıcısı

   Zamanlama
   - Süre bir "bitiş anı"na (Date.now) göre hesaplanır; sekme arka planda
     yavaşlatılsa bile kayma olmaz: 25 dakika = 25 dakika.
   - Tik sinyali Web Worker'dan gelir; arka plan sekmesinde de çalışır.
   - Alarm, süre başlarken ses kartının saatine (AudioContext) önceden kurulur;
     JS uyusa bile tam bitişte çalar. Dış ses dosyası yoktur.
   - Otomatik başlatmada yeni süre, öncekinin gerçek bitiş anından başlar.

   Döngü
   - Döngü açık bir adım dizisidir: [odak, kısa, odak, kısa, …, odak, UZUN].
     "Uzun mola kaç odakta bir" = N ise dizi 2N adımdır ve uzun mola yalnızca
     son adımdır. Şu anki adım ekranda görünür; dokunarak değiştirilebilir.
   ========================================================= */
(function () {
    "use strict";

    var $ = function (id) {
        return document.getElementById(id);
    };
    var STORE = "pomo.v2";
    var MODE_NAME = { focus: "Odak", short: "Kısa mola", long: "Uzun mola" };
    var DAY_NAMES = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
    var HOUR = 3600000;

    // =====================================================
    // Veri
    // =====================================================
    var DEFAULT_SETTINGS = {
        focus: 25,
        short: 5,
        long: 15,
        interval: 4,
        goal: 8,
        autoBreaks: false,
        autoFocus: false,
        wake: false,
        sound: "focusChime",
        volume: 0.6,
        notify: false
    };

    function clampInt(v, min, max, def) {
        var n = parseInt(v, 10);
        if (!isFinite(n)) return def;
        return Math.min(max, Math.max(min, n));
    }

    function clampNum(v, min, max, def) {
        var n = parseFloat(v);
        if (!isFinite(n)) return def;
        return Math.min(max, Math.max(min, n));
    }

    function cleanSettings(s) {
        s = s || {};
        return {
            focus: clampInt(s.focus, 1, 180, 25),
            short: clampInt(s.short, 1, 60, 5),
            long: clampInt(s.long, 1, 90, 15),
            interval: clampInt(s.interval, 1, 12, 4),
            goal: clampInt(s.goal, 1, 30, 8),
            autoBreaks: !!s.autoBreaks,
            autoFocus: !!s.autoFocus,
            wake: !!s.wake,
            sound: SOUNDS[s.sound] ? s.sound : "focusChime",
            volume: clampNum(s.volume, 0, 1, 0.6),
            notify: !!s.notify
        };
    }

    function load() {
        var raw = null;
        try {
            raw = JSON.parse(localStorage.getItem(STORE));
        } catch (e) {}
        var fresh = !raw;
        raw = raw || {};
        var d = {
            settings: cleanSettings(raw.settings || DEFAULT_SETTINGS),
            timer: raw.timer || {},
            tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
            active: raw.active || null,
            days: raw.days && typeof raw.days === "object" ? raw.days : {},
            amb: raw.amb || {}
        };
        if (fresh) migrateOld(d);
        d.amb = {
            kind: AMBIENTS[d.amb.kind] || d.amb.kind === "off" ? d.amb.kind : "off",
            vol: clampNum(d.amb.vol, 0, 1, 0.45),
            focusOnly: d.amb.focusOnly !== false
        };
        d.tasks = d.tasks
            .filter(function (t) {
                return t && typeof t.title === "string";
            })
            .map(function (t) {
                return {
                    id: String(t.id || uid()),
                    title: t.title.slice(0, 120),
                    est: clampInt(t.est, 1, 99, 1),
                    done: clampInt(t.done, 0, 999, 0),
                    complete: !!t.complete
                };
            });
        if (!d.tasks.some(function (t) { return t.id === d.active; })) d.active = null;
        return d;
    }

    // Eski sürümün ayarlarını (süreler, ses) taşı. "Uzun mola aralığı" 1 olarak
    // kaydedilmişse her odaktan sonra uzun mola geliyordu; o değer taşınmaz.
    function migrateOld(d) {
        try {
            var o = JSON.parse(localStorage.getItem("pomodoroSettings"));
            if (o) {
                d.settings = cleanSettings({
                    focus: o.pomodoro,
                    short: o.shortBreak,
                    long: o.longBreak,
                    interval: clampInt(o.longBreakInterval, 1, 12, 4) >= 2 ? o.longBreakInterval : 4,
                    autoBreaks: o.autoStartBreaks,
                    autoFocus: o.autoStartPomodoros,
                    sound: o.alarmSound,
                    volume: o.alarmVolume,
                    notify: o.notify,
                    goal: 8
                });
            }
        } catch (e) {}
        try {
            localStorage.removeItem("pomodoroSettings");
            localStorage.removeItem("pomodoroState");
        } catch (e) {}
    }

    function uid() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    var db; // load() ses tanımlarından sonra çağrılır (aşağıda)
    var S; // ayarlar
    var T; // zamanlayıcı

    function save() {
        try {
            localStorage.setItem(STORE, JSON.stringify(db));
        } catch (e) {}
    }

    // =====================================================
    // Döngü
    // =====================================================
    function steps() {
        return S.interval * 2;
    }
    function modeAt(i) {
        if (i % 2 === 0) return "focus";
        return i === steps() - 1 ? "long" : "short";
    }
    function minutesAt(i) {
        return S[modeAt(i)];
    }
    function durAt(i) {
        return minutesAt(i) * 60000;
    }
    function mode() {
        return modeAt(T.step);
    }
    function focusNo(i) {
        return Math.floor(i / 2) + 1;
    }
    function remainingMs() {
        return T.running ? Math.max(0, T.endAt - Date.now()) : T.remaining;
    }

    function cleanTimer() {
        var t = T;
        t.step = clampInt(t.step, 0, steps() - 1, 0);
        t.running = !!t.running && typeof t.endAt === "number" && t.endAt > 0;
        t.total = typeof t.total === "number" && t.total > 0 ? t.total : durAt(t.step);
        if (!t.running) {
            t.remaining = typeof t.remaining === "number" ? Math.min(Math.max(0, t.remaining), t.total) : t.total;
            if (t.remaining <= 0) t.remaining = t.total;
        }
    }

    // =====================================================
    // İstatistik ve görevler
    // =====================================================
    function dayKey(ts) {
        var d = new Date(ts);
        return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }

    function credit(ms, at, full) {
        if (ms < 1000 && !full) return;
        var k = dayKey(at);
        var day = db.days[k] || (db.days[k] = { f: 0, p: 0 });
        day.f += Math.round(ms);
        if (full) {
            day.p += 1;
            var t = activeTask();
            if (t) t.done += 1;
        }
    }

    function activeTask() {
        for (var i = 0; i < db.tasks.length; i++) if (db.tasks[i].id === db.active) return db.tasks[i];
        return null;
    }

    // =====================================================
    // Geri alma
    // =====================================================
    function snapshot() {
        return JSON.stringify({ timer: T, days: db.days, tasks: db.tasks, active: db.active });
    }
    function restore(snap) {
        var s = JSON.parse(snap);
        db.timer = T = s.timer;
        db.days = s.days;
        db.tasks = s.tasks;
        db.active = s.active;
        afterChange(true);
    }
    function undoable(label, fn) {
        var snap = snapshot();
        fn();
        toast(label, function () {
            restore(snap);
        });
    }

    // =====================================================
    // Ses — tamamı Web Audio ile üretilir
    // =====================================================
    var ctx = null;
    var pending = null; // { at, endAt, master, nodes } — ileride çalacak alarm
    var ringing = [];

    function ensureCtx() {
        try {
            if (!ctx) {
                var AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                ctx = new AC();
                ctx.onstatechange = function () {
                    if (ctx.state === "running") onAudioReady();
                };
            }
            if (ctx.state === "suspended") ctx.resume().then(onAudioReady, function () {});
        } catch (e) {
            return null;
        }
        return ctx;
    }

    function audioOk() {
        return !!ctx && ctx.state === "running";
    }

    function onAudioReady() {
        if (T.running && (!pending || pending.endAt !== T.endAt)) schedulePending();
        updateAmbient();
        $("audioHint").hidden = true;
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

    // Her alarm ~4–6 sn sürer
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
        },
        marimba: function (d, t) {
            var n = [];
            var notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
            for (var r = 0; r < 2; r++) {
                notes.forEach(function (f, i) {
                    var b = t + r * 2.2 + i * 0.16;
                    n.push(tone(d, b, f, "sine", 0.7, 0.5, 0.002));
                    n.push(tone(d, b, f * 4, "sine", 0.12, 0.08, 0.001));
                });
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
        busyUntil = 0;
    }

    // Açık bir AudioContext sessizken bile ses iş parçacığını sürekli çalıştırır.
    // Sayaç durmuşken, ortam sesi ve çalan alarm yokken askıya alınır; başlatınca
    // ensureCtx() yeniden açar. Sayaç çalışırken açık kalır: alarm ses kartının
    // saatine önceden kurulduğu için tam bitişte çalabilmesi buna bağlıdır.
    var busyUntil = 0; // ctx saatiyle, çalan alarmın bitişi
    var idleTimer = null;
    function ring(a) {
        ringing.push(a);
        busyUntil = Math.max(busyUntil, a.at + 7); // her alarm ~4–6 sn
        scheduleAudioIdle();
    }
    function scheduleAudioIdle() {
        clearTimeout(idleTimer);
        idleTimer = null;
        if (!ctx || ctx.state !== "running" || T.running || amb) return;
        var wait = Math.max(0, busyUntil - ctx.currentTime) + 3;
        idleTimer = setTimeout(function () {
            idleTimer = null;
            if (ctx && ctx.state === "running" && !T.running && !amb && ctx.currentTime >= busyUntil) {
                ctx.suspend().catch(function () {});
            }
        }, wait * 1000);
    }

    function schedulePending() {
        cancelPending();
        if (!T.running || !audioOk()) return;
        var inSec = (T.endAt - Date.now()) / 1000;
        if (inSec <= 0) return;
        pending = buildAlarm(ctx.currentTime + inSec, S.sound, S.volume);
        pending.endAt = T.endAt;
    }

    // Süre bittiğinde: önceden kurulan alarm çaldıysa dokunma, çalmadıysa şimdi çal
    function ringFor(endAt) {
        if (pending && pending.endAt === endAt && audioOk() && ctx.currentTime >= pending.at - 0.3) {
            ring(pending);
            pending = null;
            return;
        }
        cancelPending();
        if (audioOk()) ring(buildAlarm(ctx.currentTime + 0.02, S.sound, S.volume));
    }

    // ---------- Ortam sesi ----------
    var AMBIENTS = { rain: 1, ocean: 1, brown: 1 };
    var buffers = {};
    var amb = null; // { kind, gain, nodes }

    function noiseBuffer(type) {
        if (buffers[type]) return buffers[type];
        var sr = ctx.sampleRate;
        var N = Math.floor(sr * 8);
        var F = Math.floor(sr * 0.6);
        var a = new Float32Array(N + F);
        var i;
        if (type === "brown") {
            var last = 0;
            for (i = 0; i < a.length; i++) {
                last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
                a[i] = last;
            }
        } else {
            var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (i = 0; i < a.length; i++) {
                var w = Math.random() * 2 - 1;
                b0 = 0.99886 * b0 + w * 0.0555179;
                b1 = 0.99332 * b1 + w * 0.0750759;
                b2 = 0.969 * b2 + w * 0.153852;
                b3 = 0.8665 * b3 + w * 0.3104856;
                b4 = 0.55 * b4 + w * 0.5329522;
                b5 = -0.7616 * b5 - w * 0.016898;
                a[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
                b6 = w * 0.115926;
            }
        }
        // Döngü noktasında tık olmasın: sonu başa yumuşakça kaynaştır
        var out = new Float32Array(N);
        var peak = 0;
        for (i = 0; i < N; i++) {
            var v = a[i];
            if (i < F) {
                var x = i / F;
                v = a[i] * x + a[N + i] * (1 - x);
            }
            out[i] = v;
            if (Math.abs(v) > peak) peak = Math.abs(v);
        }
        var buf = ctx.createBuffer(1, N, sr);
        var ch = buf.getChannelData(0);
        for (i = 0; i < N; i++) ch[i] = (out[i] / (peak || 1)) * 0.9;
        buffers[type] = buf;
        return buf;
    }

    function startAmbient(kind) {
        stopAmbient();
        var gain = ctx.createGain();
        gain.gain.value = 0.0001;
        gain.connect(ctx.destination);
        var src = ctx.createBufferSource();
        src.loop = true;
        var nodes = [src];
        var level = 1;
        if (kind === "rain") {
            src.buffer = noiseBuffer("pink");
            var hp = ctx.createBiquadFilter();
            hp.type = "highpass";
            hp.frequency.value = 450;
            var lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.value = 7500;
            src.connect(hp);
            hp.connect(lp);
            lp.connect(gain);
            level = 0.42;
        } else if (kind === "ocean") {
            src.buffer = noiseBuffer("brown");
            var olp = ctx.createBiquadFilter();
            olp.type = "lowpass";
            olp.frequency.value = 1100;
            var swell = ctx.createGain();
            swell.gain.value = 0.55;
            var lfo = ctx.createOscillator();
            lfo.frequency.value = 0.085;
            var depth = ctx.createGain();
            depth.gain.value = 0.42;
            lfo.connect(depth);
            depth.connect(swell.gain);
            src.connect(olp);
            olp.connect(swell);
            swell.connect(gain);
            lfo.start();
            nodes.push(lfo);
            level = 0.9;
        } else {
            src.buffer = noiseBuffer("brown");
            var blp = ctx.createBiquadFilter();
            blp.type = "lowpass";
            blp.frequency.value = 520;
            src.connect(blp);
            blp.connect(gain);
            level = 0.8;
        }
        src.start();
        amb = { kind: kind, gain: gain, nodes: nodes, level: level };
        setAmbientVolume(1.2);
    }

    function setAmbientVolume(fade) {
        if (!amb) return;
        var v = Math.max(0.0001, db.amb.vol * db.amb.vol * amb.level);
        amb.gain.gain.cancelScheduledValues(ctx.currentTime);
        amb.gain.gain.setTargetAtTime(v, ctx.currentTime, fade ? fade / 3 : 0.05);
    }

    function stopAmbient() {
        if (!amb) return;
        var a = amb;
        amb = null;
        var t = ctx.currentTime;
        a.gain.gain.cancelScheduledValues(t);
        a.gain.gain.setTargetAtTime(0.0001, t, 0.2);
        a.nodes.forEach(function (n) {
            try {
                n.stop(t + 1);
            } catch (e) {}
        });
        setTimeout(function () {
            try {
                a.gain.disconnect();
            } catch (e) {}
        }, 1300);
        scheduleAudioIdle();
    }

    function ambientWanted() {
        return db.amb.kind !== "off" && T.running && (!db.amb.focusOnly || mode() === "focus");
    }

    function updateAmbient() {
        var want = ambientWanted();
        if (want && audioOk()) {
            if (!amb || amb.kind !== db.amb.kind) startAmbient(db.amb.kind);
        } else if (amb) {
            stopAmbient();
        }
        var note = $("ambNote");
        if (db.amb.kind === "off") {
            note.textContent = "Odaklanırken arka planda yumuşak bir ses çalar; tamamen cihazında üretilir.";
            note.classList.remove("live");
        } else if (amb) {
            note.textContent = "Çalıyor · " + (db.amb.focusOnly ? "mola başlayınca susar" : "zamanlayıcı durunca susar");
            note.classList.add("live");
        } else {
            note.textContent = db.amb.focusOnly ? "Odak süresi başlayınca çalar." : "Zamanlayıcı başlayınca çalar.";
            note.classList.remove("live");
        }
    }

    // =====================================================
    // Bildirim, titreşim, ekran kilidi
    // =====================================================
    function notifyEnd(finished, next) {
        if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
            try {
                navigator.vibrate([220, 120, 220]);
            } catch (e) {}
        }
        if (!S.notify || !("Notification" in window) || Notification.permission !== "granted") return;
        try {
            var n = new Notification(finished === "focus" ? "Odak bitti" : "Mola bitti", {
                body: "Sıradaki: " + MODE_NAME[next] + " · " + minutesAt(T.step) + " dk" + (T.running ? " (başladı)" : ""),
                tag: "pomodoro",
                icon: "../real_photos.ico"
            });
            n.onclick = function () {
                window.focus();
                n.close();
            };
        } catch (e) {}
    }

    var wakeLock = null;
    function updateWake() {
        var want = S.wake && T.running && document.visibilityState === "visible" && "wakeLock" in navigator;
        if (want && !wakeLock) {
            wakeLock = "pending";
            navigator.wakeLock.request("screen").then(
                function (l) {
                    wakeLock = l;
                    l.addEventListener("release", function () {
                        if (wakeLock === l) wakeLock = null;
                    });
                    if (!(S.wake && T.running)) updateWake();
                },
                function () {
                    wakeLock = null;
                }
            );
        } else if (!want && wakeLock && wakeLock !== "pending") {
            var l = wakeLock;
            wakeLock = null;
            l.release().catch(function () {});
        }
    }

    // =====================================================
    // Zamanlayıcı eylemleri
    // =====================================================
    // Bir adımın bitişini işler; endedAt = gerçek bitiş anı
    function completeCurrent(endedAt) {
        if (mode() === "focus") credit(T.total, endedAt, true);
        var next = (T.step + 1) % steps();
        var dur = durAt(next);
        var auto = modeAt(next) === "focus" ? S.autoFocus : S.autoBreaks;
        T.step = next;
        T.total = dur;
        if (auto) {
            T.running = true;
            T.endAt = endedAt + dur; // kayma yok: önceki bitişten başlar
        } else {
            T.running = false;
            T.remaining = dur;
        }
    }

    function tick() {
        if (T.running) {
            var now = Date.now();
            if (now >= T.endAt) {
                var guard = 0;
                var lastEnd = 0;
                var finished = mode();
                while (T.running && now >= T.endAt && guard++ < 200) {
                    lastEnd = T.endAt;
                    finished = mode();
                    completeCurrent(lastEnd);
                    // Cihaz saatlerce uyuduysa otomatik zinciri sürdürme
                    if (T.running && now - lastEnd > HOUR) {
                        T.running = false;
                        T.remaining = T.total;
                    }
                }
                var stale = now - lastEnd > HOUR;
                if (!stale) {
                    ringFor(lastEnd);
                    notifyEnd(finished, mode());
                }
                toast(
                    (finished === "focus" ? "Odak tamamlandı. " : "Mola bitti. ") +
                        "Sıradaki: " +
                        MODE_NAME[mode()] +
                        " · " +
                        minutesAt(T.step) +
                        " dk" +
                        (T.running ? " — başladı" : "")
                );
                afterChange(true);
                return;
            }
            // Ses saati gerçek saatten saparsa (ör. sistem sesi askıya alındıysa) alarmı yeniden hizala
            var left = (T.endAt - now) / 1000;
            if (pending && audioOk() && left > 0.5 && Math.abs(pending.at - ctx.currentTime - left) > 0.25) schedulePending();
        }
        render();
        drawProgress();
    }

    function start() {
        ensureCtx();
        silence();
        if (T.remaining <= 0) T.remaining = T.total;
        T.endAt = Date.now() + T.remaining;
        T.running = true;
        afterChange();
    }

    function pause() {
        T.remaining = Math.max(0, T.endAt - Date.now());
        T.running = false;
        afterChange();
    }

    function toggle() {
        if (T.running) pause();
        else start();
    }

    function addTime(ms) {
        silence();
        var rem = remainingMs();
        var target = Math.max(1000, rem + ms);
        var delta = target - rem;
        if (T.running) T.endAt += delta;
        else T.remaining = target;
        T.total = Math.max(T.total + delta, target);
        afterChange();
    }

    function resetPeriod() {
        silence();
        var full = durAt(T.step);
        if (!T.running && T.remaining === full && T.total === full) return;
        undoable("Süre sıfırlandı", function () {
            T.running = false;
            T.total = T.remaining = full;
            afterChange();
        });
    }

    function creditPartial() {
        if (mode() === "focus") credit(T.total - remainingMs(), Date.now(), false);
    }

    function skip() {
        silence();
        var was = T.running;
        var from = mode();
        undoable(MODE_NAME[from] + " atlandı", function () {
            creditPartial();
            var next = (T.step + 1) % steps();
            T.step = next;
            T.total = T.remaining = durAt(next);
            T.running = was;
            if (was) T.endAt = Date.now() + T.total;
            afterChange(true);
        });
    }

    function jumpTo(i) {
        if (i === T.step && !T.running && T.remaining === T.total) return;
        silence();
        undoable(focusLabel(i) + " adımına geçildi", function () {
            creditPartial();
            T.step = i;
            T.running = false;
            T.total = T.remaining = durAt(i);
            afterChange(true);
        });
    }

    function resetCycle() {
        if (T.step === 0 && !T.running && T.remaining === durAt(0)) return;
        silence();
        undoable("Döngü başa alındı", function () {
            creditPartial();
            T.step = 0;
            T.running = false;
            T.total = T.remaining = durAt(0);
            afterChange(true);
        });
    }

    function focusLabel(i) {
        var m = modeAt(i);
        if (m === "focus") return focusNo(i) + ". odak";
        return MODE_NAME[m];
    }

    // Her durum değişikliğinden sonra
    function afterChange(structure) {
        if (structure) trackKey = "";
        save();
        schedulePending();
        updateAmbient();
        updateWake();
        render(true);
        scheduleAudioIdle();
    }

    // =====================================================
    // Görünüm
    // =====================================================
    var el = {
        body: document.body,
        time: $("time"),
        dialLabel: $("dialLabel"),
        dialSub: $("dialSub"),
        pill: $("phasePillText"),
        playIcon: $("playIcon"),
        playText: $("playText"),
        playBtn: $("playBtn"),
        ringFg: $("ringFg"),
        ringHead: $("ringHead"),
        track: $("track"),
        flowNext: $("flowNext"),
        flowHint: $("flowHint"),
        ft: $("focusTask"),
        ftTitle: $("focusTaskTitle"),
        ftCount: $("focusTaskCount")
    };
    var R = 138;
    var C = 2 * Math.PI * R;
    el.ringFg.style.strokeDasharray = C.toFixed(2);

    (function buildTicks() {
        var g = $("ticks");
        for (var i = 0; i < 60; i++) {
            var a = (i / 60) * Math.PI * 2 - Math.PI / 2;
            var major = i % 5 === 0;
            var r1 = major ? 151 : 153;
            var line = document.createElementNS("http://www.w3.org/2000/svg", "line");
            line.setAttribute("x1", (160 + Math.cos(a) * r1).toFixed(2));
            line.setAttribute("y1", (160 + Math.sin(a) * r1).toFixed(2));
            line.setAttribute("x2", (160 + Math.cos(a) * 158).toFixed(2));
            line.setAttribute("y2", (160 + Math.sin(a) * 158).toFixed(2));
            if (major) line.setAttribute("class", "major");
            g.appendChild(line);
        }
    })();

    function pad(n) {
        return (n < 10 ? "0" : "") + n;
    }
    function fmt(sec) {
        var m = Math.floor(sec / 60);
        return pad(m) + ":" + pad(sec % 60);
    }
    function clock(ts) {
        var d = new Date(ts);
        return pad(d.getHours()) + ":" + pad(d.getMinutes());
    }
    function minutesText(ms) {
        var m = Math.round(ms / 60000);
        if (m < 60) return m + " dk";
        return Math.floor(m / 60) + " sa " + (m % 60 ? (m % 60) + " dk" : "");
    }

    // DOM'a yalnızca değişen değeri yaz: aynı metni yeniden atamak da stil
    // hesabı, yerleşim ve boyama tetikler.
    function setText(node, s) {
        if (node.textContent !== s) node.textContent = s;
    }
    function setAttr(node, name, v) {
        if (node.getAttribute(name) !== v) node.setAttribute(name, v);
    }

    var lastKey = "";
    var trackKey = "";
    function render(force) {
        var now = Date.now();
        var rem = remainingMs();
        var m = mode();
        var sec = Math.ceil(rem / 1000);
        var paused = !T.running && rem < T.total;
        var key = [sec, T.step, T.running, T.total, Math.floor(now / 60000), db.active].join("|");
        if (!force && key === lastKey) return;
        lastKey = key;

        var txt = fmt(sec);
        ["focus", "short", "long"].forEach(function (x) {
            el.body.classList.toggle("m-" + x, x === m);
        });
        el.body.classList.toggle("running", T.running);
        el.body.classList.toggle("paused", paused);

        setText(el.time, txt);
        el.time.classList.toggle("long", sec >= 6000);
        setText(el.dialLabel, MODE_NAME[m]);
        setText(
            el.pill,
            m === "focus" ? "Odak " + focusNo(T.step) + "/" + S.interval : m === "short" ? "Kısa mola" : "Uzun mola · döngü tamam"
        );

        setText(
            el.dialSub,
            T.running
                ? "Bitiş saati " + clock(T.endAt)
                : paused
                ? "Duraklatıldı · devam edersen " + clock(now + rem)
                : "Şimdi başlarsan bitiş " + clock(now + rem)
        );

        var play = T.running ? "Duraklat" : paused ? "Devam et" : "Başlat";
        setAttr(el.playIcon, "href", T.running ? "#i-pause" : "#i-play");
        setText(el.playText, play);
        setAttr(el.playBtn, "aria-label", play);

        var title = T.running ? txt + " · " + MODE_NAME[m] : paused ? "⏸ " + txt + " · " + MODE_NAME[m] : "Pomodoro";
        if (document.title !== title) document.title = title;

        renderTrack();
        renderFocusTask();
        drawProgress();
        drawFavicon();
        renderPip();
    }

    function renderTrack() {
        var n = steps();
        var key = [n, T.step, S.focus, S.short, S.long].join(",");
        if (key !== trackKey) {
            trackKey = key;
            var html = "";
            for (var i = 0; i < n; i++) {
                var md = modeAt(i);
                var min = minutesAt(i);
                var cls = "seg " + md + (i < T.step ? " done" : "") + (i === T.step ? " current" : "");
                var label = md === "focus" ? String(focusNo(i)) : md === "long" ? "U" : "";
                html +=
                    '<li style="flex:' + Math.max(min, 3) + ' 1 0px"><button type="button" class="' + cls + '" data-step="' + i + '" title="' +
                    focusLabel(i) + " · " + min + ' dk" aria-label="' + focusLabel(i) + ", " + min + ' dakika"><b>' + label + "</b></button></li>";
            }
            el.track.innerHTML = html;
        }
        var next = (T.step + 1) % n;
        var nm = modeAt(next);
        var auto = nm === "focus" ? S.autoFocus : S.autoBreaks;
        setText(el.flowNext, "Sıradaki: " + MODE_NAME[nm] + " · " + minutesAt(next) + " dk" + (auto ? " · otomatik" : ""));
        var left = S.interval - focusNo(T.step) + (mode() === "focus" ? 1 : 0);
        setText(
            el.flowHint,
            mode() === "long"
                ? "Döngü tamamlandı, uzun moladasın."
                : left <= 0
                ? "Sıradaki mola uzun mola."
                : "Uzun molaya " + left + " odak var."
        );
    }

    function renderFocusTask() {
        var t = activeTask();
        el.ft.classList.toggle("has", !!t);
        setText(el.ftTitle, t ? t.title : db.tasks.length ? "Listeden bir görev seç" : "Bir görev ekle, pomodorolar ona yazılsın");
        setText(el.ftCount, t ? t.done + "/" + t.est + " 🍅" : "");
    }

    // Halka her karede değil, tik kaynağıyla (250 ms) çizilir ve yalnızca görünür
    // bir değişiklik (yarım pikselden fazla) olduğunda DOM'a yazılır. 25 dakikalık
    // odakta halka saniyede ~0,6 px ilerler; kare başına çizim GPU'yu boşuna yorar.
    var lastOffset = -1;
    var lastCur = null;
    var lastP = "";
    function drawProgress() {
        var rem = remainingMs();
        var frac = T.total > 0 ? Math.min(1, Math.max(0, rem / T.total)) : 1;
        var offset = Math.round(C * (1 - frac) * 2) / 2;
        if (offset !== lastOffset) {
            lastOffset = offset;
            el.ringFg.style.strokeDashoffset = offset.toFixed(1);
            var a = frac * Math.PI * 2 - Math.PI / 2;
            el.ringHead.setAttribute("cx", (160 + Math.cos(a) * R).toFixed(1));
            el.ringHead.setAttribute("cy", (160 + Math.sin(a) * R).toFixed(1));
            el.ringHead.style.opacity = frac > 0.002 ? 1 : 0;
        }
        var cur = el.track.querySelector(".seg.current");
        var p = (1 - frac).toFixed(3);
        if (cur && (cur !== lastCur || p !== lastP)) {
            lastCur = cur;
            lastP = p;
            cur.style.setProperty("--p", p);
        }
    }

    // ---------- Sekme simgesi: ilerleme halkası ----------
    var fav = $("favicon");
    var favCanvas = document.createElement("canvas");
    favCanvas.width = favCanvas.height = 64;
    var favKey = "";
    var MODE_HEX = { focus: "#ff7a6b", short: "#5eead4", long: "#a78bfa" };
    function drawFavicon() {
        var rem = remainingMs();
        var frac = T.total ? rem / T.total : 1;
        var k = [mode(), T.running, Math.round(frac * 48)].join();
        if (k === favKey) return;
        favKey = k;
        var g = favCanvas.getContext("2d");
        if (!g) return;
        g.clearRect(0, 0, 64, 64);
        g.beginPath();
        g.arc(32, 32, 30, 0, Math.PI * 2);
        g.fillStyle = "#0b0d12";
        g.fill();
        g.lineWidth = 8;
        g.lineCap = "round";
        g.beginPath();
        g.arc(32, 32, 22, 0, Math.PI * 2);
        g.strokeStyle = "rgba(255,255,255,0.16)";
        g.stroke();
        if (frac > 0.01) {
            g.beginPath();
            g.arc(32, 32, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
            g.strokeStyle = MODE_HEX[mode()];
            g.stroke();
        }
        if (!T.running) {
            g.fillStyle = "#fff";
            g.fillRect(25, 23, 5, 18);
            g.fillRect(34, 23, 5, 18);
        }
        try {
            fav.href = favCanvas.toDataURL("image/png");
        } catch (e) {}
    }

    // ---------- Mini pencere (Document Picture-in-Picture) ----------
    var pip = null;
    var pipBtn = $("pipBtn");
    var PIP_CSS =
        "*{box-sizing:border-box}html,body{margin:0;height:100%}" +
        "body{background:#0b0d12;color:#eceef3;font:14px ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;display:grid;place-items:center;--m:#ff7a6b}" +
        "body[data-m=short]{--m:#5eead4}body[data-m=long]{--m:#a78bfa}" +
        ".w{width:100%;padding:14px 16px;text-align:center}" +
        ".l{font:600 11px ui-monospace,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--m)}" +
        ".t{font:500 54px ui-monospace,Consolas,monospace;letter-spacing:-.04em;line-height:1.1;font-variant-numeric:tabular-nums}" +
        ".bar{height:5px;border-radius:5px;background:rgba(255,255,255,.1);overflow:hidden;margin:8px 0 12px}" +
        ".bar i{display:block;height:100%;background:var(--m)}" +
        ".b{display:flex;gap:8px;justify-content:center}" +
        "button{height:34px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:inherit;font:600 13px inherit;cursor:pointer}" +
        "button.p{background:var(--m);border-color:transparent;color:#12070a}";

    function togglePip() {
        if (pip) {
            pip.close();
            return;
        }
        window.documentPictureInPicture.requestWindow({ width: 260, height: 190 }).then(function (w) {
            pip = w;
            var d = w.document;
            var st = d.createElement("style");
            st.textContent = PIP_CSS;
            d.head.appendChild(st);
            d.title = "Pomodoro";
            d.body.innerHTML =
                '<div class="w"><div class="l" id="pl"></div><div class="t" id="pt"></div><div class="bar"><i id="pb"></i></div>' +
                '<div class="b"><button id="pr" title="Sıfırla">↺</button><button class="p" id="pp"></button><button id="ps" title="Sonraki">⏭</button></div></div>';
            d.getElementById("pp").onclick = toggle;
            d.getElementById("pr").onclick = resetPeriod;
            d.getElementById("ps").onclick = skip;
            w.addEventListener("pagehide", function () {
                pip = null;
                pipBtn.classList.remove("on");
            });
            pipBtn.classList.add("on");
            renderPip();
        }, function () {});
    }

    function renderPip() {
        if (!pip) return;
        var d = pip.document;
        var rem = remainingMs();
        setAttr(d.body, "data-m", mode());
        setText(d.getElementById("pl"), MODE_NAME[mode()] + (mode() === "focus" ? " " + focusNo(T.step) + "/" + S.interval : ""));
        setText(d.getElementById("pt"), fmt(Math.ceil(rem / 1000)));
        d.getElementById("pb").style.width = (T.total ? (1 - rem / T.total) * 100 : 0).toFixed(1) + "%";
        setText(d.getElementById("pp"), T.running ? "Duraklat" : "Başlat");
    }

    // ---------- Görevler ----------
    var taskList = $("taskList");
    var taskInput = $("taskInput");

    function esc(s) {
        return s.replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }

    function renderTasks() {
        var html = "";
        db.tasks.forEach(function (t) {
            html +=
                '<li class="task' + (t.complete ? " done" : "") + (t.id === db.active ? " active" : "") + '" data-id="' + t.id + '">' +
                '<button type="button" class="task-check" data-act="check" aria-label="' + (t.complete ? "Tamamlanmadı olarak işaretle" : "Tamamlandı olarak işaretle") +
                '"><svg><use href="#i-check" /></svg></button>' +
                '<span class="task-title" title="Düzenlemek için çift tıkla">' + esc(t.title) + "</span>" +
                '<span class="task-pomos">' + t.done + "/" + t.est + "</span>" +
                '<button type="button" class="task-del" data-act="del" aria-label="Görevi sil"><svg><use href="#i-x" /></svg></button></li>';
        });
        taskList.innerHTML = html;
        renderTaskMeta();
    }

    // Saate bağlı tek kısım tahmini bitiş; dakikada bir yalnızca bu yenilenir.
    // (Listeyi yeniden kurmak, o sırada düzenlenen görev başlığını da silerdi.)
    function renderTaskMeta() {
        var open = db.tasks.filter(function (t) {
            return !t.complete;
        });
        setText($("tasksMeta"), db.tasks.length ? open.length + " açık · " + (db.tasks.length - open.length) + " bitti" : "0 görev");
        var left = open.reduce(function (s, t) {
            return s + Math.max(0, t.est - t.done);
        }, 0);
        $("tasksFoot").hidden = !db.tasks.length;
        if (left > 0) {
            var mins = left * S.focus + (left - 1) * S.short + Math.floor((left - 1) / S.interval) * (S.long - S.short);
            setText($("tasksEta"), "Kalan " + left + " 🍅 · tahmini bitiş " + clock(Date.now() + mins * 60000));
        } else {
            setText($("tasksEta"), open.length ? "Tahminler doldu" : "Hepsi bitti 🎉");
        }
        renderFocusTask();
    }

    function tasksChanged() {
        save();
        renderTasks();
    }

    $("taskForm").addEventListener("submit", function (e) {
        e.preventDefault();
        var title = taskInput.value.trim();
        if (!title) return;
        var t = { id: uid(), title: title.slice(0, 120), est: clampInt($("taskEst").value, 1, 99, 1), done: 0, complete: false };
        db.tasks.push(t);
        if (!activeTask()) db.active = t.id;
        taskInput.value = "";
        tasksChanged();
    });

    taskList.addEventListener("click", function (e) {
        var li = e.target.closest(".task");
        if (!li) return;
        var id = li.getAttribute("data-id");
        var t = db.tasks.filter(function (x) {
            return x.id === id;
        })[0];
        if (!t) return;
        var act = e.target.closest("[data-act]");
        act = act && act.getAttribute("data-act");
        if (act === "del") {
            undoable("Görev silindi", function () {
                db.tasks = db.tasks.filter(function (x) {
                    return x.id !== id;
                });
                if (db.active === id) db.active = null;
                tasksChanged();
            });
            return;
        }
        if (act === "check") {
            t.complete = !t.complete;
            if (t.complete && db.active === id) {
                var nextOpen = db.tasks.filter(function (x) {
                    return !x.complete;
                })[0];
                db.active = nextOpen ? nextOpen.id : null;
            }
            tasksChanged();
            return;
        }
        if (e.target.closest('[contenteditable="true"]')) return;
        db.active = db.active === id ? null : id;
        if (t.complete && db.active === id) t.complete = false;
        tasksChanged();
    });

    taskList.addEventListener("dblclick", function (e) {
        var span = e.target.closest(".task-title");
        if (!span) return;
        var li = span.closest(".task");
        var id = li.getAttribute("data-id");
        var original = span.textContent;
        span.setAttribute("contenteditable", "true");
        span.focus();
        var range = document.createRange();
        range.selectNodeContents(span);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        function finish(keep) {
            span.removeEventListener("blur", onBlur);
            span.removeEventListener("keydown", onKey);
            var v = span.textContent.replace(/\s+/g, " ").trim().slice(0, 120);
            db.tasks.forEach(function (t) {
                if (t.id === id && keep && v) t.title = v;
            });
            if (!keep || !v) span.textContent = original;
            tasksChanged();
        }
        function onBlur() {
            finish(true);
        }
        function onKey(ev) {
            if (ev.key === "Enter") {
                ev.preventDefault();
                finish(true);
            } else if (ev.key === "Escape") {
                ev.preventDefault();
                finish(false);
            }
        }
        span.addEventListener("blur", onBlur);
        span.addEventListener("keydown", onKey);
    });

    $("clearDoneBtn").addEventListener("click", function () {
        if (!db.tasks.some(function (t) { return t.complete; })) return;
        undoable("Biten görevler temizlendi", function () {
            db.tasks = db.tasks.filter(function (t) {
                return !t.complete;
            });
            tasksChanged();
        });
    });

    el.ft.addEventListener("click", function () {
        var t = activeTask();
        if (t) {
            var li = taskList.querySelector('[data-id="' + t.id + '"]');
            if (li) li.scrollIntoView({ block: "nearest", behavior: "smooth" });
            if (li && window.matchMedia("(max-width: 900px)").matches) li.scrollIntoView({ block: "center", behavior: "smooth" });
        } else {
            taskInput.focus();
        }
    });

    // ---------- İstatistik ----------
    function renderStats() {
        var now = Date.now();
        var today = db.days[dayKey(now)] || { f: 0, p: 0 };
        $("todayPomos").textContent = today.p;
        $("todayGoal").textContent = "/" + S.goal;
        $("todayFocus").textContent = minutesText(today.f);
        var pct = Math.min(1, today.p / S.goal);
        $("goalFill").style.width = (pct * 100).toFixed(1) + "%";
        $("goalFill").parentNode.classList.toggle("met", today.p >= S.goal);

        // Seri: bugün (ya da henüz başlamadıysan dün) geriye doğru aralıksız günler
        var streak = 0;
        var d = new Date();
        if (!(db.days[dayKey(d.getTime())] || {}).p) d.setDate(d.getDate() - 1);
        while ((db.days[dayKey(d.getTime())] || {}).p > 0 && streak < 3650) {
            streak++;
            d.setDate(d.getDate() - 1);
        }
        $("streakText").textContent = "Seri: " + streak + " gün";

        var week = [];
        var max = 1;
        for (var i = 6; i >= 0; i--) {
            var x = new Date();
            x.setDate(x.getDate() - i);
            var rec = db.days[dayKey(x.getTime())] || { f: 0, p: 0 };
            week.push({ name: DAY_NAMES[x.getDay()], rec: rec, today: i === 0 });
            if (rec.f > max) max = rec.f;
        }
        $("week").innerHTML = week
            .map(function (w) {
                var h = w.rec.f > 0 ? Math.max(6, (w.rec.f / max) * 100) : 0;
                return (
                    '<div class="day' + (w.rec.f > 0 ? " has" : "") + (w.today ? " today" : "") + '" title="' + w.name + ": " + minutesText(w.rec.f) + ", " +
                    w.rec.p + ' pomodoro"><div class="day-bar" style="height:' + h.toFixed(1) + '%"></div><span>' + w.name + "</span></div>"
                );
            })
            .join("");
    }

    // ---------- Bildirim baloncuğu ----------
    var toastEl = $("toast");
    var toastText = $("toastText");
    var toastAction = $("toastAction");
    var toastTimer = null;
    var toastUndo = null;
    function toast(text, undo) {
        toastText.textContent = text;
        toastUndo = undo || null;
        toastAction.hidden = !undo;
        toastEl.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () {
            toastEl.classList.remove("show");
            toastUndo = null;
        }, undo ? 6000 : 4500);
    }
    toastAction.addEventListener("click", function () {
        var u = toastUndo;
        toastUndo = null;
        toastEl.classList.remove("show");
        if (u) u();
    });

    // =====================================================
    // Ayarlar
    // =====================================================
    var dlg = $("settings");
    var F = {
        focus: $("sFocus"),
        short: $("sShort"),
        long: $("sLong"),
        goal: $("sGoal"),
        autoBreaks: $("sAutoBreak"),
        autoFocus: $("sAutoFocus"),
        wake: $("sWake"),
        sound: $("sSound"),
        volume: $("sVolume"),
        notify: $("sNotify")
    };
    var formInterval = 4;

    function setIntervalUi(n) {
        formInterval = clampInt(n, 1, 12, 4);
        $("intVal").textContent = formInterval;
        $("intervalHelp").textContent =
            formInterval === 1 ? "Her odaktan sonra uzun mola gelir (kısa mola hiç yok)." : formInterval + " odaktan sonra uzun mola gelir; aralarda kısa mola.";
        markPreset();
    }

    function markPreset() {
        var v = [F.focus.value, F.short.value, F.long.value, formInterval].join(",");
        document.querySelectorAll("#presets button").forEach(function (b) {
            b.classList.toggle("on", b.getAttribute("data-p") === v);
        });
    }

    function openSettings() {
        F.focus.value = S.focus;
        F.short.value = S.short;
        F.long.value = S.long;
        F.goal.value = S.goal;
        F.autoBreaks.checked = S.autoBreaks;
        F.autoFocus.checked = S.autoFocus;
        F.wake.checked = S.wake;
        F.wake.disabled = !("wakeLock" in navigator);
        F.sound.value = S.sound;
        F.volume.value = S.volume;
        F.notify.checked = S.notify && "Notification" in window && Notification.permission === "granted";
        F.notify.disabled = !("Notification" in window);
        setIntervalUi(S.interval);
        if (typeof dlg.showModal === "function") dlg.showModal();
        else dlg.setAttribute("open", "");
    }

    function closeSettings(value) {
        if (typeof dlg.close === "function") dlg.close(value);
        else dlg.removeAttribute("open");
    }

    function applySettings() {
        var oldMode = mode();
        var untouched = !T.running && T.remaining === T.total;
        var next = cleanSettings({
            focus: F.focus.value,
            short: F.short.value,
            long: F.long.value,
            interval: formInterval,
            goal: F.goal.value,
            autoBreaks: F.autoBreaks.checked,
            autoFocus: F.autoFocus.checked,
            wake: F.wake.checked,
            sound: F.sound.value,
            volume: F.volume.value,
            notify: F.notify.checked
        });
        db.settings = S = next;

        // Adım sayısı değiştiyse bulunduğun yeri koru
        var n = steps();
        if (oldMode === "long") T.step = n - 1;
        else if (T.step >= n - 1) T.step = oldMode === "focus" ? n - 2 : Math.max(1, n - 3);
        if (modeAt(T.step) !== oldMode && oldMode === "short" && n > 2) T.step = n - 3;
        T.step = clampInt(T.step, 0, n - 1, 0);

        // Başlamamış süre yeni ayara uyar; süren süre olduğu gibi devam eder
        if (untouched) T.total = T.remaining = durAt(T.step);
        afterChange(true);
        renderTasks();
        renderStats();
        toast("Ayarlar kaydedildi");
    }

    $("settingsBtn").addEventListener("click", openSettings);
    $("intMinus").addEventListener("click", function () {
        setIntervalUi(formInterval - 1);
    });
    $("intPlus").addEventListener("click", function () {
        setIntervalUi(formInterval + 1);
    });
    [F.focus, F.short, F.long].forEach(function (i) {
        i.addEventListener("input", markPreset);
    });
    document.querySelectorAll("#presets button").forEach(function (b) {
        b.addEventListener("click", function () {
            var p = b.getAttribute("data-p").split(",");
            F.focus.value = p[0];
            F.short.value = p[1];
            F.long.value = p[2];
            setIntervalUi(p[3]);
        });
    });
    document.querySelectorAll("[data-close]").forEach(function (b) {
        b.addEventListener("click", function () {
            closeSettings("cancel");
        });
    });
    $("settingsForm").addEventListener("submit", function (e) {
        e.preventDefault();
        closeSettings("save");
        applySettings();
    });
    dlg.addEventListener("click", function (e) {
        if (e.target === dlg) closeSettings("cancel");
    });
    F.notify.addEventListener("change", function () {
        if (!F.notify.checked || !("Notification" in window) || Notification.permission === "granted") return;
        Notification.requestPermission().then(function (p) {
            F.notify.checked = p === "granted";
            if (p !== "granted") toast("Bildirim izni verilmedi");
        });
    });
    $("testSoundBtn").addEventListener("click", function () {
        var c = ensureCtx();
        if (!c) return;
        silence();
        var go = function () {
            ring(buildAlarm(c.currentTime + 0.05, F.sound.value, clampNum(F.volume.value, 0, 1, 0.6)));
        };
        if (c.state === "running") go();
        else c.resume().then(go, function () {});
    });
    $("wipeStatsBtn").addEventListener("click", function () {
        if (!confirm("Tüm günlerin odak istatistikleri silinsin mi? Görevlerin kalır.")) return;
        var snap = snapshot();
        db.days = {};
        save();
        renderStats();
        closeSettings("cancel");
        toast("İstatistikler sıfırlandı", function () {
            restore(snap);
        });
    });

    // =====================================================
    // Ortam sesi arayüzü
    // =====================================================
    function renderAmbientUi() {
        document.querySelectorAll("#ambChips button").forEach(function (b) {
            b.setAttribute("aria-checked", b.getAttribute("data-amb") === db.amb.kind ? "true" : "false");
        });
        $("ambVol").value = db.amb.vol;
        $("ambFocusOnly").checked = db.amb.focusOnly;
    }
    document.querySelectorAll("#ambChips button").forEach(function (b) {
        b.addEventListener("click", function () {
            ensureCtx();
            db.amb.kind = b.getAttribute("data-amb");
            save();
            renderAmbientUi();
            updateAmbient();
        });
    });
    $("ambVol").addEventListener("input", function () {
        db.amb.vol = clampNum(this.value, 0, 1, 0.45);
        setAmbientVolume();
        save();
    });
    $("ambFocusOnly").addEventListener("change", function () {
        db.amb.focusOnly = this.checked;
        save();
        updateAmbient();
    });

    // =====================================================
    // Odak modu
    // =====================================================
    var zenBtn = $("zenBtn");
    function setZen(on) {
        document.body.classList.toggle("zen", on);
        zenBtn.classList.toggle("on", on);
        zenBtn.setAttribute("aria-pressed", on ? "true" : "false");
        var de = document.documentElement;
        try {
            if (on && de.requestFullscreen && !document.fullscreenElement && window.matchMedia("(min-width: 900px)").matches) {
                de.requestFullscreen().catch(function () {});
            } else if (!on && document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(function () {});
            }
        } catch (e) {}
        window.scrollTo(0, 0);
    }
    zenBtn.addEventListener("click", function () {
        setZen(!document.body.classList.contains("zen"));
    });
    document.addEventListener("fullscreenchange", function () {
        if (!document.fullscreenElement && document.body.classList.contains("zen")) setZen(false);
    });

    // =====================================================
    // Olaylar
    // =====================================================
    el.playBtn.addEventListener("click", toggle);
    $("resetBtn").addEventListener("click", resetPeriod);
    $("skipBtn").addEventListener("click", skip);
    $("plusBtn").addEventListener("click", function () {
        addTime(60000);
    });
    $("plus5Btn").addEventListener("click", function () {
        addTime(300000);
    });
    $("minusBtn").addEventListener("click", function () {
        addTime(-60000);
    });
    $("cycleResetBtn").addEventListener("click", resetCycle);
    el.track.addEventListener("click", function (e) {
        var b = e.target.closest(".seg");
        if (b) jumpTo(parseInt(b.getAttribute("data-step"), 10));
    });

    if ("documentPictureInPicture" in window) {
        pipBtn.hidden = false;
        pipBtn.addEventListener("click", togglePip);
    }

    document.addEventListener("keydown", function (e) {
        if (dlg.open || e.ctrlKey || e.metaKey || e.altKey) return;
        var t = e.target;
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) {
            if (e.key === "Escape" && t.blur) t.blur();
            return;
        }
        var k = e.key.toLowerCase();
        if (e.code === "Space" || k === " ") {
            if (t && t.tagName === "BUTTON") return; // butonun kendi tıklaması çalışsın
            e.preventDefault();
            toggle();
        } else if (k === "s") skip();
        else if (k === "r") resetPeriod();
        else if (k === "f") setZen(!document.body.classList.contains("zen"));
        else if (k === "m" && !pipBtn.hidden) togglePip();
        else if (k === "n") {
            e.preventDefault();
            if (document.body.classList.contains("zen")) setZen(false);
            taskInput.focus();
        } else if (k === "escape" && document.body.classList.contains("zen")) setZen(false);
    });

    // Tarayıcılar sesi ancak bir dokunuştan sonra açar. Yalnızca sayaç
    // (ör. sayfa yenilendikten sonra) kendiliğinden sürüyorsa gerekir; başlatma ve
    // ses deneme düğmeleri ses motorunu kendileri açar.
    function unlockAudio() {
        if (!T.running) return;
        var c = ensureCtx();
        if (c && c.state === "running") onAudioReady();
    }
    document.addEventListener("pointerdown", unlockAudio, true);
    document.addEventListener("keydown", unlockAudio, true);

    // ---------- Tik kaynağı ----------
    function startTicker() {
        try {
            var src = "var t=null;onmessage=function(e){clearInterval(t);if(e.data==='start'){t=setInterval(function(){postMessage(0)},250);}};";
            var url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
            var w = new Worker(url);
            w.onmessage = tick;
            w.postMessage("start");
        } catch (e) {
            setInterval(tick, 250);
        }
        document.addEventListener("visibilitychange", function () {
            tick();
            updateWake();
            if (document.visibilityState === "visible" && T.running && ctx && ctx.state === "suspended") ctx.resume().then(onAudioReady, function () {});
        });
        window.addEventListener("focus", tick);
        window.addEventListener("pageshow", tick);
    }

    // Gün değişince istatistikleri tazele
    var lastDay = dayKey(Date.now());
    setInterval(function () {
        var k = dayKey(Date.now());
        if (k !== lastDay) {
            lastDay = k;
            renderStats();
        }
        renderTaskMeta();
    }, 60000);

    // =====================================================
    // Başlangıç
    // =====================================================
    db = load();
    S = db.settings;
    T = db.timer;
    cleanTimer();

    // Sayfa uzun süre kapalı kaldıysa (1 saatten eski bitiş): biten süreyi say, zinciri durdur
    var resumed = T.running;
    if (T.running && Date.now() - T.endAt > HOUR) {
        completeCurrent(T.endAt);
        T.running = false;
        T.remaining = T.total;
        resumed = false;
    }
    save();
    renderAmbientUi();
    renderTasks();
    renderStats();
    tick();
    render(true);
    startTicker();
    if (T.running && resumed) $("audioHint").hidden = false;

    // Bir pomodoro bitince istatistik/görev görünümünü de tazele
    var _afterChange = afterChange;
    afterChange = function (structure) {
        _afterChange(structure);
        renderStats();
        renderTasks();
    };

    window.addEventListener("pagehide", save);

    // Teşhis için (konsoldan okunur)
    window.__pomodoro = {
        get state() {
            return T;
        },
        get settings() {
            return S;
        },
        get data() {
            return db;
        },
        steps: steps,
        modeAt: modeAt,
        tick: tick,
        debug: function () {
            return {
                audio: ctx ? ctx.state : "none",
                alarmInSec: pending && ctx ? +(pending.at - ctx.currentTime).toFixed(2) : null,
                timerInSec: T.running ? +((T.endAt - Date.now()) / 1000).toFixed(2) : null,
                ringing: ringing.length,
                ambient: amb ? amb.kind : null
            };
        }
    };
})();
