/* Portfolyo: TR/EN dil desteği, ajan izi animasyonu, GitHub güncellik bilgisi */
(function () {
    "use strict";

    var EN = {
        "nav.projects": "Projects",
        "nav.approach": "Approach",
        "nav.skills": "Skills",
        "nav.journey": "Journey",
        "nav.tools": "Tools",
        "nav.contact": "Contact",
        "hero.status": "Open to work · Istanbul · Hybrid",
        "hero.title": 'I take LLMs out of the demo and turn them into <span class="grad-text">reliable products</span>.',
        "hero.sub":
            "I build RAG pipelines, LangGraph-based agents and end-to-end full-stack AI applications. My focus: measurable answer quality, asynchronous and robust backends, and fast, simple interfaces.",
        "hero.cta": "Explore projects",
        "facts.focus": "Core focus",
        "facts.stack": "End-to-end stack",
        "facts.repos": "Open-source repos",
        "facts.eduB": "KTU",
        "facts.edu": "Computer Engineering",
        "projects.eyebrow": "01 · Selected work",
        "projects.title": "AI engineering projects",
        "projects.lead":
            "Work chosen around my goal: production-grade RAG, agent orchestration and full-stack AI products that reach real users.",
        "projects.all": "All repositories",
        "p.flag": "Flagship",
        "p.live": "Live",
        "p.wip": "In progress",
        "p.code": "Source",
        "p.demo": "Live demo",
        "p.try": "Try on the web",
        "p.cf.desc":
            "A RAG platform that doesn't just answer questions — it scores how well every answer is grounded in the source documents. Every architectural decision is deliberate; every library is chosen over its alternatives.",
        "p.cf.1": "Hybrid search: OpenAI dense vectors + BM25 sparse vectors, merged with Reciprocal Rank Fusion",
        "p.cf.2": "LangGraph supervisor orchestrating a RAG agent and an LLM-as-judge evaluation agent",
        "p.cf.3": "Asynchronous FastAPI with REST + SSE streaming endpoints",
        "p.ra.desc":
            "An autonomous research agent that decides on its own when to search the web, keeping state and memory across steps.",
        "p.ra.1": "LangGraph instead of linear chains: cyclical, stateful workflows with checkpointer memory",
        "p.ra.2": "Async FastAPI to absorb LLM latency; strict API contracts with Pydantic",
        "p.ra.3": "Vite + React + TypeScript SPA, Tailwind CSS v4",
        "p.da.desc":
            "A chat platform that brings multiple AI providers into a single interface. The first end-to-end tracer-bullet slice is done.",
        "p.da.1": "Next.js marketing site, Vite + React chat app, Fastify API",
        "p.da.2": "Supabase Auth, Postgres persistence and per-user isolation with RLS",
        "p.da.3": "SSE streaming with automatic fallback when no provider key is set",
        "p.ma.title": "Store Assistant",
        "p.ma.desc":
            "A multi-agent assistant for retail store teams. Runs on synthetic data only and grows with evaluation sets and tests.",
        "p.ll.desc":
            "A mobile language-learning app that pairs a text and its translation as colour-coded phrases; texts can be generated with AI. Its web prototype runs on this site.",
        "p.dm.desc":
            "A self-hosted education platform that takes you from zero to Full Stack AI Engineer: 48 lessons, 60 challenges, 10 portfolio projects.",
        "side.eyebrow": "AI tools & extensions",
        "side.lead": "Small, focused tools I wrote for real problems in my own workflow.",
        "t.yt":
            "Pulls the transcript without opening the video and uses Gemini to produce a summary, key takeaways and timestamps; cascades to a smaller model on 429/503.",
        "t.as":
            "Manages bloated context in long chats with checkpoints and bulk-deletes unneeded messages to cut latency and context drift.",
        "t.tr": "Transcribes Reels fully locally and for free; automatic language detection with faster-whisper.",
        "t.df": "Network-level site blocking (DNR), two independent timers and offline notification sounds via Web Audio.",
        "t.md.title": 'Markdown Reader <span class="arrow">↗</span>',
        "t.md": "A fully offline desktop app with ADHD-friendly typography that makes long technical texts easier to read.",
        "t.more.title": '60+ public repos <span class="arrow">↗</span>',
        "t.more": "Data-science notes, Django/FastAPI apps, learning projects and more on GitHub.",
        "ap.eyebrow": "02 · How I work",
        "ap.title": "I build systems, not demos",
        "ap.1.t": "Measure before you trust",
        "ap.1.d":
            "An LLM answer is only as valuable as it is verifiable. I make evaluation and groundedness scoring part of the system.",
        "ap.2.t": "Design for latency",
        "ap.2.d":
            "LLM and tool calls are slow. With async backends, streaming and sensible fallbacks, users are never left waiting.",
        "ap.3.t": "Reasoned architecture",
        "ap.3.d": "I pick every library against its alternatives and write down the trade-offs. Abstractions have to earn their place.",
        "ap.4.t": "End-to-end ownership",
        "ap.4.d": "From the database and RLS to the API and the interface people touch, I own the whole slice.",
        "sk.eyebrow": "03 · Technology",
        "sk.title": "Tools I use every day",
        "sk.ai": "AI &amp; LLM",
        "sk.data": "Data &amp; Tooling",
        "j.eyebrow": "04 · Journey",
        "j.title": "From data to AI engineering",
        "j.1.w": "2026 · now",
        "j.1.d":
            "Building production-grade RAG (ContextForge), autonomous agents, a multi-provider chat platform (DreamAI) and an AI-assisted mobile app (LinguaLink).",
        "j.2.t": "Going deeper on Python and backend",
        "j.2.d":
            "Udemy “Python 2025: 100 Days of Code” certificate; authentication, e-commerce and quiz apps with Django and FastAPI.",
        "j.3.t": "Data analytics",
        "j.3.d": "Google Data Analytics program; RFM, funnel and A/B test analyses, visualisation with Tableau.",
        "j.4.t": "Full-stack web foundations",
        "j.4.d": "Node.js, React and Next.js; Airbnb clone with Prisma + MongoDB, Twitter clone with React + Tailwind, Three.js experiments.",
        "j.5.w": "Education",
        "j.5.t": "Karadeniz Technical University",
        "j.5.d": "B.Sc. in Computer Engineering.",
        "mini.ab": "Statistical testing",
        "st.eyebrow": "05 · On this site",
        "st.title": "Tools that run in your browser",
        "st.lead": "Small apps with no install; your data stays in your own browser.",
        "st.ll": "Pair an English text with its translation phrase by phrase, save lessons, take quizzes and review with audio.",
        "st.pm": "A focus timer with a visible cycle: tasks, daily stats, ambient sound and timing that stays exact in the background.",
        "st.kb.t": 'Touch Typing <span class="arrow">↗</span>',
        "st.kb": "A fluid typing course for the Turkish Q layout: keys unlock step by step, your weak letters come up more often and a ghost caret pushes your speed.",
        "st.kb.tag": "Adaptive",
        "st.pw.t": 'Password Generator <span class="arrow">↗</span>',
        "st.pw": "Generate strong passwords with cryptographic randomness and copy them in one tap.",
        "c.eyebrow": "06 · Contact",
        "c.title": 'Building an AI product? <span class="grad-text">Let\'s talk.</span>',
        "c.lead":
            "I'm open to AI Engineer roles — hybrid in Istanbul or remote. LinkedIn is the fastest way to reach me.",
        "c.li": "Message on LinkedIn",
        "f.notes": "Web3 notes"
    };

    var META = {
        tr: {
            title: "Taha S. Asan — Full Stack AI Engineer",
            desc: "Taha S. Asan — RAG sistemleri, LangGraph ajanları ve uçtan uca LLM ürünleri geliştiren Full Stack AI Engineer. İstanbul."
        },
        en: {
            title: "Taha S. Asan — Full Stack AI Engineer",
            desc: "Taha S. Asan — Full Stack AI Engineer building RAG systems, LangGraph agents and end-to-end LLM products. Istanbul."
        }
    };

    var nodes = document.querySelectorAll("[data-i18n]");
    nodes.forEach(function (el) {
        el.setAttribute("data-tr", el.innerHTML);
    });

    var current = "tr";

    function setLang(lang) {
        current = lang === "en" ? "en" : "tr";
        nodes.forEach(function (el) {
            var key = el.getAttribute("data-i18n");
            if (current === "en" && EN[key] !== undefined) el.innerHTML = EN[key];
            else el.innerHTML = el.getAttribute("data-tr");
        });
        document.documentElement.lang = current;
        document.title = META[current].title;
        var d = document.querySelector('meta[name="description"]');
        if (d) d.setAttribute("content", META[current].desc);
        document.querySelectorAll(".lang-toggle button").forEach(function (b) {
            b.classList.toggle("on", b.getAttribute("data-lang") === current);
        });
        try {
            localStorage.setItem("site-lang", current);
        } catch (e) {}
    }

    document.querySelectorAll(".lang-toggle button").forEach(function (b) {
        b.addEventListener("click", function () {
            setLang(b.getAttribute("data-lang"));
        });
    });

    // ---------- Ajan izi animasyonu ----------
    function runTrace() {
        var lines = document.querySelectorAll("#trace .trace-line");
        if (!lines.length) return;
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduce) {
            lines.forEach(function (l) {
                l.classList.add("show");
            });
            return;
        }
        var i = 0;
        function step() {
            if (i < lines.length) {
                lines[i].classList.add("show");
                i++;
                setTimeout(step, i === 1 ? 700 : 520);
            } else {
                setTimeout(function () {
                    lines.forEach(function (l) {
                        l.classList.remove("show");
                    });
                    i = 0;
                    setTimeout(step, 600);
                }, 5200);
            }
        }
        setTimeout(step, 500);
    }

    var saved = null;
    try {
        saved = localStorage.getItem("site-lang");
    } catch (e) {}
    var initial = saved || ((navigator.language || "tr").toLowerCase().indexOf("tr") === 0 ? "tr" : "en");
    setLang(initial);
    runTrace();
})();
