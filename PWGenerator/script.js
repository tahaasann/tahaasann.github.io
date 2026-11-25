/* Şifre üretici — Web Crypto ile kriptografik rastgelelik */
(function () {
    "use strict";

    var LOWER = "abcdefghijklmnopqrstuvwxyz";
    var UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    var DIGITS = "0123456789";
    var SPECIAL = "!@#$%^&*()_+-=[]{}|;:,.?/<>~";

    var lengthInput = document.getElementById("length");
    var lengthValue = document.getElementById("lengthValue");
    var output = document.getElementById("password");
    var bar = document.getElementById("strengthBar");
    var strengthText = document.getElementById("strengthText");
    var copied = document.getElementById("copied");

    // Sapmasız (unbiased) rastgele indeks
    function randomIndex(max) {
        var limit = Math.floor(4294967296 / max) * max;
        var buf = new Uint32Array(1);
        do {
            crypto.getRandomValues(buf);
        } while (buf[0] >= limit);
        return buf[0] % max;
    }

    function generatePassword() {
        var len = parseInt(lengthInput.value, 10) || 16;
        var sets = [LOWER];
        if (document.getElementById("uppercase").checked) sets.push(UPPER);
        if (document.getElementById("numbers").checked) sets.push(DIGITS);
        if (document.getElementById("special").checked) sets.push(SPECIAL);

        var all = sets.join("");
        var chars = [];
        // Seçilen her kümeden en az bir karakter
        sets.forEach(function (s) {
            chars.push(s[randomIndex(s.length)]);
        });
        while (chars.length < len) chars.push(all[randomIndex(all.length)]);
        // Karıştır (Fisher–Yates)
        for (var i = chars.length - 1; i > 0; i--) {
            var j = randomIndex(i + 1);
            var t = chars[i];
            chars[i] = chars[j];
            chars[j] = t;
        }
        output.textContent = chars.join("");
        copied.textContent = "";

        var bits = Math.round(len * Math.log2(all.length));
        var level, color, pct;
        if (bits < 50) {
            level = "zayıf";
            color = "#f87171";
            pct = 25;
        } else if (bits < 75) {
            level = "orta";
            color = "#fbbf24";
            pct = 55;
        } else if (bits < 110) {
            level = "güçlü";
            color = "#4ade80";
            pct = 80;
        } else {
            level = "çok güçlü";
            color = "#5eead4";
            pct = 100;
        }
        bar.style.width = pct + "%";
        bar.style.background = color;
        strengthText.textContent = level + " · ~" + bits + " bit";
    }

    window.generatePassword = generatePassword;

    lengthInput.addEventListener("input", function () {
        lengthValue.textContent = lengthInput.value;
        generatePassword();
    });
    ["uppercase", "numbers", "special"].forEach(function (id) {
        document.getElementById(id).addEventListener("change", generatePassword);
    });
    document.getElementById("regenBtn").addEventListener("click", generatePassword);
    document.getElementById("copyBtn").addEventListener("click", function () {
        var text = output.textContent;
        if (!text || text === "—") return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
                copied.textContent = "kopyalandı ✓";
            });
        } else {
            var ta = document.createElement("textarea");
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
            copied.textContent = "kopyalandı ✓";
        }
    });

    generatePassword();
})();
