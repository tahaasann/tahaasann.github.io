/* =========================================================
   10 Parmak — Türkçe Q klavye kursu
   - Kurs: 18 aşama, her aşamada tanıtım + 3 kısa tur
   - Uyarlanır: her tuşun hızı ve hata oranı ölçülür; zayıf tuşlar
     metne daha sık girer
   - Hayalet imleç: hedef hızda ilerler, onu geçmeye çalışırsın
   - Her şey bu tarayıcıda (localStorage) saklanır
   ========================================================= */
(function () {
    "use strict";

    const D = window.KLAVYE_DATA;
    const STAGES = D.STAGES;
    const WORDS = D.WORDS;
    const PROVERBS = D.PROVERBS;
    const STORE = "klavye.v1";
    const DRILL_NAMES = ["Isınma", "Karışık", "Kelimeler"];
    const SHIFT_STAGE = STAGES.findIndex((s) => s.shift);
    const $ = (id) => document.getElementById(id);
    const tr = "tr-TR";
    const up = (s) => s.toLocaleUpperCase(tr);
    const low = (s) => s.toLocaleLowerCase(tr);

    // =====================================================
    // Türkçe Q düzeni
    // =====================================================
    const FINGER_NAME = { 5: "serçe", 4: "yüzük", 3: "orta", 2: "işaret", 1: "baş" };
    const K = (code, ch, sh, hand, f, w) => ({ code, ch, sh, hand, f, w: w || 1 });
    const M = (code, label, w) => ({ code, label, w, mod: true });
    const ROWS = [
        [
            K("Backquote", '"', "é", "L", 5), K("Digit1", "1", "!", "L", 5), K("Digit2", "2", "'", "L", 4), K("Digit3", "3", "^", "L", 3),
            K("Digit4", "4", "+", "L", 2), K("Digit5", "5", "%", "L", 2), K("Digit6", "6", "&", "R", 2), K("Digit7", "7", "/", "R", 2),
            K("Digit8", "8", "(", "R", 3), K("Digit9", "9", ")", "R", 4), K("Digit0", "0", "=", "R", 5), K("Minus", "*", "?", "R", 5),
            K("Equal", "-", "_", "R", 5), M("Backspace", "⌫", 2)
        ],
        [
            M("Tab", "Tab", 1.5), K("KeyQ", "q", "Q", "L", 5), K("KeyW", "w", "W", "L", 4), K("KeyE", "e", "E", "L", 3), K("KeyR", "r", "R", "L", 2),
            K("KeyT", "t", "T", "L", 2), K("KeyY", "y", "Y", "R", 2), K("KeyU", "u", "U", "R", 2), K("KeyI", "ı", "I", "R", 3),
            K("KeyO", "o", "O", "R", 4), K("KeyP", "p", "P", "R", 5), K("BracketLeft", "ğ", "Ğ", "R", 5), K("BracketRight", "ü", "Ü", "R", 5),
            M("Enter", "Enter", 1.5)
        ],
        [
            M("CapsLock", "Caps", 1.75), K("KeyA", "a", "A", "L", 5), K("KeyS", "s", "S", "L", 4), K("KeyD", "d", "D", "L", 3),
            K("KeyF", "f", "F", "L", 2), K("KeyG", "g", "G", "L", 2), K("KeyH", "h", "H", "R", 2), K("KeyJ", "j", "J", "R", 2),
            K("KeyK", "k", "K", "R", 3), K("KeyL", "l", "L", "R", 4), K("Semicolon", "ş", "Ş", "R", 5), K("Quote", "i", "İ", "R", 5),
            K("Backslash", ",", ";", "R", 5), M("Enter2", "", 1.25)
        ],
        [
            M("ShiftLeft", "Shift", 1.25), K("IntlBackslash", "<", ">", "L", 5), K("KeyZ", "z", "Z", "L", 5), K("KeyX", "x", "X", "L", 4),
            K("KeyC", "c", "C", "L", 3), K("KeyV", "v", "V", "L", 2), K("KeyB", "b", "B", "L", 2), K("KeyN", "n", "N", "R", 2),
            K("KeyM", "m", "M", "R", 2), K("Comma", "ö", "Ö", "R", 3), K("Period", "ç", "Ç", "R", 4), K("Slash", ".", ":", "R", 5),
            M("ShiftRight", "Shift", 2.75)
        ],
        [
            M("ControlLeft", "Ctrl", 1.25), M("MetaLeft", "", 1.25), M("AltLeft", "Alt", 1.25), K("Space", " ", null, "T", 1, 6.25),
            M("AltRight", "AltGr", 1.25), M("MetaRight", "", 1.25), M("ContextMenu", "", 1.25), M("ControlRight", "Ctrl", 1.25)
        ]
    ];

    const CHAR = {}; // karakter -> { key, shift }
    ROWS.forEach((row) =>
        row.forEach((k) => {
            if (k.mod) return;
            CHAR[k.ch] = { key: k, shift: false };
            if (k.sh) CHAR[k.sh] = { key: k, shift: true };
        })
    );

    function fingerOf(ch) {
        const m = CHAR[ch];
        if (!m) return null;
        const k = m.key;
        if (k.hand === "T") return { name: "Başparmak", f: 1 };
        const side = k.hand === "L" ? "Sol" : "Sağ";
        return { name: side + " " + FINGER_NAME[k.f] + " parmak", f: k.f, hand: k.hand };
    }

    function keyLabel(ch) {
        if (ch === " ") return "boşluk";
        if (ch === ",") return "virgül";
        if (ch === ".") return "nokta";
        return up(ch);
    }

    // =====================================================
    // Veri
    // =====================================================
    const DEFAULT = () => ({
        v: 1,
        stage: 0,
        drill: 0,
        stars: {},
        stageBest: {},
        keys: {},
        sessions: [],
        days: {},
        xp: 0,
        best: { sprint30: 0, sprint60: 0 },
        badges: {},
        ghostWins: 0,
        prefs: { ghost: true, blind: false, sound: true, goal: 10 }
    });

    function load() {
        let s = null;
        try {
            s = JSON.parse(localStorage.getItem(STORE));
        } catch (e) {}
        const d = DEFAULT();
        if (!s || typeof s !== "object") return d;
        Object.keys(d).forEach((k) => {
            if (s[k] !== undefined) d[k] = s[k];
        });
        d.prefs = Object.assign(DEFAULT().prefs, s.prefs || {});
        d.best = Object.assign(DEFAULT().best, s.best || {});
        d.stage = Math.max(0, Math.min(STAGES.length, d.stage | 0));
        d.drill = Math.max(0, Math.min(2, d.drill | 0));
        if (!Array.isArray(d.sessions)) d.sessions = [];
        return d;
    }

    let S = load();

    function save() {
        try {
            localStorage.setItem(STORE, JSON.stringify(S));
        } catch (e) {}
    }

    const pad = (n) => (n < 10 ? "0" : "") + n;
    function dayKey(ts) {
        const d = new Date(ts);
        return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    }

    // =====================================================
    // Yardımcılar
    // =====================================================
    const rnd = (n) => Math.floor(Math.random() * n);
    const pick = (a) => a[rnd(a.length)];
    function wpick(items, weight) {
        let sum = 0;
        const ws = items.map((it) => {
            const w = Math.max(0, weight(it));
            sum += w;
            return w;
        });
        if (sum <= 0) return pick(items);
        let r = Math.random() * sum;
        for (let i = 0; i < items.length; i++) {
            r -= ws[i];
            if (r <= 0) return items[i];
        }
        return items[items.length - 1];
    }
    const VOWELS = "aeıioöuü";
    const isVowel = (c) => VOWELS.indexOf(c) >= 0;
    const isLetter = (c) => /[a-zçğıöşü]/.test(c);
    const cap = (w) => up(w.charAt(0)) + w.slice(1);

    // =====================================================
    // Harf kümeleri ve kelime havuzları
    // =====================================================
    function setFor(stageIdx) {
        const idx = Math.min(stageIdx, STAGES.length - 1);
        const letters = [];
        let punct = "";
        let shift = false;
        let digits = false;
        for (let i = 0; i <= idx; i++) {
            const st = STAGES[i];
            if (st.shift) shift = true;
            for (const c of st.keys) {
                if (isLetter(c)) letters.push(c);
                else if (/[0-9]/.test(c)) digits = true;
                else punct += c;
            }
        }
        return { letters, punct, shift, digits, key: letters.join("") };
    }

    const poolCache = {};
    function poolFor(letters) {
        const key = letters.join("");
        if (poolCache[key]) return poolCache[key];
        const ok = {};
        letters.forEach((c) => (ok[c] = 1));
        const pool = WORDS.filter((w) => {
            for (const c of w) if (!ok[c]) return false;
            return true;
        });
        poolCache[key] = pool;
        return pool;
    }

    // Türkçe harf sıklığı (%); uydurma kelimeler gerçek dile benzesin diye
    const FREQ = {
        a: 11.9, e: 8.9, i: 8.6, n: 7.2, r: 6.7, l: 5.9, ı: 5.1, k: 4.7, d: 4.7, m: 3.7, y: 3.3, u: 3.2, t: 3.0, s: 3.0,
        b: 2.8, o: 2.5, ü: 1.9, ş: 1.8, z: 1.5, g: 1.3, ç: 1.2, h: 1.2, ğ: 1.1, v: 1.0, c: 1.0, p: 0.9, ö: 0.8, f: 0.5
    };
    const fw = (c) => Math.max(0.45, Math.sqrt(FREQ[c] || 0.2));

    // Telaffuz edilebilir uydurma kelime (açılmış harflerle)
    function pseudo(letters, weight) {
        const V = letters.filter(isVowel);
        const C = letters.filter((c) => !isVowel(c));
        const w = (c) => fw(c) * (weight ? weight(c) : 1);
        if (!V.length || !C.length) {
            let s = "";
            const n = 2 + rnd(3);
            for (let i = 0; i < n; i++) s += wpick(letters, w);
            return s;
        }
        const syl = wpick([1, 2, 3], (n) => [0, 0.3, 0.5, 0.2][n]);
        let s = "";
        for (let i = 0; i < syl; i++) {
            const pat = i === 0 ? wpick(["CV", "CVC", "VC", "V"], (p) => ({ CV: 4, CVC: 3, VC: 2, V: 0.6 }[p])) : wpick(["CV", "CVC"], (p) => (p === "CV" ? 3 : 2));
            for (const t of pat) s += wpick(t === "V" ? V : C, w);
        }
        return s.length < 2 ? s + wpick(C, w) : s;
    }

    function fillTo(target, nextItem) {
        const out = [];
        let len = 0;
        let last = "";
        let guard = 0;
        while (len < target && guard++ < 500) {
            let it = nextItem(out.length);
            if (it === last && guard < 400) continue;
            last = it;
            out.push(it);
            len += it.length + 1;
        }
        return out.join(" ");
    }

    // Noktalama ve büyük harf: açıksa metni cümlelere böl
    function dress(words, set, rate) {
        if (!set.punct && !set.shift) return words.join(" ");
        const out = [];
        let startSentence = true;
        for (let i = 0; i < words.length; i++) {
            let w = words[i];
            if (set.shift && startSentence) w = cap(w);
            startSentence = false;
            const last = i === words.length - 1;
            if (set.punct.indexOf(".") >= 0 && (last || Math.random() < rate * 0.6)) {
                w += ".";
                startSentence = true;
            } else if (!last && set.punct.indexOf(",") >= 0 && Math.random() < rate) {
                w += ",";
            }
            out.push(w);
        }
        return out.join(" ");
    }

    // =====================================================
    // Kurs turları
    // =====================================================
    function stageTarget(i) {
        return Math.round(10 + i * 1.5);
    }

    function genCourse(stageIdx, drillIdx) {
        const st = STAGES[stageIdx];
        const set = setFor(stageIdx);
        const newKeys = Array.from(st.keys);
        const newLetters = newKeys.filter(isLetter);
        const known = set.letters.filter((c) => newLetters.indexOf(c) < 0);
        const weight = (c) => (newLetters.indexOf(c) >= 0 ? 4 : 1);
        const pool = poolFor(set.letters);

        // Rakamlar
        if (set.digits && /[0-9]/.test(st.keys)) {
            const nouns = poolFor(setFor(SHIFT_STAGE).letters).filter((w) => w.length <= 7);
            const num = () => {
                const r = Math.random();
                if (r < 0.35) return String(1 + rnd(9));
                if (r < 0.7) return String(10 + rnd(90));
                if (r < 0.85) return String(100 + rnd(900));
                return String(1900 + rnd(130));
            };
            if (drillIdx === 0) {
                const digs = "1234567890".split("");
                return fillTo(48, () => {
                    const a = pick(digs);
                    return Math.random() < 0.5 ? a + a : a + pick(digs) + (Math.random() < 0.4 ? pick(digs) : "");
                });
            }
            if (drillIdx === 1) return fillTo(64, () => num());
            const parts = [];
            while (parts.join(" ").length < 80) parts.push(num() + " " + pick(nouns));
            return dress(parts.join(" ").split(" "), { punct: ",.", shift: true }, 0.25);
        }

        // Büyük harf ve nokta
        if (st.shift) {
            const short = pool.filter((w) => w.length <= 6);
            if (drillIdx === 0) return fillTo(52, () => cap(pick(short)) + ".");
            if (drillIdx === 1) {
                const ws = [];
                while (ws.join(" ").length < 70) ws.push(pick(pool));
                return dress(ws, set, 0.3);
            }
            const fit = PROVERBS.filter((p) => Array.from(low(p)).every((c) => set.letters.indexOf(c) >= 0 || " ,.".indexOf(c) >= 0));
            const chosen = [];
            const src = fit.slice();
            while (chosen.join(" ").length < 85 && src.length) chosen.push(src.splice(rnd(src.length), 1)[0]);
            return chosen.join(" ");
        }

        // Harf aşamaları
        if (drillIdx === 0) {
            const syll = set.letters.some(isVowel);
            return fillTo(46, () => {
                const k = pick(newKeys);
                const r = Math.random();
                if (!isLetter(k)) {
                    // noktalama: kısa kelimeye ekle
                    return (pool.length ? pick(pool.filter((w) => w.length <= 5)) || pick(pool) : pseudo(set.letters)) + k;
                }
                if (r < 0.22) return k + k + k;
                if (r < 0.42 && newLetters.length > 1) {
                    const o = pick(newLetters.filter((c) => c !== k));
                    return Math.random() < 0.5 ? k + o + k : o + k;
                }
                if (r < 0.7 && known.length) {
                    const h = pick(known.slice(-6));
                    return Math.random() < 0.5 ? k + h : h + k + (Math.random() < 0.4 ? h : "");
                }
                if (syll) {
                    const V = set.letters.filter(isVowel);
                    const C = set.letters.filter((c) => !isVowel(c));
                    if (isVowel(k) && C.length) return pick(C) + k + (Math.random() < 0.5 ? pick(C) : "");
                    if (!isVowel(k) && V.length) return k + pick(V) + (Math.random() < 0.5 ? pick(C) : "");
                }
                return k + pick(set.letters) + k;
            });
        }

        const withNew = pool.filter((w) => newLetters.some((c) => w.indexOf(c) >= 0));
        const rare = newLetters.length && newLetters.every((c) => "wqx".indexOf(c) >= 0);
        const mixer = (realShare, pickWord) => () => {
            if (rare && Math.random() < 0.3) return pseudo(set.letters, (c) => (newLetters.indexOf(c) >= 0 ? 12 : 1));
            if (pool.length >= 6 && Math.random() < realShare) return pickWord();
            return pseudo(set.letters, weight);
        };

        if (drillIdx === 1) {
            const pickWord = () => (withNew.length && Math.random() < 0.7 ? pick(withNew) : pick(pool));
            const ws = fillTo(70, mixer(0.4, pickWord)).split(" ");
            return dress(ws, set, 0.12);
        }

        const pickWord = () => (withNew.length && Math.random() < 0.6 ? pick(withNew) : pick(pool));
        const realShare = pool.length >= 25 ? 0.95 : pool.length >= 10 ? 0.75 : 0.45;
        const ws = fillTo(88, mixer(realShare, pickWord)).split(" ");
        return dress(ws, set, 0.12);
    }

    // =====================================================
    // Serbest modlar
    // =====================================================
    function modeSet() {
        return setFor(Math.max(3, Math.min(S.stage, STAGES.length - 1)));
    }

    function keyScore(c) {
        const k = S.keys[c];
        if (!k || k.n < 6) return null;
        const err = k.e / (k.n + k.e);
        return k.t + err * 2500;
    }

    function weakKeys(letters, n) {
        const scored = letters
            .map((c) => ({ c, s: keyScore(c) }))
            .filter((x) => x.s !== null)
            .sort((a, b) => b.s - a.s);
        if (scored.length < 4) return [];
        const median = scored[Math.floor(scored.length / 2)].s;
        return scored
            .filter((x) => x.s > median * 1.08)
            .slice(0, n || 3)
            .map((x) => x.c);
    }

    function smartGenerator() {
        const set = modeSet();
        const focus = weakKeys(set.letters, 3);
        const pool = poolFor(set.letters);
        const fw = (c) => 1 + (focus.indexOf(c) >= 0 ? 5 : 0);
        const scoreWord = (w) => {
            let s = 0.2;
            for (const c of w) if (focus.indexOf(c) >= 0) s += 1;
            return s * s;
        };
        return {
            focus,
            next(n) {
                const ws = [];
                let len = 0;
                while (len < n) {
                    let w;
                    if (pool.length < 12 || Math.random() < 0.18) w = pseudo(set.letters, fw);
                    else w = focus.length ? wpick(pool.length > 400 ? pool.slice(rnd(pool.length - 400)).slice(0, 400) : pool, scoreWord) : pick(pool);
                    ws.push(w);
                    len += w.length + 1;
                }
                return dress(ws, set, 0.08);
            }
        };
    }

    function sprintGenerator() {
        const set = modeSet();
        const pool = poolFor(set.letters);
        return {
            next(n) {
                const ws = [];
                let len = 0;
                let last = "";
                while (len < n) {
                    let w = pool.length >= 20 && Math.random() < 0.88 ? pick(pool) : pseudo(set.letters);
                    if (w === last) continue;
                    last = w;
                    ws.push(w);
                    len += w.length + 1;
                }
                return ws.join(" ");
            }
        };
    }

    // =====================================================
    // Ses
    // =====================================================
    let actx = null;
    function audio() {
        if (!S.prefs.sound) return null;
        try {
            if (!actx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return null;
                actx = new AC();
            }
            if (actx.state === "suspended") actx.resume();
        } catch (e) {
            return null;
        }
        return actx;
    }
    function blip(freq, dur, type, gain, at) {
        const c = audio();
        if (!c || c.state !== "running") return;
        const t = c.currentTime + (at || 0);
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = type || "sine";
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain || 0.05, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g);
        g.connect(c.destination);
        o.start(t);
        o.stop(t + dur + 0.02);
    }
    const sfx = {
        tick: () => blip(1500 + rnd(160), 0.035, "triangle", 0.035),
        err: () => blip(170, 0.11, "sine", 0.09),
        combo: () => {
            blip(880, 0.12, "sine", 0.05);
            blip(1320, 0.16, "sine", 0.045, 0.07);
        },
        win: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => blip(f, 0.35, "sine", 0.06, i * 0.09))
    };

    // =====================================================
    // Klavye çizimi
    // =====================================================
    const kbdEl = $("kbd");
    const keyEls = {};
    function buildKeyboard(target, mini) {
        const els = {};
        target.innerHTML = "";
        ROWS.forEach((row) => {
            const r = document.createElement("div");
            r.className = "kbd-row";
            row.forEach((k) => {
                const el = document.createElement("div");
                el.className = "key" + (k.mod ? " mod" : "") + (k.code === "KeyF" || k.code === "KeyJ" ? " bump" : "");
                el.style.setProperty("--w", k.w);
                if (k.mod) el.textContent = mini ? "" : k.label;
                else {
                    el.setAttribute("data-f", k.f);
                    el.textContent = k.ch === " " ? "" : up(k.ch);
                    if (/^Digit|Backquote|Minus|Equal/.test(k.code)) el.textContent = k.ch;
                }
                els[k.code] = el;
                r.appendChild(el);
            });
            target.appendChild(r);
        });
        return els;
    }
    Object.assign(keyEls, buildKeyboard(kbdEl, false));

    const handsEl = $("hands");
    const fingerEls = {};
    ["L", "R"].forEach((h) => {
        const hand = document.createElement("div");
        hand.className = "hand " + (h === "L" ? "left" : "right");
        const order = h === "L" ? [5, 4, 3, 2, 1] : [1, 2, 3, 4, 5];
        order.forEach((f) => {
            const el = document.createElement("i");
            el.className = "finger";
            el.setAttribute("data-f", f);
            fingerEls[h + f] = el;
            hand.appendChild(el);
        });
        handsEl.appendChild(hand);
    });

    let litKeys = [];
    function clearLit() {
        litKeys.forEach((el) => el.classList.remove("next"));
        litKeys = [];
        Object.keys(fingerEls).forEach((k) => fingerEls[k].classList.remove("on"));
    }

    function showNext(ch) {
        clearLit();
        const hint = $("hintText");
        const dot = $("hintDot");
        if (ch === undefined) {
            hint.textContent = "";
            return;
        }
        const m = CHAR[ch];
        if (!m) {
            hint.textContent = "Sıradaki: " + ch;
            return;
        }
        const k = m.key;
        const el = keyEls[k.code];
        if (el) {
            el.classList.add("next");
            litKeys.push(el);
        }
        const fg = fingerOf(ch);
        let text = fg.name + " · " + keyLabel(ch);
        if (k.hand === "T") {
            fingerEls.L1.classList.add("on");
            fingerEls.R1.classList.add("on");
        } else {
            fingerEls[k.hand + k.f].classList.add("on");
        }
        if (m.shift) {
            const sh = k.hand === "L" ? "ShiftRight" : "ShiftLeft";
            keyEls[sh].classList.add("next");
            litKeys.push(keyEls[sh]);
            const other = k.hand === "L" ? "R" : "L";
            fingerEls[other + "5"].classList.add("on");
            text = fg.name + " + " + (other === "R" ? "sağ" : "sol") + " Shift · " + keyLabel(ch);
        }
        dot.style.setProperty("--fc", getComputedStyle(el || kbdEl).getPropertyValue("--fc") || "148,163,184");
        hint.textContent = text;
    }

    function flashKey(code, wrong) {
        const el = keyEls[code];
        if (!el) return;
        el.classList.add(wrong ? "wrong" : "press");
        setTimeout(() => el.classList.remove("wrong", "press"), wrong ? 260 : 110);
    }

    // =====================================================
    // Çalışma oturumu
    // =====================================================
    const drillEl = $("drill");
    const textEl = $("text");
    const innerEl = $("textInner");
    const caretEl = $("caret");
    const ghostEl = $("ghost");
    const introEl = $("intro");
    const boardEl = $("board");
    let view = "home";
    let sess = null;
    let loop = null;

    function recentAvg(filter, n) {
        const list = S.sessions.filter((x) => x.acc >= 85 && x.n >= 25 && (!filter || filter(x))).slice(-(n || 6));
        if (!list.length) return 0;
        return list.reduce((s, x) => s + x.wpm, 0) / list.length;
    }

    function ghostFor(kind, stageIdx) {
        if (!S.prefs.ghost) return 0;
        if (kind === "course") {
            const avg = recentAvg((x) => x.k === "course" && x.s === stageIdx, 4) || recentAvg((x) => x.k === "course", 5);
            return Math.max(stageTarget(stageIdx), Math.round(avg ? avg + 2 : 0));
        }
        if (kind === "sprint30" || kind === "sprint60") {
            const pb = S.best[kind] || 0;
            return pb ? Math.round(pb) : Math.round(recentAvg(null, 8) + 2) || 20;
        }
        return Math.round(recentAvg(null, 8) + 2) || 15;
    }

    function startCourse(stageIdx, drillIdx, skipIntro) {
        const st = STAGES[stageIdx];
        const target = stageTarget(stageIdx);
        openDrill({
            kind: "course",
            stageIdx,
            drillIdx,
            title: stageIdx + 1 + ". aşama · " + st.title,
            sub: DRILL_NAMES[drillIdx] + " · " + (drillIdx + 1) + "/3 · hedef " + target + " WPM",
            text: genCourse(stageIdx, drillIdx),
            newKeys: Array.from(st.keys).concat(st.shift ? ["A", "L"] : []),
            intro: drillIdx === 0 && !skipIntro
        });
    }

    function startMode(kind) {
        if (kind === "smart") {
            const gen = smartGenerator();
            openDrill({
                kind,
                title: "Akıllı antrenman",
                sub: gen.focus.length ? "Odak: " + gen.focus.map(keyLabel).join(", ") : "Zayıf tuşların ölçülüyor",
                gen,
                limit: 60000
            });
        } else if (kind === "sprint30" || kind === "sprint60") {
            const sec = kind === "sprint30" ? 30 : 60;
            openDrill({ kind, title: "Hız koşusu · " + sec + " sn", sub: S.best[kind] ? "Rekor " + Math.round(S.best[kind]) + " WPM" : "İlk rekorunu koy", gen: sprintGenerator(), limit: sec * 1000 });
        } else if (kind === "proverb") {
            const src = PROVERBS.slice();
            const chosen = [];
            while (chosen.length < 3) chosen.push(src.splice(rnd(src.length), 1)[0]);
            openDrill({ kind, title: "Atasözleri", sub: "Büyük harf, virgül, nokta", text: chosen.join(" ") });
        }
    }

    function openDrill(cfg) {
        hideResult();
        view = "drill";
        sess = {
            cfg,
            kind: cfg.kind,
            text: "",
            spans: [],
            pos: 0,
            errAt: {},
            errors: 0,
            startT: 0,
            lastT: 0,
            idle: 0,
            combo: 0,
            maxCombo: 0,
            samples: [],
            stat: {},
            ghost: ghostFor(cfg.kind, cfg.stageIdx),
            limit: cfg.limit || 0,
            done: false,
            introLeft: null
        };
        document.body.style.overflow = "hidden";
        drillEl.hidden = false;
        drillEl.classList.add("idle");
        drillEl.classList.toggle("blind", !!S.prefs.blind);
        $("drillTitle").textContent = cfg.title;
        $("drillSub").textContent = cfg.sub;
        $("hudLeftLabel").textContent = sess.limit ? "saniye" : "ilerleme";
        Object.values(keyEls).forEach((el) => el.classList.remove("new-key", "dim"));
        markNewKeys(cfg.newKeys || []);

        setText(cfg.text || cfg.gen.next(220));
        updateHud();

        if (cfg.intro) showIntro(cfg.stageIdx);
        else {
            introEl.hidden = true;
            boardEl.hidden = false;
            showNext(sess.text[0]);
        }
        clearInterval(loop);
        loop = setInterval(onLoop, 100);
    }

    function markNewKeys(keys) {
        keys.forEach((c) => {
            const m = CHAR[low(c)] || CHAR[c];
            if (m && keyEls[m.key.code]) keyEls[m.key.code].classList.add("new-key");
        });
    }

    function showIntro(stageIdx) {
        const st = STAGES[stageIdx];
        const keys = st.shift ? [".", "A", "L"] : Array.from(st.keys);
        const reps = keys.length > 4 ? 1 : 3;
        sess.introLeft = [];
        keys.forEach((k) => {
            for (let i = 0; i < reps; i++) sess.introLeft.push(k);
        });
        sess.introKeys = keys;
        sess.introReps = reps;
        boardEl.hidden = true;
        introEl.hidden = false;
        $("introKeys").innerHTML = keys
            .slice(0, 6)
            .map((k) => {
                const m = CHAR[k];
                const f = fingerOf(k);
                return (
                    '<div class="intro-key" style="--fc:' + fcOf(m.key.f) + '"><span class="cap">' + esc(k === "." ? "." : up(k)) + "</span><small>" +
                    esc(f ? f.name + (m.shift ? " + Shift" : "") : "") + "</small></div>"
                );
            })
            .join("") + (keys.length > 6 ? '<div class="intro-key" style="--fc:148,163,184"><span class="cap">…</span><small>' + keys.length + " tuş</small></div>" : "");
        $("introTitle").textContent = stageIdx === 0 ? "Hoş geldin. Önce oturuşa bakalım" : "Yeni " + (keys.length > 1 ? "tuşlar" : "tuş") + ": " + st.title;
        $("introTip").textContent =
            (stageIdx === 0
                ? "Dik otur, omuzların gevşek olsun. Sol elinin parmakları a s d f, sağ elininki j k l ş üzerinde; başparmakların boşluk tuşunda. "
                : "") + st.tip;
        renderIntroTask();
    }

    function renderIntroTask() {
        const done = {};
        sess.introKeys.forEach((k) => (done[k] = sess.introReps - sess.introLeft.filter((x) => x === k).length));
        $("introTask").innerHTML =
            "<span>Her tuşa " + (sess.introReps > 1 ? sess.introReps + " kez " : "") + "bas:</span>" +
            sess.introKeys
                .map((k) => {
                    let pips = "";
                    for (let i = 0; i < sess.introReps; i++) pips += '<i class="' + (i < done[k] ? "on" : "") + '"></i>';
                    return '<span class="cap">' + esc(up(k)) + '</span><span class="pips">' + pips + "</span>";
                })
                .join(" ");
        showNext(sess.introLeft[0]);
        if (!sess.introLeft.length) {
            $("hintText").textContent = "Harika! Başlıyoruz…";
            clearLit();
            setTimeout(() => {
                if (!sess || sess.introLeft === null) return;
                sess.introLeft = null;
                introEl.hidden = true;
                boardEl.hidden = false;
                placeCaret();
                showNext(sess.text[0]);
            }, 650);
        }
    }

    function esc(s) {
        return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }
    function fcOf(f) {
        return { 5: "192,132,252", 4: "96,165,250", 3: "94,234,212", 2: "251,191,36", 1: "148,163,184" }[f];
    }

    // ---------- Metin ----------
    function setText(t) {
        sess.text = "";
        sess.spans = [];
        innerEl.innerHTML = "";
        appendText(t);
        innerEl.appendChild(caretEl);
        innerEl.appendChild(ghostEl);
        innerEl.style.transform = "translateY(0)";
        ghostEl.hidden = true; // ilk tuşla birlikte koşmaya başlar
        $("ghostTag").hidden = !sess.ghost;
        $("ghostTag").className = "ghost-tag";
        $("ghostTag").textContent = sess.ghost ? "Hayalet " + sess.ghost + " WPM" : "";
        requestAnimationFrame(placeCaret);
    }

    function appendText(t) {
        // Yeni parçadan önceki boşluğu son kelimeye ekle (satır başında boşluk kalmasın)
        if (sess.text.length && !/ $/.test(sess.text)) {
            const words = innerEl.querySelectorAll(".w");
            const lastWord = words[words.length - 1];
            const sp = document.createElement("span");
            sp.className = "c sp";
            sp.textContent = " ";
            lastWord.appendChild(sp);
            sess.spans[sess.text.length] = sp;
            sess.text += " ";
        }
        const start = sess.text.length;
        sess.text += t;
        const frag = document.createDocumentFragment();
        const newSet = {};
        (sess.cfg.newKeys || []).forEach((c) => (newSet[c] = 1));
        let word = null;
        for (let i = 0; i < t.length; i++) {
            const ch = t[i];
            if (!word) {
                word = document.createElement("span");
                word.className = "w";
            }
            const s = document.createElement("span");
            s.className = "c" + (ch === " " ? " sp" : "") + (newSet[low(ch)] && sess.kind === "course" && sess.cfg.stageIdx > 0 ? " new" : "");
            s.textContent = ch;
            word.appendChild(s);
            sess.spans[start + i] = s;
            if (ch === " " || i === t.length - 1) {
                frag.appendChild(word);
                word = null;
            }
        }
        innerEl.insertBefore(frag, caretEl.parentNode === innerEl ? caretEl : null);
    }

    let lineH = 0;
    function placeCaret() {
        if (!sess) return;
        lineH = parseFloat(getComputedStyle(textEl).lineHeight) || 40;
        const i = Math.min(sess.pos, sess.spans.length - 1);
        const el = sess.spans[i];
        if (!el) return;
        sess.spans.forEach((s) => s.classList.remove("cur"));
        if (sess.pos < sess.spans.length) el.classList.add("cur");
        const atEnd = sess.pos >= sess.spans.length;
        const left = el.offsetLeft + (atEnd ? el.offsetWidth : 0);
        caretEl.style.left = left - 1 + "px";
        caretEl.style.top = el.offsetTop + "px";
        caretEl.style.height = el.offsetHeight + "px";
        const line = Math.round(el.offsetTop / lineH);
        innerEl.style.transform = "translateY(" + -Math.max(0, line - 1) * lineH + "px)";
    }

    function placeGhost(idx) {
        if (!sess.ghost) return;
        const el = sess.spans[Math.min(idx, sess.spans.length - 1)];
        if (!el) return;
        ghostEl.style.left = el.offsetLeft + "px";
        ghostEl.style.top = el.offsetTop + el.offsetHeight - 3 + "px";
        ghostEl.style.width = Math.max(8, el.offsetWidth) + "px";
    }

    // ---------- Ölçüm ----------
    function elapsed(now) {
        if (!sess.startT) return 0;
        return Math.max(1, (now || performance.now()) - sess.startT - sess.idle);
    }
    function wpmNow(now) {
        const ms = elapsed(now);
        return ms < 1500 ? 0 : sess.pos / 5 / (ms / 60000);
    }
    function accNow() {
        const typed = sess.pos + (sess.errAt[sess.pos] ? 1 : 0);
        return typed ? Math.max(0, (1 - sess.errors / typed) * 100) : 100;
    }

    function updateHud(now) {
        if (!sess) return;
        $("hudWpm").textContent = Math.round(wpmNow(now));
        $("hudAcc").textContent = Math.round(accNow());
        $("hudCombo").textContent = sess.combo;
        const box = $("hudComboBox");
        box.classList.toggle("hot", sess.combo >= 20 && sess.combo < 50);
        box.classList.toggle("fire", sess.combo >= 50);
        if (sess.limit) {
            const left = sess.startT ? Math.max(0, sess.limit - (performance.now() - sess.startT)) : sess.limit;
            $("hudLeft").textContent = Math.ceil(left / 1000);
            $("drillBar").style.width = (100 - (left / sess.limit) * 100).toFixed(1) + "%";
        } else {
            const p = Math.round((sess.pos / sess.text.length) * 100);
            $("hudLeft").textContent = p + "%";
            $("drillBar").style.width = p + "%";
        }
    }

    function onLoop() {
        if (!sess || sess.done || !sess.startT) return;
        const now = performance.now();
        const el = now - sess.startT;
        // saniyelik örnek
        const sec = Math.floor(elapsed(now) / 1000);
        while (sess.samples.length < sec) sess.samples.push(sess.pos);
        if (sess.limit && el >= sess.limit) {
            finish();
            return;
        }
        // Süresiz turda uzun duraklama: 3 saniyeden sonrasını hıza sayma
        if (!sess.limit && now - sess.lastT > 3000) {
            sess.idle += 100;
        }
        if (sess.ghost) {
            ghostEl.hidden = false;
            const gIdx = Math.floor((elapsed(now) / 1000) * ((sess.ghost * 5) / 60));
            placeGhost(gIdx);
            const tag = $("ghostTag");
            const diff = sess.pos - gIdx;
            tag.className = "ghost-tag " + (diff >= 0 ? "ahead" : "behind");
            tag.textContent = (diff >= 0 ? "Hayaletin önündesin · " : "Hayalet önde · ") + sess.ghost + " WPM";
        }
        updateHud(now);
    }

    // ---------- Tuş vuruşu ----------
    function record(ch, dt, wrong) {
        const c = low(ch);
        const k = S.keys[c] || (S.keys[c] = { n: 0, e: 0, t: 0 });
        const s = sess.stat[c] || (sess.stat[c] = { n: 0, e: 0, t: 0, tn: 0 });
        if (wrong) {
            k.e++;
            s.e++;
            return;
        }
        k.n++;
        s.n++;
        if (dt) {
            const d = Math.min(dt, 1500);
            k.t = k.t ? k.t * 0.85 + d * 0.15 : d;
            s.t += d;
            s.tn++;
        }
    }

    function typeChar(ch, code) {
        const now = performance.now();
        if (!sess.startT) {
            sess.startT = now;
            sess.lastT = now;
            drillEl.classList.remove("idle");
        }
        const expected = sess.text[sess.pos];
        const span = sess.spans[sess.pos];
        if (ch === expected) {
            const dt = sess.pos > 0 && !sess.errAt[sess.pos] ? now - sess.lastT : 0;
            record(expected, dt, false);
            span.classList.remove("err", "cur");
            span.classList.add(sess.errAt[sess.pos] ? "fixed" : "done");
            sess.combo++;
            if (sess.combo > sess.maxCombo) sess.maxCombo = sess.combo;
            if (sess.combo % 50 === 0) {
                sfx.combo();
                const box = $("hudComboBox");
                box.classList.remove("bump");
                void box.offsetWidth;
                box.classList.add("bump");
            } else sfx.tick();
            flashKey(code, false);
            sess.pos++;
            sess.lastT = now;
            if (sess.pos >= sess.text.length) {
                finish();
                return;
            }
            if (sess.cfg.gen && sess.text.length - sess.pos < 90) appendText(sess.cfg.gen.next(160));
            placeCaret();
            showNext(sess.text[sess.pos]);
        } else {
            if (!sess.errAt[sess.pos]) {
                sess.errAt[sess.pos] = 1;
                sess.errors++;
                record(expected, 0, true);
            }
            sess.combo = 0;
            span.classList.remove("err");
            void span.offsetWidth;
            span.classList.add("err");
            sfx.err();
            flashKey(code, true);
        }
        updateHud(now);
    }

    function introKey(ch, code) {
        const want = sess.introLeft[0];
        if (ch === want) {
            sess.introLeft.shift();
            sfx.tick();
            flashKey(code, false);
            renderIntroTask();
        } else {
            sfx.err();
            flashKey(code, true);
        }
    }

    // ---------- Bitiş ----------
    function finish() {
        if (sess.done) return;
        sess.done = true;
        clearInterval(loop);
        const now = performance.now();
        const ms = sess.limit ? Math.min(sess.limit, now - sess.startT) : elapsed(now);
        const chars = sess.pos;
        const wpm = chars / 5 / (Math.max(ms, 1000) / 60000);
        const acc = accNow();
        const sec = Math.floor(ms / 1000);
        while (sess.samples.length < sec) sess.samples.push(sess.pos);
        sess.samples.push(sess.pos);

        const cfg = sess.cfg;
        const prevAvg = recentAvg((x) => x.k === sess.kind, 6);
        const rec = { t: Date.now(), k: sess.kind, wpm: +wpm.toFixed(1), acc: +acc.toFixed(1), ms: Math.round(ms), n: chars };
        if (cfg.kind === "course") {
            rec.s = cfg.stageIdx;
            rec.d = cfg.drillIdx;
        }
        S.sessions.push(rec);
        if (S.sessions.length > 400) S.sessions = S.sessions.slice(-400);

        const dk = dayKey(Date.now());
        const day = S.days[dk] || (S.days[dk] = { ms: 0, n: 0, s: 0 });
        day.ms += Math.round(ms);
        day.n += chars;
        day.s += 1;

        // Kurs ilerlemesi
        const passed = acc >= 90 && chars >= 10;
        let stars = 0;
        let stageDone = false;
        let next = null;
        if (cfg.kind === "course") {
            const i = cfg.stageIdx;
            const target = stageTarget(i);
            if (passed) {
                if (cfg.drillIdx < 2) {
                    next = { stage: i, drill: cfg.drillIdx + 1 };
                    if (i === S.stage) S.drill = cfg.drillIdx + 1;
                } else {
                    stars = 1 + (acc >= 94 && wpm >= target ? 1 : 0) + (acc >= 97 && wpm >= target * 1.3 ? 1 : 0);
                    S.stars[i] = Math.max(S.stars[i] || 0, stars);
                    S.stageBest[i] = Math.max(S.stageBest[i] || 0, Math.round(wpm));
                    stageDone = true;
                    if (i === S.stage) {
                        S.stage = Math.min(STAGES.length, i + 1);
                        S.drill = 0;
                    }
                    next = i + 1 < STAGES.length ? { stage: i + 1, drill: 0 } : null;
                }
            }
        }

        // Rekorlar
        let record_ = false;
        if ((sess.kind === "sprint30" || sess.kind === "sprint60") && acc >= 85 && wpm > (S.best[sess.kind] || 0)) {
            record_ = S.best[sess.kind] ? "new" : "first";
            S.best[sess.kind] = +wpm.toFixed(1);
        }
        const beatGhost = sess.ghost && wpm >= sess.ghost && acc >= 90;
        if (beatGhost) S.ghostWins = (S.ghostWins || 0) + 1;

        // XP
        const lvlBefore = levelInfo(S.xp).level;
        let xp = Math.round(chars * Math.pow(acc / 100, 3) * (0.6 + wpm / 40));
        xp += stars * 15 + (beatGhost ? 20 : 0) + (S.prefs.blind && passed ? Math.round(xp * 0.25) : 0);
        S.xp += xp;
        const lvlAfter = levelInfo(S.xp).level;

        const newBadges = checkBadges({ wpm, acc, chars, maxCombo: sess.maxCombo, kind: sess.kind, passed });
        save();

        showResult({ wpm, acc, ms, chars, xp, stars, stageDone, passed, next, prevAvg, beatGhost, record: record_, levelUp: lvlAfter > lvlBefore ? lvlAfter : 0, newBadges });
    }

    // =====================================================
    // Seviye ve rozetler
    // =====================================================
    function levelInfo(xp) {
        let level = 1;
        let need = 140;
        while (xp >= need) {
            xp -= need;
            level++;
            need = 100 + 40 * level;
        }
        return { level, cur: xp, need };
    }

    function streak() {
        let n = 0;
        const d = new Date();
        if (!S.days[dayKey(d.getTime())]) d.setDate(d.getDate() - 1);
        while (S.days[dayKey(d.getTime())] && n < 3650) {
            n++;
            d.setDate(d.getDate() - 1);
        }
        return n;
    }

    function totalMs() {
        return Object.keys(S.days).reduce((s, k) => s + (S.days[k].ms || 0), 0);
    }

    const BADGES = [
        ["first", "İlk adım", "İlk turunu bitir", "1"],
        ["home", "Ana sıra", "Ana sıra aşamalarını bitir", "⌂"],
        ["words", "Kelime avcısı", "R ve N aşamasını bitir", "Aa"],
        ["turkish", "Türkçe ustası", "Ğ ve Ö aşamasını bitir", "ğ"],
        ["course", "Kurs tamam", "Tüm aşamaları bitir", "★"],
        ["wpm20", "20 WPM", "%90+ doğrulukla 20 WPM", "20"],
        ["wpm30", "30 WPM", "%90+ doğrulukla 30 WPM", "30"],
        ["wpm40", "40 WPM", "%90+ doğrulukla 40 WPM", "40"],
        ["wpm50", "50 WPM", "%90+ doğrulukla 50 WPM", "50"],
        ["wpm60", "60 WPM", "%90+ doğrulukla 60 WPM", "60"],
        ["perfect", "Kusursuz", "%100 doğrulukla 60+ karakter", "✓"],
        ["combo100", "Akış hali", "100 vuruşluk kombo", "∞"],
        ["ghost10", "Hayalet avcısı", "Hayaleti 10 kez geç", "◎"],
        ["blind", "Ezbere", "Klavye gizliyken bir tur bitir", "◐"],
        ["sprint", "Koşucu", "İlk hız koşusunu bitir", "»"],
        ["proverb", "Atalar sözü", "Bir atasözü turu bitir", "“"],
        ["streak3", "3 gün seri", "3 gün üst üste çalış", "3"],
        ["streak7", "7 gün seri", "7 gün üst üste çalış", "7"],
        ["streak30", "30 gün seri", "30 gün üst üste çalış", "30"],
        ["hour", "Bir saat", "Toplam 60 dakika çalış", "60′"]
    ];

    function checkBadges(r) {
        const got = [];
        const give = (id) => {
            if (!S.badges[id]) {
                S.badges[id] = Date.now();
                got.push(id);
            }
        };
        if (r.chars >= 10) give("first");
        if (S.stage >= 4) give("home");
        if (S.stage >= 7) give("words");
        if (S.stage >= 13) give("turkish");
        if (S.stage >= STAGES.length) give("course");
        if (r.acc >= 90 && r.chars >= 40) [20, 30, 40, 50, 60].forEach((v) => r.wpm >= v && give("wpm" + v));
        if (r.acc >= 99.99 && r.chars >= 60) give("perfect");
        if (r.maxCombo >= 100) give("combo100");
        if ((S.ghostWins || 0) >= 10) give("ghost10");
        if (S.prefs.blind && r.passed) give("blind");
        if (/^sprint/.test(r.kind) && r.chars >= 10) give("sprint");
        if (r.kind === "proverb" && r.passed) give("proverb");
        const st = streak();
        if (st >= 3) give("streak3");
        if (st >= 7) give("streak7");
        if (st >= 30) give("streak30");
        if (totalMs() >= 3600000) give("hour");
        return got;
    }

    // =====================================================
    // Sonuç ekranı
    // =====================================================
    const resultEl = $("result");
    let resultAt = 0;
    let resultNext = null;

    function star(on) {
        return '<svg class="' + (on ? "on" : "") + '"><use href="#i-star" /></svg>';
    }

    function showResult(r) {
        const cfg = sess.cfg;
        resultAt = performance.now();
        clearLit();
        const wpm = Math.round(r.wpm);
        const acc = Math.round(r.acc);

        // Başlık
        let kicker = "Tur tamam";
        let title = "";
        if (cfg.kind === "course") {
            kicker = cfg.stageIdx + 1 + ". aşama · " + DRILL_NAMES[cfg.drillIdx];
            if (!r.passed) title = "Bir tur daha, bu sefer daha sakin";
            else if (r.stageDone) title = cfg.stageIdx + 1 >= STAGES.length ? "Kursu bitirdin!" : "Aşama tamam! Yeni tuşlar açıldı";
            else title = pick(["Çok iyi, devam", "Akıyorsun", "Güzel ritim", "Tam isabet"]);
        } else if (r.record) {
            kicker = cfg.title;
            title = r.record === "first" ? "İlk rekorun kondu" : "Yeni rekor!";
        } else {
            kicker = cfg.title;
            title = r.wpm >= r.prevAvg + 2 && r.prevAvg ? "Ortalamanın üstündesin" : pick(["Tur tamam", "Güzel tur", "Bir tur daha?"]);
        }
        $("resKicker").textContent = kicker;
        $("resTitle").textContent = title;
        $("resStars").innerHTML = r.stageDone ? star(r.stars >= 1) + star(r.stars >= 2) + star(r.stars >= 3) : "";

        $("resWpm").textContent = wpm;
        const delta = $("resDelta");
        if (r.prevAvg) {
            const d = Math.round(r.wpm - r.prevAvg);
            delta.textContent = (d >= 0 ? "+" : "") + d + " ortalamana göre";
            delta.className = d >= 0 ? "up" : "down";
        } else {
            delta.textContent = "";
        }
        $("resAcc").textContent = acc + "%";
        $("resTime").textContent = Math.round(r.ms / 1000) + " sn";
        $("resCombo").textContent = sess.maxCombo;
        $("resXp").textContent = "+" + r.xp;

        drawSpark($("resChart"), sess.samples);

        const g = $("resGhost");
        if (sess.ghost) {
            g.className = "res-ghost" + (r.beatGhost ? " win" : "");
            g.textContent = r.beatGhost
                ? "Hayaleti geçtin (" + sess.ghost + " WPM). Bir sonraki tur biraz daha hızlı koşacak."
                : "Hayalet " + sess.ghost + " WPM'deydi; " + Math.max(1, Math.round(sess.ghost - r.wpm)) + " WPM kaldı.";
        } else g.textContent = "";

        // Zayıf tuşlar
        const weak = Object.keys(sess.stat)
            .map((c) => ({ c, e: sess.stat[c].e, t: sess.stat[c].tn ? sess.stat[c].t / sess.stat[c].tn : 0 }))
            .filter((x) => x.e > 0)
            .sort((a, b) => b.e - a.e)
            .slice(0, 4);
        $("resWeak").innerHTML = weak.length
            ? "<span>Takıldığın tuşlar:</span>" +
              weak.map((x) => '<span class="weak-item"><span class="cap">' + esc(x.c === " " ? "␣" : up(x.c)) + "</span>" + x.e + " hata</span>").join("")
            : "";

        $("resCoach").textContent = coach(r, weak);

        // Sonraki adım
        const nextBtn = $("resNextText");
        if (cfg.kind === "course") {
            if (!r.passed) {
                resultNext = () => startCourse(cfg.stageIdx, cfg.drillIdx, true);
                nextBtn.textContent = "Tekrar dene";
            } else if (r.next) {
                const n = r.next;
                resultNext = () => startCourse(n.stage, n.drill);
                nextBtn.textContent = r.stageDone ? n.stage + 1 + ". aşamaya geç" : DRILL_NAMES[n.drill] + " turuna geç";
            } else {
                resultNext = () => startMode("smart");
                nextBtn.textContent = "Akıllı antrenman";
            }
        } else {
            resultNext = () => startMode(cfg.kind);
            nextBtn.textContent = "Bir tur daha";
        }

        resultEl.hidden = false;
        if (r.stageDone || r.record || r.levelUp) {
            confetti();
            sfx.win();
        }
        const queue = [];
        if (r.levelUp) queue.push(["L" + r.levelUp, "Seviye " + r.levelUp + "!"]);
        r.newBadges.forEach((id) => {
            const b = BADGES.find((x) => x[0] === id);
            if (b) queue.push([b[3], "Yeni rozet: " + b[1]]);
        });
        queue.forEach((q, i) => setTimeout(() => toast(q[0], q[1]), 600 + i * 2600));
        renderHome();
    }

    function coach(r, weak) {
        const acc = r.acc;
        const target = sess.cfg.kind === "course" ? stageTarget(sess.cfg.stageIdx) : sess.ghost;
        const parts = [];
        if (acc < 90) {
            parts.push("Hızı şimdilik unut: yavaşla ve her tuşa doğru parmakla bas. %95 doğruluk oturunca hız kendiliğinden gelir.");
        } else if (acc < 95 && target && r.wpm >= target) {
            parts.push("Hızın yerinde. Şimdi doğruluğu %95'in üstüne taşı; her hata, düzeltmeye harcanan zamandır.");
        } else if (acc >= 97 && target && r.wpm < target) {
            parts.push("Doğruluğun çok iyi. Şimdi ritmi artır: tuşlara eşit aralıklarla, akarak bas; duraksamak yerine sabit bir tempo tut.");
        } else if (r.beatGhost) {
            parts.push("Hem hızlı hem isabetli; tam olması gereken denge.");
        } else {
            parts.push(pick(["Ritmini koru; hız, rahatlıkla gelir.", "Gözün ekranda, parmakların yuvada. Böyle devam.", "Her tur kas hafızana bir iz bırakıyor."]));
        }
        if (weak.length && acc < 99) {
            const c = weak[0].c;
            const f = fingerOf(c);
            if (f && c !== " ") parts.push("En çok " + keyLabel(c) + " tuşunda takıldın (" + low(f.name) + "). O tuşa gelmeden parmağını hazırla.");
        }
        return parts.join(" ");
    }

    function hideResult() {
        resultEl.hidden = true;
    }

    function drawSpark(box, samples) {
        if (samples.length < 3) {
            box.innerHTML = "";
            return;
        }
        // 3 saniyelik kayan pencereyle anlık hız
        const pts = [];
        for (let i = 1; i < samples.length; i++) {
            const a = Math.max(0, i - 3);
            const chars = samples[i] - samples[a];
            pts.push((chars / 5) / ((i - a) / 60));
        }
        const max = Math.max(10, ...pts) * 1.15;
        const W = 600;
        const H = 90;
        const xy = pts.map((v, i) => [(i / Math.max(1, pts.length - 1)) * W, H - (v / max) * H]);
        const line = xy.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
        box.innerHTML =
            '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8da2ff" stop-opacity=".35"/><stop offset="1" stop-color="#8da2ff" stop-opacity="0"/></linearGradient></defs>' +
            '<path d="' + line + " L" + W + " " + H + " L0 " + H + ' Z" fill="url(#sg)"/>' +
            '<path d="' + line + '" fill="none" stroke="#a5b4fc" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>' +
            (sess.ghost ? '<line x1="0" x2="' + W + '" y1="' + (H - (sess.ghost / max) * H).toFixed(1) + '" y2="' + (H - (sess.ghost / max) * H).toFixed(1) + '" stroke="#fde047" stroke-opacity=".6" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>' : "") +
            "</svg>";
    }

    // ---------- Konfeti ----------
    function confetti() {
        const cv = $("confetti");
        const ctx = cv.getContext("2d");
        if (!ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const dpr = window.devicePixelRatio || 1;
        cv.width = innerWidth * dpr;
        cv.height = innerHeight * dpr;
        ctx.scale(dpr, dpr);
        const colors = ["#8da2ff", "#c084fc", "#5eead4", "#fde047", "#ff7a6b"];
        const parts = [];
        for (let i = 0; i < 140; i++) {
            parts.push({
                x: innerWidth / 2 + (Math.random() - 0.5) * 200,
                y: innerHeight * 0.35,
                vx: (Math.random() - 0.5) * 14,
                vy: -Math.random() * 13 - 4,
                s: 4 + Math.random() * 6,
                r: Math.random() * Math.PI,
                vr: (Math.random() - 0.5) * 0.3,
                c: pick(colors)
            });
        }
        const t0 = performance.now();
        (function frame(t) {
            const k = (t - t0) / 1000;
            ctx.clearRect(0, 0, innerWidth, innerHeight);
            parts.forEach((p) => {
                p.vy += 0.38;
                p.vx *= 0.99;
                p.x += p.vx;
                p.y += p.vy;
                p.r += p.vr;
                ctx.save();
                ctx.globalAlpha = Math.max(0, 1 - k / 2.2);
                ctx.translate(p.x, p.y);
                ctx.rotate(p.r);
                ctx.fillStyle = p.c;
                ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
                ctx.restore();
            });
            if (k < 2.3) requestAnimationFrame(frame);
            else ctx.clearRect(0, 0, innerWidth, innerHeight);
        })(t0);
    }

    // ---------- Baloncuk ----------
    let toastTimer = null;
    function toast(icon, text) {
        const el = $("toast");
        el.innerHTML = (icon ? '<span class="badge-ico">' + esc(icon) + "</span>" : "") + "<span>" + esc(text) + "</span>";
        el.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
    }

    // =====================================================
    // Ana ekran
    // =====================================================
    function renderHome() {
        // Devam düğmesi
        const done = S.stage >= STAGES.length;
        const started = S.sessions.length > 0;
        if (done) {
            $("continueTitle").textContent = "Akıllı antrenman";
            $("continueSub").textContent = "Kurs bitti · zayıf tuşlarınla çalış";
        } else {
            const st = STAGES[S.stage];
            $("continueTitle").textContent = started ? "Devam et" : "Kursa başla";
            $("continueSub").textContent = S.stage + 1 + ". aşama · " + st.title + " · " + DRILL_NAMES[S.drill] + " " + (S.drill + 1) + "/3";
        }

        // Profil
        const lv = levelInfo(S.xp);
        $("lvlNum").textContent = lv.level;
        $("lvlNum2").textContent = lv.level;
        $("lvlXp").textContent = lv.cur + " / " + lv.need + " XP";
        const ring = $("lvlRing");
        const C = 2 * Math.PI * 27;
        ring.style.strokeDasharray = C.toFixed(1);
        ring.style.strokeDashoffset = (C * (1 - lv.cur / lv.need)).toFixed(1);
        $("streakNum").textContent = streak();
        const good = S.sessions.filter((x) => x.acc >= 90 && x.n >= 30);
        $("bestWpm").textContent = good.length ? Math.round(Math.max(...good.map((x) => x.wpm))) : "–";
        $("starNum").textContent = Object.keys(S.stars).reduce((s, k) => s + S.stars[k], 0);
        const today = S.days[dayKey(Date.now())] || { ms: 0 };
        const min = Math.floor(today.ms / 60000);
        $("goalText").textContent = min + " / " + S.prefs.goal + " dk";
        $("goalFill").style.width = Math.min(100, (today.ms / (S.prefs.goal * 60000)) * 100).toFixed(1) + "%";
        $("goalFill").parentNode.classList.toggle("met", min >= S.prefs.goal);

        // Aşamalar
        $("courseProgress").textContent = Math.min(S.stage, STAGES.length) + " / " + STAGES.length + " aşama";
        $("stages").innerHTML = STAGES.map((st, i) => {
            const locked = i > S.stage;
            const cur = i === S.stage;
            const keys = st.shift ? ["⇧", "."] : Array.from(st.keys).slice(0, 5);
            const n = S.stars[i] || 0;
            return (
                '<li><button type="button" class="stage' + (cur ? " current" : "") + '" data-stage="' + i + '"' + (locked ? " disabled" : "") + ">" +
                '<span class="stage-no"><span>' + pad(i + 1) + "</span>" + (locked ? '<svg><use href="#i-lock" /></svg>' : "") + "</span>" +
                '<span class="stage-keys">' + keys.map((k) => '<span class="cap">' + esc(/[0-9]/.test(k) ? k : up(k)) + "</span>").join("") + (st.keys.length > 5 ? '<span class="cap">…</span>' : "") + "</span>" +
                '<span class="stage-title">' + esc(st.title) + "</span>" +
                '<span class="stars">' + (i < S.stage ? star(n >= 1) + star(n >= 2) + star(n >= 3) : cur ? '<small class="muted mono">' + DRILL_NAMES[S.drill] + "</small>" : "") + "</span>" +
                "</button></li>"
            );
        }).join("");

        // Modlar
        const set = modeSet();
        const focus = weakKeys(set.letters, 4);
        $("focusKeys").innerHTML = focus.length
            ? '<span class="muted">Odak:</span>' + focus.map((c) => '<span class="cap">' + esc(up(c)) + "</span>").join("")
            : '<span class="muted">Biraz yazınca zayıf tuşların burada belirecek.</span>';
        const pb = [];
        if (S.best.sprint30) pb.push("30 sn: " + Math.round(S.best.sprint30) + " WPM");
        if (S.best.sprint60) pb.push("60 sn: " + Math.round(S.best.sprint60) + " WPM");
        $("sprintPb").textContent = pb.length ? "Rekor · " + pb.join(" · ") : "Rekor yok · ilk koşunu yap";

        // Tercihler
        $("prefGhost").checked = S.prefs.ghost;
        $("prefBlind").checked = S.prefs.blind;
        $("prefSound").checked = S.prefs.sound;
        document.querySelectorAll("#goalCtl button").forEach((b) => b.classList.toggle("on", +b.getAttribute("data-goal") === S.prefs.goal));
        $("soundBtn").querySelector("use").setAttribute("href", S.prefs.sound ? "#i-sound" : "#i-mute");

        renderStats();
    }

    function renderStats() {
        const total = totalMs();
        $("totals").textContent = S.sessions.length + " tur · " + Math.round(total / 60000) + " dk";

        // Hız eğrisi
        const list = S.sessions.filter((x) => x.n >= 20).slice(-40);
        const box = $("trend");
        if (list.length < 2) {
            box.innerHTML = '<p class="empty">İlk turlarını bitirince eğrin burada çizilecek.</p>';
        } else {
            const W = 600;
            const H = 220;
            const P = 28;
            const max = Math.max(20, ...list.map((x) => x.wpm)) * 1.15;
            const x = (i) => P + (i / (list.length - 1)) * (W - P - 6);
            const y = (v) => H - 18 - (v / max) * (H - 30);
            const line = list.map((s, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(s.wpm).toFixed(1)).join(" ");
            // 5'lik kayan ortalama
            const avg = list.map((s, i) => {
                const a = list.slice(Math.max(0, i - 4), i + 1);
                return a.reduce((t, z) => t + z.wpm, 0) / a.length;
            });
            const avgLine = avg.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1)).join(" ");
            let grid = "";
            [0, 0.5, 1].forEach((f) => {
                const v = Math.round(max * f * 0.87);
                grid += '<line x1="' + P + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="rgba(255,255,255,.07)"/><text x="0" y="' + (y(v) + 4) + '" fill="#7d8595" font-size="11" font-family="Geist Mono, monospace">' + v + "</text>";
            });
            const dots = list
                .map((s, i) => '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(s.wpm).toFixed(1) + '" r="3" fill="' + (s.acc >= 95 ? "#4ade80" : s.acc >= 90 ? "#fbbf24" : "#f87171") + '"><title>' + Math.round(s.wpm) + " WPM · %" + Math.round(s.acc) + "</title></circle>")
                .join("");
            box.innerHTML =
                '<svg viewBox="0 0 ' + W + " " + H + '">' + grid +
                '<path d="' + line + '" fill="none" stroke="rgba(165,180,252,.35)" stroke-width="1.5"/>' +
                '<path d="' + avgLine + '" fill="none" stroke="#a5b4fc" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>' +
                dots + "</svg>";
        }
        $("trendInfo").textContent = "son " + list.length + " tur · nokta rengi doğruluk";

        // Isı haritası
        const heat = $("heat");
        const els = buildKeyboard(heat, true);
        const scores = [];
        ROWS.forEach((row) =>
            row.forEach((k) => {
                if (k.mod) return;
                const s = keyScore(k.ch);
                if (s !== null) scores.push(s);
            })
        );
        ROWS.forEach((row) =>
            row.forEach((k) => {
                if (k.mod) return;
                const el = els[k.code];
                const st = S.keys[k.ch];
                const s = keyScore(k.ch);
                if (s === null) {
                    el.classList.add("dim");
                    el.title = keyLabel(k.ch) + ": henüz yeterli veri yok";
                    return;
                }
                const g = Math.min(1, Math.max(0, (s - 220) / 480));
                el.classList.add("heat");
                el.style.setProperty("--hc", heatColor(g));
                const err = (st.e / (st.n + st.e)) * 100;
                el.title = keyLabel(k.ch) + ": " + Math.round(st.t) + " ms · %" + err.toFixed(1) + " hata · " + st.n + " vuruş";
            })
        );

        const letters = Object.keys(S.keys).filter((c) => c !== " ");
        const weak = weakKeys(letters, 5);
        $("weakList").innerHTML = weak.length
            ? weak
                  .map((c) => {
                      const st = S.keys[c];
                      const err = (st.e / (st.n + st.e)) * 100;
                      return '<span class="weak-item"><span class="cap">' + esc(up(c)) + "</span>%" + err.toFixed(0) + " hata · " + Math.round(st.t) + " ms</span>";
                  })
                  .join("")
            : '<span class="muted">Yeterince yazınca en zorlandığın tuşlar burada sıralanır.</span>';

        // Rozetler
        const on = BADGES.filter((b) => S.badges[b[0]]).length;
        $("badgeCount").textContent = on + " / " + BADGES.length;
        $("badges").innerHTML = BADGES.map(
            (b) => '<div class="badge' + (S.badges[b[0]] ? " on" : "") + '"><span class="badge-ico">' + esc(b[3]) + "</span><span><b>" + esc(b[1]) + "</b><small>" + esc(b[2]) + "</small></span></div>"
        ).join("");
    }

    function heatColor(g) {
        const A = [74, 222, 128];
        const B = [251, 191, 36];
        const Cc = [248, 113, 113];
        const mix = (p, q, t) => p.map((v, i) => Math.round(v + (q[i] - v) * t));
        const c = g < 0.5 ? mix(A, B, g * 2) : mix(B, Cc, (g - 0.5) * 2);
        return c.join(",");
    }

    // =====================================================
    // Görünüm geçişleri
    // =====================================================
    function exitDrill() {
        clearInterval(loop);
        sess = null;
        view = "home";
        drillEl.hidden = true;
        hideResult();
        document.body.style.overflow = "";
        clearLit();
        renderHome();
    }

    function restart() {
        if (!sess) return;
        const cfg = sess.cfg;
        if (cfg.kind === "course") startCourse(cfg.stageIdx, cfg.drillIdx, true);
        else startMode(cfg.kind);
    }

    function continueCourse() {
        if (S.stage >= STAGES.length) startMode("smart");
        else startCourse(S.stage, S.drill);
    }

    // =====================================================
    // Olaylar
    // =====================================================
    $("continueBtn").addEventListener("click", continueCourse);
    $("stages").addEventListener("click", (e) => {
        const b = e.target.closest(".stage");
        if (!b || b.disabled) return;
        const i = +b.getAttribute("data-stage");
        startCourse(i, i === S.stage ? S.drill : 0);
    });
    document.querySelectorAll(".mode-btn").forEach((b) => b.addEventListener("click", () => startMode(b.getAttribute("data-mode"))));
    $("backBtn").addEventListener("click", exitDrill);
    $("resMenu").addEventListener("click", exitDrill);
    $("resRetry").addEventListener("click", restart);
    $("resNext").addEventListener("click", () => resultNext && resultNext());

    $("prefGhost").addEventListener("change", (e) => {
        S.prefs.ghost = e.target.checked;
        save();
    });
    $("prefBlind").addEventListener("change", (e) => {
        S.prefs.blind = e.target.checked;
        save();
    });
    const setSound = (on) => {
        S.prefs.sound = on;
        save();
        renderHome();
        if (on) sfx.tick();
    };
    $("prefSound").addEventListener("change", (e) => setSound(e.target.checked));
    $("soundBtn").addEventListener("click", () => setSound(!S.prefs.sound));
    $("goalCtl").addEventListener("click", (e) => {
        const b = e.target.closest("[data-goal]");
        if (!b) return;
        S.prefs.goal = +b.getAttribute("data-goal");
        save();
        renderHome();
    });
    $("resetAll").addEventListener("click", () => {
        if (!confirm("Tüm kurs ilerlemen, istatistiklerin ve rozetlerin silinsin mi? Bu geri alınamaz.")) return;
        S = DEFAULT();
        save();
        renderHome();
        toast("", "İlerleme sıfırlandı");
    });

    // Klavye düzeni denetimi
    const layoutWarn = $("layoutWarn");
    function warnLayout(msg) {
        layoutWarn.textContent = msg;
        layoutWarn.hidden = false;
    }
    if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
        navigator.keyboard
            .getLayoutMap()
            .then((map) => {
                const i = map.get("KeyI");
                if (i && i !== "ı") warnLayout("Sistemindeki klavye düzeni Türkçe Q görünmüyor (I tuşu “" + i + "” yazıyor). Windows'ta Win + Boşluk ile Türkçe Q'ya geçebilirsin; kurs bu düzene göre hazırlandı.");
            })
            .catch(() => {});
    }
    if (matchMedia("(hover: none) and (pointer: coarse)").matches) $("touchWarn").hidden = false;

    document.addEventListener("keydown", (e) => {
        // Sonuç ekranı
        if (!resultEl.hidden) {
            if (performance.now() - resultAt < 450) return;
            if (e.key === "Enter") {
                e.preventDefault();
                resultNext && resultNext();
            } else if (e.key === "Tab") {
                e.preventDefault();
                restart();
            } else if (e.key === "Escape") {
                e.preventDefault();
                exitDrill();
            }
            return;
        }
        if (view === "home") {
            if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !(e.target && /^(INPUT|BUTTON|A|SELECT|TEXTAREA)$/.test(e.target.tagName))) {
                e.preventDefault();
                continueCourse();
            }
            return;
        }
        if (!sess) return;
        if (e.key === "Escape") {
            e.preventDefault();
            exitDrill();
            return;
        }
        if (e.key === "Tab") {
            e.preventDefault();
            restart();
            return;
        }
        if (e.ctrlKey || e.metaKey || (e.altKey && !(e.getModifierState && e.getModifierState("AltGraph")))) return;
        if (e.getModifierState) $("capsWarn").hidden = !e.getModifierState("CapsLock");
        if (e.code === "KeyI" && e.key === "i") warnLayout("Klavye düzenin Türkçe Q değil gibi: I tuşu “i” yazıyor. Windows'ta Win + Boşluk ile Türkçe Q'ya geç.");
        if (e.key.length !== 1) return;
        e.preventDefault();
        audio();
        if (sess.done) return;
        if (sess.introLeft && sess.introLeft.length) introKey(e.key, e.code);
        else if (sess.introLeft === null || !sess.introLeft.length) {
            if (sess.introLeft && !sess.introLeft.length) return; // geçiş animasyonu
            typeChar(e.key, e.code);
        }
    });

    window.addEventListener("resize", () => {
        if (sess) placeCaret();
    });

    renderHome();

    // Teşhis için
    window.__klavye = {
        get state() {
            return S;
        },
        get session() {
            return sess;
        },
        gen: genCourse,
        setFor,
        poolFor,
        type: (str) => {
            for (const ch of str) {
                const m = CHAR[ch];
                document.dispatchEvent(new KeyboardEvent("keydown", { key: ch, code: m ? m.key.code : "", shiftKey: m ? m.shift : false, bubbles: true }));
            }
        }
    };
})();
